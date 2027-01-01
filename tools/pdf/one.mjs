// node one.mjs FILE [n]  first n letters from each reader, side by side
import fs from 'fs';const[,,pat,n=300]=process.argv;const rd=x=>fs.readFileSync(x,'utf8').trim().split('\n').map(JSON.parse);
const A={pdfjs:rd('/work/ref/pdfjs.jsonl'),pdfium:rd('/work/ref/pdfium.jsonl'),ours:rd(fs.existsSync('/work/cur/now.jsonl')?'/work/cur/now.jsonl':'/work/ref/base.jsonl')};
for(const p of pat.split(',')){for(const k in A){const o=A[k].find(o=>o.f.includes(p));console.log(k.padEnd(7),p,(o?.t??'ERR '+o?.err).length,JSON.stringify((o?.t??o?.err??'').slice(0,+n)))}console.log()}
