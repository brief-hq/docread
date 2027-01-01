import {parentPort,workerData} from 'worker_threads';import fs from 'fs';
for(const k of['log','warn','error','info'])console[k]=()=>{};
const e=workerData.engine;let run;
if(e==='pdfjs'){const{createRequire}=await import('module');const{PDFParse}=createRequire('/opt/js/')('/opt/js/node_modules/pdf-parse');run=async d=>{const p=new PDFParse({data:new Uint8Array(d)});try{return(await p.getText({pageJoiner:''})).text}finally{await p.destroy()}}}
else if(e==='pdfium'){let m;try{m=await import('/work/pdfium-pkg/pdfium/dist/index.esm.js')}catch{m=await import('/work/pdfium-pkg/pdfium/dist/index.js')}const lib=await m.PDFiumLibrary.init();run=async d=>{const doc=await lib.loadDocument(d);let s=[];for(const p of doc.pages())s.push(p.getText());doc.destroy();return s.join('\n\n')}}
else{const mod=new WebAssembly.Module(fs.readFileSync(e));let x;run=async d=>{x=new WebAssembly.Instance(mod,{}).exports;const p=x.blood_alloc(d.length,1)>>>0;new Uint8Array(x.memory.buffer,p,d.length).set(d);const cap=1<<26,o=x.blood_alloc(cap,1)>>>0;const n=x.doc_text(p,d.length,o,cap);if(n<0)throw Error('code '+n);return Buffer.from(x.memory.buffer,o,n).toString()}}
parentPort.on('message',async f=>{const d=fs.readFileSync(f);const s=performance.now();let t=null,err;try{t=await run(d)}catch(x){err=String(x&&x.message||x).slice(0,120)}parentPort.postMessage({t,err,ms:performance.now()-s})});
parentPort.postMessage('ready')
