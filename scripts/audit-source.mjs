import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';

// Report paths and line numbers only; never print matched secrets.
const tracked=execFileSync('git',['ls-files','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const rules={
 credential:/\b(?:sk-(?:proj-|live-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{25,}|github_pat_[A-Za-z0-9_]{30,}|AKIA[A-Z0-9]{16}|AIza[A-Za-z0-9_-]{35})\b|-----BEGIN [A-Z ]*PRIVATE KEY-----/,
 hardcodedSecret:/(?:api[_-]?key|password|access[_-]?token|client[_-]?secret)\s*[:=]\s*["'][^"'\s]{12,}["']/i,
 personalPath:/(?:[A-Z]:\\{1,2}Users\\|\/(?:home|Users|mnt\/data)\/)[^\s"'<>]+/,
 identityNumber:/(?<!\d)\d{17}[\dXx](?!\d)/,
 mobileNumber:/(?<!\d)1[3-9]\d{9}(?!\d)/
};
const email=/[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi;
const allowedEmails=new Set(['example@email.com','lin.zhixia@example.com']);
const forbidden=/(?:^|\/)(?:\.env(?:\..+)?|users\.json|memory\.json|SKY-.*-backup\.json|SKY-local-recovery\.json)$|\.(?:pem|key|p12|pfx|zip|docx|pdf|bak)$/i;
const findings=[];
let checked=0,excluded=0;
for(const path of tracked){
  if(path.startsWith('resume-studio/vendor/')){excluded++;continue}
  if(forbidden.test(path)&&!path.endsWith('.env.example'))findings.push({path,line:0,rule:'private-artifact'});
  if(path==='scripts/audit-source.mjs'){excluded++;continue}
  if(!/\.(?:m?js|css|html|md|json|ya?ml|txt|webmanifest)$/i.test(path)&&!['LICENSE','THIRD_PARTY_NOTICES','.gitignore'].includes(path)){excluded++;continue}
  checked++;
  const lines=readFileSync(path,'utf8').split(/\r?\n/);
  for(const [index,line] of lines.entries()){
    for(const [rule,pattern] of Object.entries(rules))if(pattern.test(line))findings.push({path,line:index+1,rule});
    if([...line.matchAll(email)].some(m=>!allowedEmails.has(m[0].toLowerCase())&&!m[0].endsWith('@users.noreply.github.com')))findings.push({path,line:index+1,rule:'email-review'});
    if(/^[\s/*#<!-]*={10,}/.test(line))findings.push({path,line:index+1,rule:'decorative-divider'});
  }
}
console.log(JSON.stringify({tracked:tracked.length,checked,excluded,findings},null,2));
if(findings.length)process.exitCode=1;
