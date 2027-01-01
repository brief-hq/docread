// Words in text checked by other projects (docling's .md, pandoc's .native) against ours. usage: node groundtruth.js DOCREAD CORPUS
const fs = require('fs'), path = require('path'), cp = require('child_process')
const [bin, C] = process.argv.slice(2), run = f => { const r = cp.spawnSync(bin, [f], { maxBuffer: 1 << 28 }); return r.status ? null : r.stdout.toString() }
const words = s => (s.normalize('NFKC').match(/[\p{L}\p{N}]+/gu) || [])
const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)])
function diff (a, b) { const m = new Map(); for (const w of a) m.set(w, (m.get(w) || 0) + 1); for (const w of b) m.set(w, (m.get(w) || 0) - 1); return [[...m].filter(x => x[1] > 0).flatMap(x => Array(x[1]).fill(x[0])), [...m].filter(x => x[1] < 0).flatMap(x => Array(-x[1]).fill(x[0]))] }
const sets = {
  docling: walk(C + '/docling/tests/data').filter(f => /docx.*\.md$/.test(f)).map(f => [walk(C + '/docling/tests/data').find(x => path.basename(x) === path.basename(f).replace(/\.md$/, '').replace(/(\.docx)?$/, '.docx')), f, s => s.replace(/<!--.*?-->|!?\[([^\]]*)\]\([^)]*\)/gs, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/\\(?=[_*])/g, '').replace(/<\/?\w+>/g, ' ')]),
  pandoc: walk(C + '/pandoc/test/docx').filter(f => f.endsWith('.native')).map(f => [f.replace(/\.native$/, '.docx'), f, s => { const o = []; s.replace(/\b(Str|Code\s*\([^)]*\)|Math \w+)\s*"((?:[^"\\]|\\.)*)"|\bSpace\b|\bSoftBreak\b|\bLineBreak\b|\b(Para|Plain|Header|Cell|Table|Note|CodeBlock)\b/g, (m, k, v) => { o.push(v !== undefined ? v.replace(/\\(\d+)(\\&)?/g, (_, n) => String.fromCodePoint(n)).replace(/\\"/g, '"') : ' ') }); return o.join('') }])
}
for (const k in sets) {
  const t = { files: 0, same: 0, missing: 0, extra: 0, words: 0 }
  for (const [doc, f, clean] of sets[k]) {
    if (!doc || !fs.existsSync(doc)) continue
    const o = run(doc); if (o === null) { console.log('refused', doc); continue }
    const w = words(clean(fs.readFileSync(f, 'utf8'))), [miss, extra] = diff(w, words(o)); t.files++; t.words += w.length; t.missing += miss.length; t.extra += extra.length
    if (!miss.length && !extra.length) t.same++; else console.log(k, path.basename(doc), 'MISSING', miss.length, miss.slice(0, 12).join(' '), '| EXTRA', extra.length, extra.slice(0, 12).join(' '))
  }
  console.log(k, JSON.stringify(t))
}
