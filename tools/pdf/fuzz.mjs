// fuzz.mjs WASM SECONDS SEED: damages real PDFs at random; reports traps and anything over 5 seconds
import fs from 'fs';const[,,w,secs,seed]=process.argv;let s=+seed*7919+1;const R=n=>{s=(Math.imul(s,1103515245)+12345)>>>0;return(s>>>8)%n};
const mod=new WebAssembly.Module(fs.readFileSync(w));const files=fs.readFileSync(process.argv[5]||'/work/ev/all.txt','utf8').trim().split('\n').filter(f=>{try{return fs.statSync(f).size<300000}catch{return false}});
const {run}=await import('./call.mjs');const end=Date.now()+secs*1000;let n=0,bad=0,slow=0,worst=0;const why={};
const words=['/Length 999999999','/Kids','<<','>>','endobj','stream','/W [1 65535 9]','/W [1 [','-1','99999999999999999999','/FlateDecode','/Predictor 15','/Columns 1000000','0 0 R','BT','Tj','[','(','/ToUnicode','/CropBox [0 0 0 0]','/Encrypt'];
while(Date.now()<end){const f=files[R(files.length)];const d=Buffer.from(fs.readFileSync(f));let o=d;const k=1+R(6);for(let i=0;i<k;i++){const m=R(5),p=R(o.length||1);
 if(m===0)o[p]=R(256);else if(m===1)o=o.subarray(0,p);else if(m===2){const t=Buffer.from(words[R(words.length)]);t.copy(o,p)}else if(m===3){const l=R(2000),q=R(o.length||1);o.copyWithin(p,q,Math.min(q+l,o.length))}else o.fill(R(256),p,Math.min(p+R(200),o.length));if(!o.length)o=Buffer.from('%')}
 const t=Date.now();try{run(mod,o)}catch(e){bad++;const m=String(e.message).slice(0,60)+' '+((e.stack||'').split('\n')[1]||'').trim().slice(0,90);why[m]=(why[m]||0)+1;fs.writeFileSync(`/tmp/crash-${seed}-${bad}.pdf`,o)}
 const q=Date.now()-t;if(q>worst)worst=q;if(q>2000){slow++;fs.writeFileSync(`/tmp/slow-${seed}-${slow}.pdf`,o)}n++}
console.log('seed',seed,'inputs',n,'traps',bad,'slow',slow,'worst ms',worst,JSON.stringify(why))
