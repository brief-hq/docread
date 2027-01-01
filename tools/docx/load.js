// Calls the WebAssembly build. A trap leaves the instance unusable, so the next call starts a new one.
const fs = require('fs')
module.exports = (file, room = 1 << 25) => {
  const mod = new WebAssembly.Module(fs.readFileSync(file)); if (WebAssembly.Module.imports(mod).length) throw new Error('has imports')
  let w, o; const fresh = () => { w = new WebAssembly.Instance(mod, {}).exports; o = w.blood_alloc(room, 1) >>> 0 }; fresh()
  return d => {
    try {
      const p = w.blood_alloc(d.length, 1) >>> 0; new Uint8Array(w.memory.buffer, p, d.length).set(d)
      const n = w.docx_text(p, d.length, o, room); w.blood_free(p, d.length)
      return n < 0 ? { refused: n } : { text: Buffer.from(w.memory.buffer, o, n).toString() }
    } catch (e) { fresh(); return { trap: String(e.message || e) } }
  }
}
