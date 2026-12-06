'use strict';
// Controlled mutation: only a temporary copy is changed, never the tracked source.
const fs=require('node:fs');const os=require('node:os');const path=require('node:path');const {spawnSync}=require('node:child_process');
const root=path.join(__dirname,'..');const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'meridian-mutation-'));
const original=fs.readFileSync(path.join(root,'security-policy.js'),'utf8');
const vulnerable=original.replace("(claim.user_id === user.uid || hasRole(user, ['finance', 'admin']))","(user.role === 'staff' || claim.user_id === user.uid || hasRole(user, ['finance', 'admin']))");
if(original===vulnerable)throw Error('Mutation anchor missing');
function run(label,expected){const r=spawnSync(process.execPath,['--test','tests/policy.test.js'],{cwd:tmp,encoding:'utf8'});console.log(`\n=== ${label} | exit=${r.status} ===\n${r.stdout}${r.stderr}`);if(r.status!==expected)throw Error('Unexpected outcome');if(expected===1&&!/not ok \d+ - staff cannot read another claim/.test(r.stdout))throw Error('Expected authorisation assertion did not fail');}
try{fs.mkdirSync(path.join(tmp,'tests'));fs.copyFileSync(path.join(root,'tests/policy.test.js'),path.join(tmp,'tests/policy.test.js'));const target=path.join(tmp,'security-policy.js');fs.writeFileSync(target,original);run('Secure baseline',0);fs.writeFileSync(target,vulnerable);run('Deliberate horizontal authorisation regression',1);fs.writeFileSync(target,original);run('Restored baseline',0);console.log('Controlled regression detected and corrected.');}finally{fs.rmSync(tmp,{recursive:true,force:true});}
