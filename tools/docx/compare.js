// Compares docread with the reference and with mammoth. usage: node compare.js DOCREAD DIR... [-v]
const fs = require('fs'), path = require('path'), cp = require('child_process'), mammoth = require('mammoth'), ref = require('./reference.js')
const args = process.argv.slice(2), verbose = args.includes('-v'), [bin, ...dirs] = args.filter(a => a !== '-v')
const find = d => fs.statSync(d).isFile() ? [d] : fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(path.join(d, e.name)) : /\.docx$/i.test(e.name) ? [path.join(d, e.name)] : [])
const squeeze = s => s.replace(/[\s\u00a0]+/g, ' ').trim(), bare = s => s.replace(/[\s\u00a0\u00ad]+/g, '')
const at = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return `@${i} ours ${JSON.stringify(a.slice(Math.max(0, i - 25), i + 40))} other ${JSON.stringify(b.slice(Math.max(0, i - 25), i + 40))}` }
function ours (files) {
  const b = cp.execFileSync(bin, [files[0], ...files], { maxBuffer: 1 << 30 }), r = []
  for (let i = 0; i < b.length;) { const e = b.indexOf(10, i), [st, n, ...w] = b.toString('utf8', i, e).split(' '); r.push({ st, text: b.toString('utf8', e + 1, e + 1 + +n), warn: w.join(' ') }); i = e + 2 + +n }
  return r.slice(1)
}
console.log = (l => (...a) => l(...a))(console.log)
;(async () => {
  for (const d of dirs) {
    const files = find(d).sort(), got = ours(files), t = { files: files.length, exact: 0, spaces: 0, differ: 0, bothRefuse: 0, onlyOursRefuses: 0, onlyRefRefuses: 0, mammothSame: 0, mammothDiffers: 0, mammothRefuses: 0 }
    for (let i = 0; i < files.length; i++) {
      const g = got[i], f = path.relative(d, files[i]) || files[i], b = fs.readFileSync(files[i]); let r, m, why
      try { r = ref(b) } catch (e) { why = e.message.slice(0, 80) }
      try { m = (await mammoth.extractRawText({ buffer: b })).value } catch (e) {}
      if (g.st !== 'ok' || r === undefined) { const k = g.st === 'ok' ? 'onlyRefRefuses' : r === undefined ? 'bothRefuse' : 'onlyOursRefuses'; t[k]++; if (verbose || k === 'onlyOursRefuses') console.log(k, f, g.st, why || '') } else if (g.text === r) t.exact++
      else if (bare(g.text) === bare(r)) { t.spaces++; if (verbose) console.log('spaces', f, at(g.text, r)) } else { t.differ++; console.log('DIFFER', f, at(squeeze(g.text), squeeze(r))) }
      if (g.st === 'ok') { if (m === undefined) t.mammothRefuses++; else if (bare(g.text) === bare(m)) t.mammothSame++; else { t.mammothDiffers++; if (verbose) console.log('mammoth', f, g.warn, at(bare(g.text), bare(m))) } }
    }
    console.log(path.basename(d).padEnd(10), JSON.stringify(t))
  }
})()
