'use strict';
const {test,before,after} = require('node:test');
const assert = require('node:assert/strict');
const {spawn,execFileSync} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const Database = require('better-sqlite3');
const root = path.join(__dirname,'..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(),'meridian-'));
const password = crypto.randomBytes(24).toString('hex');
const env = {...process.env, DB_PATH:path.join(dir,'expenses.db'), RECEIPTS_DIR:path.join(dir,'receipts'), DEMO_PASSWORD:password, JWT_SECRET:crypto.randomBytes(32).toString('hex'), PORT:'0'};
let child,base,staff,finance,admin;
async function request(url, cookie, options={}) {
  return fetch(base+url,{...options,redirect:'manual',headers:{...(cookie?{cookie}:{}),...options.headers}});
}
async function login(username) {
  const r=await request('/login',null,{method:'POST',body:new URLSearchParams({username,password})});
  assert.equal(r.status,302); assert.equal(r.headers.get('location'),'/');
  const c=r.headers.get('set-cookie'); assert.ok(c); return c.split(';')[0];
}
function row(sql,...args) {const db=new Database(env.DB_PATH,{readonly:true}); try{return db.prepare(sql).get(...args);}finally{db.close();}}
before(async()=>{
  execFileSync(process.execPath,['seed.js'],{cwd:root,env});
  child=spawn(process.execPath,['server.js'],{cwd:root,env,stdio:['ignore','pipe','pipe']});
  base=await new Promise((resolve,reject)=>{
    let out='',err=''; const timeout=setTimeout(()=>reject(new Error('Server startup timeout: '+err)),10000);
    child.stdout.on('data',d=>{out+=d;const m=out.match(/READY (\d+)/);if(m){clearTimeout(timeout);resolve('http://127.0.0.1:'+m[1]);}});
    child.stderr.on('data',d=>err+=d);
    child.once('error',e=>{clearTimeout(timeout);reject(e);});
    child.once('exit',code=>{clearTimeout(timeout);reject(new Error('Server exited '+code+': '+err));});
  });
  staff=await login('jdoe'); finance=await login('achen'); admin=await login('admin');
});
after(async()=>{if(child && child.exitCode===null){await new Promise(resolve=>{child.once('exit',resolve);child.kill();});}fs.rmSync(dir,{recursive:true,force:true});});
test('HTTP: own claim allowed, cross-user claim denied, finance allowed',async()=>{
  assert.equal((await request('/claim/1',staff)).status,200);
  assert.equal((await request('/claim/3',staff)).status,403);
  assert.equal((await request('/claim/3',finance)).status,200);
  assert.equal((await request('/claim/3',admin)).status,200);
});
test('HTTP: receipt ownership matches claim ownership',async()=>{
  assert.equal((await request('/receipt?f=claim-1.txt',staff)).status,200);
  assert.equal((await request('/receipt?f=claim-3.txt',staff)).status,403);
  assert.equal((await request('/receipt?f=claim-3.txt',finance)).status,200);
  assert.equal((await request('/receipt?f=..%2Fclaim-1.txt',staff)).status,400);
});
test('HTTP: profile mass assignment cannot elevate role',async()=>{
  const r=await request('/profile',staff,{method:'POST',body:new URLSearchParams({name:'Jane Updated',role:'admin',id:'4'})});
  assert.equal(r.status,302); assert.deepEqual(row('SELECT name,role FROM users WHERE id = ?',1),{name:'Jane Updated',role:'staff'});
  const fresh=await login('jdoe'); assert.equal((await request('/admin/users',fresh)).status,403);
  assert.equal((await request('/admin/users',admin)).status,200);
});
test('HTTP: invalid expenses do not mutate database; valid claim belongs to session user',async()=>{
  const before=row('SELECT COUNT(*) AS n FROM claims').n;
  for(const amount of ['-1','0','Infinity','NaN']) {
    const r=await request('/claim/new',staff,{method:'POST',body:new URLSearchParams({merchant:'Test',amount,user_id:'2',status:'approved'})});assert.equal(r.status,400);
  }
  assert.equal(row('SELECT COUNT(*) AS n FROM claims').n,before);
  const r=await request('/claim/new',staff,{method:'POST',body:new URLSearchParams({merchant:'Test',amount:'12.50',user_id:'2',status:'approved'})});assert.equal(r.status,302);
  assert.deepEqual(row('SELECT user_id,amount,status FROM claims ORDER BY id DESC LIMIT 1'),{user_id:1,amount:12.5,status:'pending'});
});
test('HTTP: role matrix for exports and unauthenticated access',async()=>{
  assert.equal((await request('/export',staff)).status,403);
  assert.equal((await request('/export',finance)).status,200);
  assert.equal((await request('/export',admin)).status,200);
  assert.equal((await request('/claim/1',null)).status,302);
});
