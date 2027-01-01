// build.mjs [PART...]: builds the WebAssembly files in js/ (all of them, or those named), gives each a
// maximum of memory and large steps to it, and prints their sizes.
import fs from 'fs'; import zlib from 'zlib'; import { execFile } from 'child_process'; import { promisify } from 'util';
const PARTS = { all: ['docread_wasm', 'docread.wasm'], cjk: ['docread_wasm_cjk', 'docread-cjk.wasm'], pdf: ['docread_wasm_pdf', 'docread-pdf.wasm'], office: ['docread_wasm_office', 'docread-office.wasm'], old: ['docread_wasm_old', 'docread-old.wasm'], open: ['docread_wasm_open', 'docread-open.wasm'], web: ['docread_wasm_web', 'docread-web.wasm'] };
// 1 GiB in pages of 64 KiB. A file that needs more is refused as damaged.
const MOST = 16384;
const leb = n => { const out = []; do { out.push(n & 127 | (n > 127 ? 128 : 0)); n >>>= 7; } while (n); return out; };
function number(b, at) { let v = 0, s = 0, x; do { x = b[at.p++]; v |= (x & 127) << s; s += 7; } while (x & 128); return v >>> 0; }
// Takes memory in large steps: (n) => the first of: growing by half of what there is, if that is more than n; growing by n.
const GROW = [1, 1, 0x7f, 0x20, 0, 0x3f, 0, 0x41, 1, 0x76, 0x22, 1, 0x49, 4, 0x40, 0x20, 1, 0x40, 0, 0x22, 1, 0x41, 0x7f, 0x47, 4, 0x40, 0x20, 1, 0x0f, 0x0b, 0x0b, 0x20, 0, 0x40, 0, 0x0b];
// Two things that this toolchain has no option for. Memory gets a maximum. And it grows in large steps, because in Node every
// step may collect the garbage of the whole program: the allocator asks for what it needs at the moment, and uses what it finds.
function finish(file) {
  const b = fs.readFileSync(file), at = { p: 8 }, parts = [b.subarray(0, 8)]; let type, count, done = 0;
  const section = (id, body) => parts.push(Buffer.from([id, ...leb(body.length)]), body);
  while (at.p < b.length) {
    const id = b[at.p++], size = number(b, at), from = at.p, end = from + size, body = b.subarray(from, end);
    if (id === 2) throw new Error(`${file}: it asks for something from outside`);
    if (id === 1) { const n = number(b, at); type = n; section(1, Buffer.concat([Buffer.from(leb(n + 1)), b.subarray(at.p, end), Buffer.from([0x60, 1, 0x7f, 1, 0x7f])])); }
    else if (id === 3) { count = number(b, at); section(3, Buffer.concat([Buffer.from(leb(count + 1)), b.subarray(at.p, end), Buffer.from(leb(type))])); }
    else if (id === 5) {
      const n = number(b, at), flags = number(b, at), least = number(b, at); if (n !== 1 || flags > 1) throw new Error(`${file}: a memory section of another form`);
      section(5, Buffer.from([1, 1, ...leb(least), ...leb(MOST)]));
    } else if (id === 10) {
      const n = number(b, at), out = [Buffer.from(leb(n + 1))];
      for (let i = 0; i < n; i++) {
        const long = number(b, at); let f = b.subarray(at.p, at.p + long); at.p += long;
        // `+ 1`, memory.grow, and the comparison with -1: what the allocator looks like in each place it was copied to.
        for (let k; (k = f.indexOf(Buffer.from([0x41, 1, 0x6a, 0x40, 0, 0x41, 0x7f]))) >= 0; done++) f = Buffer.concat([f.subarray(0, k + 3), Buffer.from([0x10, ...leb(count)]), f.subarray(k + 5)]);
        out.push(Buffer.from(leb(f.length)), f);
      }
      out.push(Buffer.from([GROW.length, ...GROW])); section(10, Buffer.concat(out));
    } else section(id, body);
    at.p = end;
  }
  if (done !== 3) throw new Error(`${file}: grows memory in ${done} places, not 3`);
  const all = Buffer.concat(parts); if (!WebAssembly.validate(all)) throw new Error(`${file}: not valid any more`);
  fs.writeFileSync(file, all);
}
const js = new URL('../js/', import.meta.url).pathname;
// `s` is a sixth smaller than `3`, and a twentieth slower.
const run = promisify(execFile);
// All at once, and the sizes in the order asked for.
const made = (process.argv.length > 2 ? process.argv.slice(2) : Object.keys(PARTS)).map(async name => {
  const [root, file] = PARTS[name], out = js + file;
  await run('blood', ['build', `${root}.root`, '-o', out, '--cdylib', '--target', 'wasm32-unknown-unknown', '--opt', 's'], { cwd: js + '..' });
  finish(out);
  const b = fs.readFileSync(out);
  return [name.padEnd(7), file.padEnd(20), String(b.length).padStart(9), 'gzip', String(zlib.gzipSync(b, { level: 9 }).length).padStart(7), 'brotli', String(zlib.brotliCompressSync(b).length).padStart(7)];
});
for (const line of made) console.log(...await line);
