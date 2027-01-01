// The combined module must return exactly what each half returned on its own.
import fs from 'fs';import{load}from'/work/repo/js/index.mjs';const d=await load(fs.readFileSync('/work/repo/js/docread-cjk.wasm'));
const [,,i,n]=process.argv;const rows=fs.readFileSync('/work/pdf-now.jsonl','utf8').trim().split('\n').map(JSON.parse).filter((_,k)=>k%n==i);let same=0,diff=[],err={},flags={scanned:0,unknown:0,truncated:0};
for(const r of rows){let t=null,c;try{const o=d.text(fs.readFileSync(r.f));t=o.text;if(o.scannedPages)flags.scanned++;if(o.unknownCharacters)flags.unknown++;if(o.truncated)flags.truncated++}catch(e){c=e.code||String(e)}if(c)err[c]=(err[c]||0)+1;if((t??null)===(r.t??null))same++;else diff.push(r.f)}
console.log(JSON.stringify({same,diff,err,flags}));
