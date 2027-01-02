// grow.mjs WASM [SCALE...]: pages made to cost the structure code a lot; the time should grow with the size, not its square
import fs from'fs';import zlib from'zlib';const[,,w,...K]=process.argv;const m=new WebAssembly.Module(fs.readFileSync(w));
const pdf=(c,o='',box='0 0 100000 100000',kids='')=>{const z=zlib.deflateSync(Buffer.from(c));return Buffer.concat([Buffer.from(`%PDF-1.7\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[${box}]/Resources<</Font<</F 5 0 R/B 6 0 R>>>>/Contents 4 0 R ${o}>>endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj 6 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>endobj 4 0 obj<</Filter/FlateDecode/Length ${z.length}>>stream\n`),z,Buffer.from('\nendstream endobj\ntrailer<</Root 1 0 R>>\n')])};
const rep=(n,f)=>{let s='';for(let i=0;i<n;i++)s+=f(i);return s};
const at=(x,y,t,z=10,f='F')=>`BT /${f} ${z} Tf ${x} ${y} Td (${t}) Tj ET\n`;
const C={
 'columns right to left':n=>pdf(rep(n/8,c=>rep(8,r=>at(99000-c*(90000/(n/8)),9000-r*12,'ab',2)))),
 'rows of narrow gaps':n=>pdf(rep(n/20,r=>at(10,99000-r*12%90000,rep(20,i=>'ab  ')))),
 'one column of gaps':n=>pdf(rep(n,r=>at(10,99990-r*(99000/n),'ab  cd',4))),
 'close rows':n=>pdf(rep(n,r=>at(10,99990-r*1.77,'ab  cd',4))),
 'closer rows':n=>pdf(rep(n,r=>at(10,99990-r*0.3,'ab  cd',4))),
 'gaps that shift':n=>pdf(rep(n,r=>at(10+r%7,99990-r*(99000/n),'a  b'+'c'.repeat(r%5)+'  d',4))),
 'pieces in columns':n=>pdf(rep(n/3,r=>at(10,99000-r*12%98000,'ab')+at(100,99000-r*12%98000,'cd')+at(200,99000-r*12%98000,'ef'))),
 'one wide row':n=>pdf(rep(n,i=>at(i*(99000/n),500,'a',1.5))+rep(n,i=>at(i*(99000/n),480,'a',1.5))+rep(n,i=>at(i*(99000/n),460,'a',1.5))),
 'stagger':n=>pdf(rep(n/2,r=>at(10+r*1.5,99000-r*12%98000,'ab')+at(60+r*1.5,99000-r*12%98000,'cd'))),
 'many links':n=>pdf(rep(n,r=>at(10,99990-r*(99000/n),'see here',4)),`/Annots[${rep(Math.min(n,3000),i=>`<</Subtype/Link/Rect[0 0 100000 100000]/A<</S/URI/URI(http://a.test/${i})>>>>`)}]`),
 'styles':n=>pdf(rep(n/2,r=>at(10,99990-r*(199000/n),'aaa',4)+at(20,99990-r*(199000/n),'bbb',4,'B'))+at(5,5,'x'.repeat(n*9),2)),
 'one line of styles':n=>pdf('BT 10 10 Td '+rep(n/2,r=>'/F 1.2 Tf (abc) Tj /B 1.2 Tf (def) Tj ')+'ET'),
 'numbers down the side':n=>pdf(rep(n/2,r=>at(5,99990-r*(199000/n),r+1,3)+at(20,99990-r*(199000/n),'some words here',4))),
 'rules':n=>pdf(rep(Math.min(2990,n),i=>`${i*3%9000} ${i*7%9000} m ${i*3%9000+300} ${i*7%9000} l `)+'S '+rep(n,r=>at(10,9990-r*(9900/n),'abc',4))),
 'small tables':n=>pdf(rep(n/8,t=>rep(4,r=>at(10,99990-(t*9+r)*(99000/(n/8*9)),'word',2)+at(200,99990-(t*9+r)*(99000/(n/8*9)),'12',2)))),
 'wrapped cells':n=>pdf(rep(n/9,r=>rep(3,c=>rep(3,k=>at(10+c*300,99990-(r*3.5+k)*(99000/(n/9*3.5)),'some words',2))))),
 'rules between rows':n=>pdf(rep(Math.min(2990,n),i=>`10 ${99990-i*(99000/Math.min(2990,n))} m 900 ${99990-i*(99000/Math.min(2990,n))} l `)+'S '+rep(n/3,r=>rep(3,c=>at(10+c*300,99985-r*(99000/(n/3)),'cell',2)))),
 'numbers at the top':n=>pdf(rep(n,i=>at(i%3000*30,99990-Math.floor(i/3000)*3,i%9999,2))),
 'pieces that step':n=>pdf(rep(n/3,r=>rep(3,c=>at(10+c*300+r%97*3,99990-r*(99000/(n/3)),'cell '+r%7,2)))),
 'margin text':n=>pdf(rep(n,i=>`BT /F 4 Tf 0 1 -1 0 ${i%40} ${i*(99000/n)} Tm (ab) Tj ET\n`)+rep(n,r=>at(200,99990-r*(99000/n),'see here',4))),
};
function run(d,name,more){let c=1<<20;for(;;){const x=new WebAssembly.Instance(m,{}).exports;const p=x.blood_alloc(d.length,1)>>>0;new Uint8Array(x.memory.buffer,p,d.length).set(d);const o=x.blood_alloc(c,1)>>>0;const t=performance.now();let q;try{q=x[name](p,d.length,...more,o,c)}catch(e){return'TRAP '+(process.env.TRACE?e.stack:e.message)}if(q<-100){c=-100-q;continue}return(q<0?'E'+q+' ':'')+(performance.now()-t).toFixed(0)+'ms/'+(x.memory.buffer.byteLength/1048576).toFixed(0)+'MB'}}
for(const[k,f]of Object.entries(C)){if(process.env.ONLY&&!k.includes(process.env.ONLY))continue;const r=[];for(const s of K.length?K:[10000,20000,40000,80000]){const d=f(+s);r.push(run(d,'docread_read',[1]))}console.log(k.padEnd(24),r.join('  '))}
