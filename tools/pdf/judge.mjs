// node judge.mjs NAME [show]   scores cur/NAME.jsonl or ref/NAME.jsonl (+ NAME-gt)
import fs from 'fs';const[,,name,show]=process.argv;
const rd=n=>{for(const d of['cur','ref']){const f=`/work/${d}/${n}.jsonl`;if(fs.existsSync(f))return new Map(fs.readFileSync(f,'utf8').trim().split('\n').map(l=>{const o=JSON.parse(l);return[o.f,o]}))}return new Map()};
const J=rd('pdfjs'),P=rd('pdfium'),O=rd(name);
const n1=s=>(s||'').normalize('NFKC').replace(/[\u2018\u2019\u00b4`]/g,"'").replace(/[\u201c\u201d]/g,'"').replace(/[\s\-\u2010-\u2015\u2212\u00ad\ufffe\u200b-\u200f\u2028-\u202e\ufeff\u0000-\u001f]/g,'');
const grams=s=>{const m=new Map();for(let i=0;i+1<s.length;i++){const k=s.slice(i,i+2);m.set(k,(m.get(k)||0)+1)}return m};
const dice=(a,b)=>{if(a===b)return 1;let c=0,x=0,y=0;const A=grams(a),B=grams(b);for(const v of A.values())x+=v;for(const[k,v]of B){y+=v;c+=Math.min(v,A.get(k)||0)}return x+y?2*c/(x+y):1};
const words=s=>{const m=new Map();for(const w of(s||'').normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu)||[])m.set(w,(m.get(w)||0)+1);return m};
const wf=(a,b)=>{let c=0,x=0,y=0;const A=words(a),B=words(b);for(const v of A.values())x+=v;for(const[k,v]of B){y+=v;c+=Math.min(v,A.get(k)||0)}return x+y?2*c/(x+y):1};
// A. olmOCR
{let t={},scan=0;const txt=new Map();for(const f of fs.readdirSync('/corpus/olmocr').filter(f=>/jsonl$/.test(f)))for(const l of fs.readFileSync('/corpus/olmocr/'+f,'utf8').trim().split('\n')){const o=JSON.parse(l);if(!['order','present','table'].includes(o.type))continue;const k='/corpus/olmocr/pdfs/'+o.pdf;if(n1(J.get(k)?.t).length<40&&n1(P.get(k)?.t).length<40){scan++;continue}
 if(!txt.has(k))txt.set(k,n1(O.get(k)?.t));const s=txt.get(k);let ok;
 if(o.type==='order'){const a=n1(o.before),b=n1(o.after);ok=a&&b&&s.includes(a)&&s.includes(b)&&s.indexOf(a)<s.lastIndexOf(b)}else ok=s.includes(n1(o.type==='table'?o.cell:o.text));
 const r=t[o.type]??=[0,0];r[1]++;if(ok)r[0]++;else if(show==='olm'&&o.type!=='table')console.log(o.type,k.split('/').pop(),JSON.stringify(o.before?[o.before,o.after]:o.text).slice(0,160))}
 console.log('olmOCR checks:',Object.entries(t).map(([k,[a,b]])=>`${k} ${a}/${b}`).join('  '),' (skipped on scans',scan+')')}
// B. reference text
{const G=rd(name+'-gt');let a=[],b=[];for(const[f,o]of G){const id=f.split('/').pop().replace('.pdf','').replace('GeoTopo','GeoTopo-book');const g=fs.readFileSync(`/corpus/pypdf-bench/read/extraction-ground-truth/${id}.txt`,'utf8');a.push(dice(n1(g),n1(o.t)));b.push(wf(g.replace(/-\n/g,''),(o.t||'').replace(/-\n/g,'')))}const m=x=>(x.reduce((p,q)=>p+q,0)/x.length).toFixed(4);if(a.length)console.log('reference texts ('+a.length+'): letters',m(a),' words',m(b))}
// C. where PDF.js and PDFium agree
{const S={};for(const[f,o]of O){const set=f.split('/')[2];const j=J.get(f),p=P.get(f),r=S[set]??={files:0,err:0,both:0,good:0,words:0,w:0,bad:[]};r.files++;if(o.t==null)r.err++;const a=n1(j?.t),b=n1(p?.t);if(a.length<40||b.length<40||dice(a,b)<.98)continue;r.both++;const c=n1(o.t);const d=Math.max(dice(a,c),dice(b,c));if(d>=.98)r.good++;else r.bad.push([d.toFixed(3),f.replace('/corpus/',''),o.err||'']);if(set==='olmocr'||set==='safedocs'){r.w++;r.words+=Math.max(wf(j.t,o.t),wf(p.t,o.t))}}
for(const[k,r]of Object.entries(S)){console.log(k.padEnd(14),'files',r.files,'errors',r.err,' others agree on',r.both,' we match',r.good,`(${(100*r.good/r.both).toFixed(1)}%)`,r.w?'words '+(r.words/r.w).toFixed(4):'');if(show==='bad')for(const b of r.bad.sort())console.log('   ',b.join(' '))}}
let ms=0;for(const o of O.values())ms+=o.ms;console.log('time',(ms/1000).toFixed(1),'s; not finished:',[...O.values()].filter(o=>/timeout|died|unreach|memory|stack/i.test(o.err||'')).map(o=>o.f.split('/').pop()+':'+o.err).slice(0,8).join(', '))
