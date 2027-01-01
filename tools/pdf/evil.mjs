// evil.mjs WASM: PDFs built to exhaust memory or time
import fs from 'fs';import zlib from 'zlib';const{run}=await import('/work/ev/call.mjs');const mod=new WebAssembly.Module(fs.readFileSync(process.argv[2]));
const pdf=o=>{let s='%PDF-1.7\n';const b=[Buffer.from(s)];let at=s.length;const x=[];o.forEach((v,i)=>{x.push(at);const h=Buffer.from(`${i+1} 0 obj\n`),t=Buffer.from('\nendobj\n');const B=Buffer.isBuffer(v)?v:Buffer.from(v);b.push(h,B,t);at+=h.length+B.length+t.length});b.push(Buffer.from(`xref\n0 ${o.length+1}\n0000000000 65535 f \n${x.map(a=>String(a).padStart(10,'0')+' 00000 n \n').join('')}trailer<</Size ${o.length+1}/Root 1 0 R>>\nstartxref\n${at}\n%%EOF`));return Buffer.concat(b)};
const st=(d,e='')=>{d=Buffer.from(d);return Buffer.concat([Buffer.from(`<<${e}/Length ${d.length}>>stream\n`),d,Buffer.from('\nendstream')])};
const page=(c,res='<</Font<</F 5 0 R>>>>')=>['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Count 1/Kids[3 0 R]>>',`<</Type/Page/Parent 2 0 R/MediaBox[0 0 600 800]/Resources ${res}/Contents 4 0 R>>`,c,'<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>'];
const bomb=n=>zlib.deflateSync(Buffer.alloc(n,32),{level:9});const T={};
T['flate bomb 1 GB']=()=>pdf(page(st(bomb(1<<30),'/Filter/FlateDecode')));
T['double flate bomb']=()=>pdf(page(st(zlib.deflateSync(bomb(1<<30)),'/Filter[/FlateDecode/FlateDecode]')));
const f=(i,k)=>st(`/X${i+1} Do `.repeat(k),`/Type/XObject/Subtype/Form/BBox[0 0 9 9]/Resources<</XObject<</X${i+1} ${7+i} 0 R>>>>`);
T['forms 10^20']=()=>pdf([...page(st('/X0 Do'),'<</XObject<</X0 6 0 R>>>>'),...Array.from({length:20},(_,i)=>f(i,10)),st('BT ET','/Type/XObject/Subtype/Form/BBox[0 0 9 9]')]);
T['form calls itself']=()=>pdf([...page(st('/X Do'),'<</XObject<</X 6 0 R>>>>'),st('/X Do /X Do','/Type/XObject/Subtype/Form/BBox[0 0 9 9]/Resources<</XObject<</X 6 0 R>>>>')]);
T['page tree loop']=()=>pdf(['<</Type/Catalog/Pages 2 0 R>>','<</Type/Pages/Kids['+'2 0 R '.repeat(50000)+']>>']);
T['deep arrays']=()=>pdf(page(st('['.repeat(2e6))));T['deep dicts']=()=>pdf(['<</A'.repeat(1e6)]);
T['2M text operators']=()=>pdf(page(st('BT /F 9 Tf '+'(a) Tj '.repeat(2e6)+'ET')));
T['same spot 300k']=()=>pdf(page(st('BT /F 9 Tf '+'1 0 0 1 9 9 Tm (a) Tj '.repeat(3e5)+'ET')));
T['300k lines']=()=>pdf(page(st('BT /F 9 Tf '+Array.from({length:3e5},(_,i)=>`1 0 0 1 9 ${i%7919} Tm (a b) Tj`).join(' ')+' ET')));
T['cmap ranges']=()=>pdf([...page(st('BT /F 9 Tf <0041> Tj ET')).slice(0,4),'<</Type/Font/Subtype/Type0/BaseFont/X/Encoding/Identity-H/ToUnicode 6 0 R>>',st('1 begincodespacerange <0000><ffff> endcodespacerange '+('1 beginbfrange <0000><ffff><0041> endbfrange '.repeat(1e5)))]);
T['cid ranges']=()=>pdf([...page(st('BT /F 9 Tf <0041> Tj ET')).slice(0,4),'<</Type/Font/Subtype/Type0/BaseFont/X/Encoding 6 0 R>>',st('begincidrange '+'<0000><ffff> 0 '.repeat(1e5)+'endcidrange','/Type/CMap')]);
T['wide widths']=()=>pdf([...page(st('BT /F 9 Tf <0041> Tj ET')).slice(0,4),'<</Type/Font/Subtype/Type0/BaseFont/X/Encoding/Identity-H/DescendantFonts[<</Type/Font/Subtype/CIDFontType2/W['+'0 65535 500 '.repeat(1e5)+']>>]>>']);
T['codes of 500 letters']=()=>pdf([...page(st('BT /F 9 Tf '+('('+'a'.repeat(1000)+') Tj ').repeat(4000)+'ET')).slice(0,4),'<</Type/Font/Subtype/Type1/BaseFont/X/ToUnicode 6 0 R>>',st('1 beginbfrange <00><ff><'+'0041'.repeat(3000)+'> endbfrange')]);
const only=process.argv[3];for(const k in T){if(only&&!k.includes(only))continue;const D=T[k]();const t=Date.now();let r;try{const o=run(mod,D);r=o===null?'refused':'ok, '+o.length+' characters'}catch(e){r='TRAP '+e.message}console.log(k.padEnd(20),String((D.length/1e6).toFixed(2)).padStart(6)+' MB',String(Date.now()-t).padStart(6)+' ms',r)}
