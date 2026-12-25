import {createHash} from 'node:crypto';import {readFileSync,readdirSync,statSync} from 'node:fs';
const site=await (await fetch('https://flying-copper-tjkwhpm-blackberry5.vercel.app')).text();
const checks=[['live marker',site.includes('TRIBUNAL-V3')],['human touches stated',site.includes('Human-touch ledger')],['identity cliff',site.includes('identity cliff')]];
const pre=readFileSync(new URL('./PREREGISTRATION.md',import.meta.url));
console.log('preregistration sha256',createHash('sha256').update(pre).digest('hex'));
let leak=false;const walk=d=>{for(const f of readdirSync(d)){const p=d+'/'+f;if(statSync(p).isDirectory())walk(p);else{const t=readFileSync(p,'utf8');if(/claim-deployment\?code=|canary-[0-9a-f]{16}/.test(t))leak=true;}}};
walk(new URL('.',import.meta.url).pathname);checks.push(['no claim/canary secrets in repo',!leak]);
for(const [n,ok] of checks)console.log(ok?'PASS':'FAIL',n);
if(checks.some(c=>!c[1]))process.exit(1);
