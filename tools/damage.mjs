// damage.mjs LIST SECONDS SEED OUT [WORKERS]: harms real files at random (LIST has one path per line) and reads them. For
// packages, half of the harm is done inside a part. Nothing may trap, hang or give places outside the text. Each case that
// does is kept in OUT. The same seed gives the same cases.
import fs from 'fs'; import path from 'path'; import { inflateRawSync, crc32 } from 'zlib'; import { Worker, isMainThread, parentPort, workerData } from 'worker_threads';
const SLOW = 3000, STUCK = 60000;
if (isMainThread) {
  const [,, list, seconds, seed, out, workers = 8] = process.argv, total = {}, kinds = {}; fs.mkdirSync(out, { recursive: true });
  const end = Date.now() + seconds * 1000; let slowest = 0, made = 0;
  await Promise.all(Array.from({ length: +workers }, (_, k) => new Promise(done => {
    let w, timer, turn = 0;
    const start = () => {
      w = new Worker(new URL(import.meta.url), { workerData: { list, seed: +seed * 1000 + k + 100 * turn++, end, out }, resourceLimits: { maxOldGenerationSizeMb: 1500 } });
      const watch = () => { clearTimeout(timer); timer = setTimeout(() => { total.stuck = (total.stuck ?? 0) + 1; w.terminate(); start(); }, STUCK); };
      watch();
      w.on('message', m => { watch(); if (m === 'end') { clearTimeout(timer); w.terminate(); return done(); } made += m.n; slowest = Math.max(slowest, m.slowest); for (const x in m.total) total[x] = (total[x] ?? 0) + m.total[x]; for (const x in m.kinds) kinds[x] = (kinds[x] ?? 0) + m.kinds[x]; });
      w.on('error', e => { total['worker ' + e.code] = (total['worker ' + e.code] ?? 0) + 1; start(); });
    };
    start();
  })));
  console.log(made, 'cases', JSON.stringify(total), JSON.stringify(kinds), 'slowest', Math.round(slowest), 'ms');
  process.exit(Object.keys(total).some(k => /trap|stuck|broken|worker|slow/.test(k)) ? 1 : 0);
}
// Notes what the library itself turns into an error.
let trap = null; const Real = WebAssembly.Instance;
WebAssembly.Instance = function (m, i) {
  const x = new Real(m, i).exports, own = { ...x };
  for (const n of ['docread_read', 'docread_text']) own[n] = (...a) => { try { return x[n](...a); } catch (e) { trap = `${e.name}: ${e.message} at ${Math.round(x.memory.buffer.byteLength / 1048576)} MB`; throw e; } };
  return { exports: own };
};
const { load } = await import('../js/index.mjs'), all = await load(new URL('../js/docread-cjk.wasm', import.meta.url));
let s = workerData.seed * 2654435761 >>> 0 || 1; const R = n => { s ^= s << 13; s ^= s >>> 17; s ^= s << 5; return (s >>> 0) % n; };
const by = {}; for (const f of fs.readFileSync(workerData.list, 'utf8').trim().split('\n')) (by[path.extname(f).toLowerCase()] ??= []).push(f);
const kinds = Object.keys(by), pick = a => a[R(a.length)];
function unzip(b) {
  const out = [], e = b.lastIndexOf('PK\x05\x06', 'latin1'); if (e < 0 || e + 22 > b.length) return null;
  let n = b.readUInt16LE(e + 10), p = b.readUInt32LE(e + 16);
  while (n--) {
    if (p + 46 > b.length || b.readUInt32LE(p) !== 0x02014b50) return null;
    const how = b.readUInt16LE(p + 10), size = b.readUInt32LE(p + 20), name = b.readUInt16LE(p + 28), at = b.readUInt32LE(p + 42); if (at + 30 > b.length) return null;
    const from = at + 30 + b.readUInt16LE(at + 26) + b.readUInt16LE(at + 28); let t = b.subarray(from, from + size);
    try { if (how === 8) t = inflateRawSync(t, { maxOutputLength: 3e6 }); } catch { return null; }
    out.push([b.toString('utf8', p + 46, p + 46 + name), Buffer.from(t)]); p += 46 + name + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32);
  }
  return out;
}
function zip(parts) {
  const L = [], C = []; let o = 0;
  for (const [n, t] of parts) {
    const name = Buffer.from(n), h = Buffer.alloc(30), c = Buffer.alloc(46), sum = crc32(t);
    h.writeUInt32LE(0x04034b50); h.writeUInt16LE(20, 4); h.writeUInt32LE(sum, 14); h.writeUInt32LE(t.length, 18); h.writeUInt32LE(t.length, 22); h.writeUInt16LE(name.length, 26);
    c.writeUInt32LE(0x02014b50); c.writeUInt16LE(20, 6); c.writeUInt32LE(sum, 16); c.writeUInt32LE(t.length, 20); c.writeUInt32LE(t.length, 24); c.writeUInt16LE(name.length, 28); c.writeUInt32LE(o, 42);
    L.push(h, name, t); C.push(c, name); o += 30 + name.length + t.length;
  }
  const c = Buffer.concat(C), e = Buffer.alloc(22); e.writeUInt32LE(0x06054b50); e.writeUInt16LE(parts.length, 8); e.writeUInt16LE(parts.length, 10); e.writeUInt32LE(c.length, 12); e.writeUInt32LE(o, 16);
  return Buffer.concat([...L, c, e]);
}
const EDGES = [0, 1, 2, 127, 128, 255, 256, 32767, 32768, 65535, 65536, 0x7fffffff, 0x80000000, 0xfffffffe, 0xffffffff], DIGITS = ['0', '-1', '65536', '2147483647', '4294967295', '4294967296', '18446744073709551615', '1e308', '-0.5', '999999'];
function harm(b, other) {
  b = Buffer.from(b);
  for (let i = 1 + R(8); i > 0 && b.length > 8; i--) {
    const at = R(b.length), n = Math.min(1 + R(R(4) ? 64 : 4096), b.length - at);
    switch (R(13)) {
      case 0: b[at] ^= 1 << R(8); break;
      case 1: b[at] = R(256); break;
      case 2: if (at + 2 <= b.length) b.writeUInt16LE(pick(EDGES) & 65535, at); break;
      case 3: if (at + 4 <= b.length) b.writeUInt32LE(pick(EDGES), at); break;
      case 4: if (at + 4 <= b.length) b.writeUInt32BE(pick(EDGES), at); break;
      case 5: b = Buffer.concat([b.subarray(0, at), b.subarray(at + n)]); break;
      case 6: b = Buffer.concat([b.subarray(0, at + n), b.subarray(at)]); break;
      case 7: { const few = b.subarray(at, at + Math.min(n, 200)); b = Buffer.concat([b.subarray(0, at), ...Array(1 + R(R(20) ? 30 : 3000)).fill(few), b.subarray(at)]); break; }
      case 8: { const from = R(other.length); b = Buffer.concat([b.subarray(0, at), other.subarray(from, from + n), b.subarray(at + R(2) * n)]); break; }
      case 9: if (!R(4)) b = b.subarray(0, at); break;
      case 10: b.copy(b, R(b.length), at, at + n); break;
      case 11: { let p = at; while (p < b.length && p < at + 400 && !(b[p] >= 48 && b[p] <= 57)) p++; let q = p; while (q < b.length && b[q] >= 48 && b[q] <= 57) q++; if (q > p) b = Buffer.concat([b.subarray(0, p), Buffer.from(pick(DIGITS)), b.subarray(q)]); break; }
      default: { let p = b.indexOf(60, at); const q = b.indexOf(62, p); if (p >= 0 && q > p && q - p < 2000) { const tag = b.subarray(p, q + 1), to = b.indexOf(60, R(b.length)); b = R(2) || to < 0 ? Buffer.concat([b.subarray(0, p), b.subarray(q + 1)]) : Buffer.concat([b.subarray(0, to), tag, b.subarray(to)]); } }
    }
  }
  return b;
}
const cache = new Map(), get = f => { if (!cache.has(f)) { if (cache.size > 40) cache.clear(); const b = fs.readFileSync(f); cache.set(f, { b, parts: b[0] === 0x50 && b[1] === 0x4b && b.length < 2e6 ? unzip(b) : null }); } return cache.get(f); };
let n = 0, slowest = 0, total = {}, seen = {}, told = Date.now();
const keep = (what, f, b, more) => { total[what] = (total[what] ?? 0) + 1; if (total[what] < 20) { const name = `${what}-${workerData.seed}-${n}${path.extname(f)}`; fs.writeFileSync(path.join(workerData.out, name), b); fs.appendFileSync(path.join(workerData.out, 'log.txt'), `${name}\t${more}\t${f}\n`); } };
while (Date.now() < workerData.end) {
  const x = pick(kinds), f = pick(by[x]), { b, parts } = get(f); if (b.length > 1.5e6 || b.length < 9) continue;
  const g = get(pick(by[x])); let bad;
  if (parts?.length && R(2)) { const c = parts.map(p => [...p]), i = R(c.length), o = g.parts?.length ? pick(g.parts)[1] : g.b; c[i][1] = harm(c[i][1], o.length ? o : b); bad = zip(c); } else bad = harm(b, g.b);
  n++; trap = null; const t = performance.now(); let d, e;
  try { d = R(4) ? all.read(bad) : all.text(bad); } catch (x) { e = x; }
  const ms = performance.now() - t; slowest = Math.max(slowest, ms);
  if (trap) keep('trap', f, bad, trap); else if (e && !e.code) keep('broken', f, bad, e.stack.split('\n').slice(0, 2).join(' '));
  if (ms > SLOW) keep('slow', f, bad, `${Math.round(ms)} ms`);
  seen[d?.kind ?? e?.code] = (seen[d?.kind ?? e?.code] ?? 0) + 1;
  if (d?.spans) {
    let last = 0, wrong = '';
    for (const p of d.spans) { if (p.start < last || p.end < p.start || p.end > d.markdown.length) wrong = 'span'; last = p.start; }
    last = 0; for (const p of d.blocks) { if (p.start < last || p.end < p.start || p.end > d.markdown.length) wrong = 'block'; last = p.start; }
    for (const p of [...d.spans, ...d.blocks, ...d.hidden]) if (p.at.page > Math.max(1, d.pages.length)) wrong = `page ${p.at.page} of ${d.pages.length}`;
    if (/[\0-\x08\x0b-\x1f\x7f]|[\u{e0000}-\u{e007f}]{8}|[\u200b-\u200f\u202a-\u202e\u2060-\u206f]{16}/u.test(d.markdown.replace(/\u{1f3f4}[\u{e0020}-\u{e007f}]+/gu, ''))) wrong = 'control character';
    if (wrong) keep('broken', f, bad, wrong);
  }
  if (!R(200)) { let again; try { again = all.read(bad).markdown; } catch (x) { again = x.code; } let once; try { once = all.read(bad).markdown; } catch (x) { once = x.code; } if (again !== once) keep('broken', f, bad, 'not the same twice'); }
  if (Date.now() - told > 2000) { parentPort.postMessage({ n, slowest, total, kinds: seen }); told = Date.now(); total = {}; seen = {}; n = 0; workerData.seed += 0.01; }
}
parentPort.postMessage({ n, slowest, total, kinds: seen }); parentPort.postMessage('end');
