// How often each file's text is lost to U+FFFD, and right-to-left files: letters in PDFium order vs reversed.
import fs from 'fs';const n=process.argv[2]||'base';const rd=x=>new Map(fs.readFileSync(x,'utf8').trim().split('\n').map(JSON.parse).map(o=>[o.f,o]));
const p=fs.existsSync(`/work/cur/${n}.jsonl`)?'cur':'ref';const O=rd(`/work/${p}/${n}.jsonl`),P=rd('/work/ref/pdfium.jsonl'),J=rd('/work/ref/pdfjs.jsonl');
const c=(s,r)=>((s||'').match(r)||[]).length;let bad=[];
for(const[f,o]of O){const k=c(o.t,/\ufffd/g),L=c(o.t,/[\p{L}\p{N}]/gu),q=P.get(f)?.t;const pl=c(q,/[\p{L}\p{N}]/gu);if(k>20&&k>L*.02)bad.push([k,L,pl,c(q,/\ufffd|[\u0000-\u0008]/g),c(J.get(f)?.t,/[\p{L}\p{N}]/gu),f.replace('/corpus/','')])}
bad.sort((a,b)=>b[0]-a[0]);console.log(bad.length,'files with many unknown letters: unknown, our letters, pdfium letters, pdfium unknown, pdfjs letters');for(const b of bad.slice(0,70))console.log(b.join(' '));
const R=/[\u0590-\u07ff\ufb1d-\ufdff\ufe70-\ufefc]/g;const bg=s=>{const m=new Set();const a=(s||'').normalize('NFKC').match(/[\u0590-\u07ff]{2,}/g)||[];for(const w of a)for(let i=0;i+1<w.length;i++)m.add(w.slice(i,i+2));return m};
console.log('RTL files: file, ours as pdfium, ours reversed, pdfjs as pdfium');for(const[f,o]of O){const q=P.get(f)?.t;if(c(q,R)<20)continue;const a=bg(q),b=bg(o.t),j=bg(J.get(f)?.t);let s=0,r=0,js=0;for(const x of b){if(a.has(x))s++;if(a.has(x[1]+x[0]))r++}for(const x of j)if(a.has(x))js++;console.log(f.replace('/corpus/',''),c(q,R),(s/b.size).toFixed(2),(r/b.size).toFixed(2),(js/j.size).toFixed(2))}
