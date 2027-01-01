// Both exports on one input: `text`, then `read` with and without guessing in turn
let n=0;
// Each input gets an instance of its own; without this (node --expose-gc) they pile up until the container runs out of memory
export function run(mod,d){if(n%200==0)globalThis.gc?.();let r=null;for(const[f,more]of[['docread_text',[]],['docread_read',[n++%2]]]){const x=new WebAssembly.Instance(mod,{}).exports;const p=x.blood_alloc(d.length,1)>>>0;new Uint8Array(x.memory.buffer,p,d.length).set(d);const cap=1<<20,o=x.blood_alloc(cap,1)>>>0;const q=x[f](p,d.length,...more,o,cap);if(q>=0)r={length:q,text:"",pages:0}}return r}
