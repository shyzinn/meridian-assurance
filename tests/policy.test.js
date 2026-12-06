'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const {canViewClaim, hasRole, profileUpdates, validClaim} = require('../security-policy');
const jane = {uid:1, role:'staff'}, other = {id:3,user_id:2}, own = {id:1,user_id:1};
test('staff can read own claim', () => assert.equal(canViewClaim(jane, own), true));
test('staff cannot read another claim', () => assert.equal(canViewClaim(jane, other), false));
test('finance and admin can read another claim', () => {
  for (const role of ['finance','admin']) assert.equal(canViewClaim({uid:4,role}, other), true);
});
test('anonymous or missing claim denied', () => {
  assert.equal(canViewClaim(null, own), false); assert.equal(canViewClaim(jane, null), false);
});
test('only admin can administer users', () => {
  assert.equal(hasRole(jane,['admin']),false); assert.equal(hasRole({role:'finance'},['admin']),false);
  assert.equal(hasRole({role:'admin'},['admin']),true);
});
test('profile allowlist rejects privilege escalation', () => assert.deepEqual(profileUpdates({name:' Jane ',role:'admin',uid:4,password:'fixture'}),{name:'Jane'}));
test('empty or non-string name ignored', () => assert.deepEqual(profileUpdates({name:['Jane'],role:'admin'}),{}));
test('valid claim amount accepted', () => assert.equal(validClaim('Merchant',24.5),true));
test('negative, zero, non-finite and blank merchant rejected', () => {
  for (const a of [-1,0,Infinity,NaN]) assert.equal(validClaim('Merchant',a),false);
  assert.equal(validClaim(' ',1),false);
});
