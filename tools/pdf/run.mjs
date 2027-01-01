// node run.mjs ENGINE OUT LIST SHARD SHARDS
import {Worker} from 'worker_threads';import fs from 'fs';
const[,,engine,out,list,sh,n]=process.argv;const files=fs.readFileSync(list,'utf8').trim().split('\n').filter((_,i)=>i%n==sh);
const mk=()=>new Promise(r=>{const w=new Worker(new URL('./worker.mjs',import.meta.url),{workerData:{engine},resourceLimits:{maxOldGenerationSizeMb:1500}});w.on('error',()=>{});w.once('message',()=>r(w))});
let w=await mk();const fd=fs.openSync(out+'.'+sh,'w');
for(const f of files){const r=await new Promise(res=>{const done=x=>{clearTimeout(t);w.removeAllListeners('message');w.removeAllListeners('exit');res(x)};const t=setTimeout(()=>done({t:null,err:'timeout',dead:1,ms:2e4}),2e4);w.once('message',done);w.once('exit',()=>done({t:null,err:'worker died',dead:1,ms:0}));w.postMessage(f)});
 if(r.dead||/unreachable|memory|stack/i.test(r.err||'')){await w.terminate();w=await mk()}fs.writeSync(fd,JSON.stringify({f,...r})+'\n')}
process.exit(0)
