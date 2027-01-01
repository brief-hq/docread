// Files built to exhaust time, stack or memory. usage: node hostile.js WASM
const ff = require('fflate'), ours = require('./load.js')(process.argv[2], 1 << 27), W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"'
const doc = (body, attrs = '') => Buffer.from(ff.zipSync({ 'word/document.xml': Buffer.from(`<w:document ${W}${attrs}><w:body>${body}</w:body></w:document>`) }, { level: 1 }))
const nest = (a, mid, b, n) => a.repeat(n) + mid + b.repeat(n), long = 'x'.repeat(60e6), all = n => Array.from({ length: n }, (_, i) => ` xmlns:p${i}="http://schemas.openxmlformats.org/wordprocessingml/2006/main"`).join('')
const cases = {
  'deep elements': () => doc(nest('<w:p>', '', '</w:p>', 1e6)),
  'nested text boxes': () => doc(nest('<w:p><w:txbxContent>', `<w:p><w:r><w:t>${long}</w:t></w:r></w:p>`, '</w:txbxContent></w:p>', 120)),
  'nested tables': () => doc(nest('<w:tbl><w:tr><w:tc>', `<w:p><w:r><w:t>${long}</w:t></w:r></w:p>`, '</w:tc></w:tr></w:tbl>', 80)),
  'many namespaces': () => doc('<q/><z:q/>'.repeat(5e6), all(60)), 'too many namespaces': () => doc('<q/>', all(4000)),
  'many tags': () => doc('<w:p/>'.repeat(1e7)), 'many attributes': () => doc(`<w:sym ${Array.from({ length: 4000 }, (_, i) => `a${i}=""`).join(' ')}/>`.repeat(1500)),
  'open fields': () => doc('<w:fldChar w:fldCharType="begin"/>'.repeat(1.5e6)), 'many citations': () => doc('<w:footnoteReference w:id="1"/>'.repeat(1.5e6)),
  'zip bomb': () => doc(' '.repeat(3e8)), 'entity bomb': () => doc('<w:p><w:r><w:t>&#x10FFFF;' + '&amp;'.repeat(1e7) + '</w:t></w:r></w:p>')
}
for (const k in cases) { const d = cases[k](), t = performance.now(), r = ours(d); console.log(k.padEnd(20), `${(d.length / 1e3).toFixed(0)} KB`, `${(performance.now() - t).toFixed(0)} ms`, r.trap ? 'TRAP ' + r.trap : r.refused ? 'refused ' + r.refused : `text ${r.text.length}`) }
