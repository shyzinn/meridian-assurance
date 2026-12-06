'use strict';
const fs = require('node:fs');
function assess(kind, report) {
  if (kind === 'sast') {
    if (!Array.isArray(report.results) || !Array.isArray(report.errors) || report.errors.length) throw Error('Invalid/incomplete SAST report');
    const levels = report.results.map(r=>String(r.extra?.severity).toUpperCase());
    const blocking = levels.filter(s=>['ERROR','HIGH','CRITICAL'].includes(s)).length;
    if (levels.some(s=>!['ERROR','HIGH','CRITICAL','WARNING','MEDIUM','INFO','LOW'].includes(s))) throw Error('Unknown severity');
    return {blocking,warnings:levels.length-blocking};
  }
  if (kind === 'sca') {
    const v=report.metadata?.vulnerabilities;
    if (report.error || !v || !['critical','high','moderate','low','info'].every(k=>Number.isInteger(v[k])&&v[k]>=0)) throw Error('Invalid/incomplete npm audit report');
    return {blocking:v.critical+v.high,warnings:v.moderate+v.low+v.info};
  }
  throw Error('Unknown scan');
}
if(require.main===module){try{const [kind,file]=process.argv.slice(2);const result=assess(kind,JSON.parse(fs.readFileSync(file,'utf8')));console.log(JSON.stringify(result));if(result.warnings)console.log(`::warning::${kind}: ${result.warnings} non-blocking findings require triage`);if(result.blocking)process.exitCode=1;}catch(e){console.error(e.message);process.exitCode=2;}}
module.exports={assess};
