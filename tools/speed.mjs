import{load as L2}from'/work/repo/js/index.mjs';
import fs from 'fs';import {createRequire} from 'module';const r=createRequire('/opt/js/');
const {PDFParse}=r('/opt/js/node_modules/pdf-parse');const mammoth=r('/opt/js/node_modules/mammoth');
const {PDFiumLibrary}=await import('/work/pdfium-pkg/pdfium/dist/index.esm.js').catch(async()=>await import('/work/pdfium-pkg/pdfium/dist/index.js'));
const lib=await PDFiumLibrary.init();
const load=f=>new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(f)),{}).exports;
const call=(fn,name)=>{let w=load(fn);return d=>{try{const p=w.blood_alloc(d.length,1)>>>0,o=w.blood_alloc(1<<25,1)>>>0;new Uint8Array(w.memory.buffer,p,d.length).set(d);let n;if(name==='doc_text')n=w.doc_text(p,d.length,o,1<<25);else{const nm=new TextEncoder().encode('a.docx'),q=w.blood_alloc(6,1)>>>0,z=w.blood_alloc(8,8)>>>0;new Uint8Array(w.memory.buffer,q,6).set(nm);n=w.bloodread_parse_md(p,d.length,q,6,o,1<<25,z);w.blood_free(q,6);w.blood_free(z,8)}const t=n>=0?Buffer.from(w.memory.buffer,o,n).toString():null;w.blood_free(p,d.length);w.blood_free(o,1<<25);return t}catch(e){w=load(fn);return null}}}
const A=await L2(fs.readFileSync('/work/repo/js/docread-cjk.wasm')),B=await L2(fs.readFileSync('/work/small-cjk.wasm'));
const med=a=>a.sort((x,y)=>x-y)[a.length>>1];
async function t(f,k){const a=[];let o;for(let i=0;i<k;i++){const s=performance.now();try{o=await f()}catch{o=null}a.push(performance.now()-s)}return[med(a),o]}
const log=console.log;for(const k of['warn','log','error'])console[k]=()=>{};
const C='/corpus/';
async function set(files,fs_,k){const tot={},ratio={};let used=0;for(const f of files){const d=fs.readFileSync(f);const row={};let ok=true;for(const n in fs_){const[ms,o]=await t(()=>fs_[n](d),k);row[n]=ms;if(o==null||(o.length<50))ok=false}if(!ok)continue;used++;for(const n in row){tot[n]=(tot[n]??0)+row[n];(ratio[n]??=[]).push(row[n]/row[Object.keys(row)[0]])}}log(files.length,'files, used',used);for(const n in tot)log(' ',n.padEnd(14),'total',tot[n].toFixed(0),'ms  median ratio to first',med(ratio[n]).toFixed(3))}
const sd=fs.readdirSync(C+'safedocs').sort().filter((_,i)=>i%7==0).slice(0,45).map(f=>C+'safedocs/'+f);
await set(sd,{pdfparse:async d=>{const p=new PDFParse({data:new Uint8Array(d)});try{return(await p.getText({pageJoiner:''})).text}finally{await p.destroy()}},pdfium:async d=>{const doc=await lib.loadDocument(d);let s='';for(const p of doc.pages())s+=p.getText();doc.destroy();return s},docread:async d=>A.read(d).text,docreadSmall:async d=>B.read(d).text},3);
const wd=fs.readdirSync(C+'webdocx').filter(f=>/docx$/.test(f)).sort().map(f=>C+'webdocx/'+f);
await set(wd,{mammoth:async d=>(await mammoth.extractRawText({buffer:d})).value,docread:async d=>A.read(d).text,docreadSmall:async d=>B.read(d).text},3);
