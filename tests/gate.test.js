'use strict';
const {test}=require('node:test');const assert=require('node:assert/strict');const {assess}=require('../scripts/gate');
test('SAST warning is non-blocking',()=>assert.deepEqual(assess('sast',{results:[{extra:{severity:'WARNING'}}],errors:[]}),{blocking:0,warnings:1}));
test('SAST high severity blocks',()=>assert.equal(assess('sast',{results:[{extra:{severity:'ERROR'}}],errors:[]}).blocking,1));
test('SAST scanner error fails closed',()=>assert.throws(()=>assess('sast',{results:[],errors:[{}]})));
test('SCA moderate warnings and high findings distinguished',()=>assert.deepEqual(assess('sca',{metadata:{vulnerabilities:{critical:0,high:1,moderate:2,low:0,info:0}}}),{blocking:1,warnings:2}));
test('SCA registry error fails closed',()=>assert.throws(()=>assess('sca',{error:{code:'ENETUNREACH'}})));
