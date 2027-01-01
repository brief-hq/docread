// Damages real files and checks for traps, slow cases and silently wrong text; damaged XML is also compared with the
// reference. usage: node fuzz.js WASM SEED SECONDS DIR...
const fs = require('fs'), path = require('path'), ff = require('fflate'), ref = require('./reference.js'), ours = require('./load.js')(process.argv[2])
const [seed, secs] = process.argv.slice(3, 5).map(Number), dirs = process.argv.slice(5)
let x = (seed * 2654435761 >>> 0) || 1; const rnd = n => { x ^= x << 13; x >>>= 0; x ^= x >>> 17; x ^= x << 5; x >>>= 0; return x % n }
const find = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? find(path.join(d, e.name)) : /\.docx$/i.test(e.name) ? [path.join(d, e.name)] : [])
const seeds = dirs.flatMap(find).filter(f => fs.statSync(f).size < 150000).map(f => { const data = fs.readFileSync(f), r = ours(data); let parts; try { parts = ff.unzipSync(data) } catch (e) {} return { f, data, text: r.text, parts } }).filter(s => s.text !== undefined && s.parts && s.parts['word/document.xml'] && s.parts['word/document.xml'].length < 400000)
const bits = ['<w:tab/>', '<w:br/>', '<w:p>', '</w:p>', '<w:r>', '</w:r>', '<w:del>', '</w:del>', '<w:tbl>', '</w:tbl>', '<w:tr>', '</w:tr>', '<w:tc>', '</w:tc>', '<w:p/>', '<w:tr/>', '<w:tc/>', '<w:tbl/>', '<w:txbxContent>', '</w:txbxContent>', '<w:txbxContent><w:p><w:r><w:t>box</w:t></w:r></w:p></w:txbxContent>', '<w:r><w:fldChar w:fldCharType="begin"/></w:r>', '<w:r><w:fldChar w:fldCharType="separate"/></w:r>', '<w:r><w:fldChar w:fldCharType="end"/></w:r>', '<w:r><w:rPr><w:vanish/></w:rPr><w:t>x</w:t></w:r>', '<w:pPr><w:rPr><w:del/></w:rPr></w:pPr>', '<w:trPr><w:del/></w:trPr>', '<!--c-->', '<![CDATA[ z ]]>', '&#x41;', '&lt;', '&bad;', '<?p i?>', '\n', ']]>', '\0', '<w:sym w:font="Symbol" w:char="F061"/>', '<w:moveFrom><w:r><w:t>q</w:t></w:r></w:moveFrom>', '<w:sectPr/>', '<w:footnoteReference w:id="1"/>']
function mutate (xml) {
  let s = xml; const tags = [...s.matchAll(/<[^>]*>/g)].map(m => [m.index, m.index + m[0].length]); if (!tags.length) return s
  for (let k = 1 + rnd(3); k--;) {
    const t = tags[rnd(tags.length)], at = t[rnd(2)], u = tags[rnd(tags.length)]
    switch (rnd(7)) {
      case 0: s = s.slice(0, t[0]) + s.slice(t[1]); break
      case 1: case 2: case 3: s = s.slice(0, at) + bits[rnd(bits.length)] + s.slice(at); break
      case 4: { // a whole element copied elsewhere
        const name = /^<([\w:]+)/.exec(s.slice(u[0], u[1])); if (!name) break
        const e = s.indexOf(`</${name[1]}>`, u[0]); if (e > 0 && e - u[0] < 5000) s = s.slice(0, at) + s.slice(u[0], e + name[1].length + 3) + s.slice(at); break }
      case 5: s = s.slice(0, Math.min(t[0], u[0])) + s.slice(Math.max(t[0], u[0])); break
      case 6: { const i = rnd(s.length); s = s.slice(0, i) + String.fromCharCode(32 + rnd(95)) + s.slice(i + 1) }
    }
  }
  return s
}
const t = { seeds: seeds.length, raw: 0, rawRefused: 0, rawSame: 0, rawWrong: 0, xml: 0, xmlRefused: 0, xmlEqual: 0, xmlRefRefused: 0, xmlDiffer: 0, traps: 0, slowest: 0 }, shown = {}
const note = (k, ...a) => { t[k]++; if ((shown[k] = (shown[k] || 0) + 1) <= 6) console.log(k, ...a) }
const until = Date.now() + secs * 1000
while (Date.now() < until) {
  const s = seeds[rnd(seeds.length)], raw = rnd(3) === 0; let d
  if (raw) { d = Buffer.from(s.data); if (rnd(8) === 0) d = d.subarray(0, rnd(d.length)); else for (let k = 1 + rnd(3); k--;) d[rnd(d.length)] ^= 1 << rnd(8) } else {
    const doc = Buffer.from(s.parts['word/document.xml']); if (doc[0] > 0xFD) continue
    d = Buffer.from(ff.zipSync({ ...Object.fromEntries(Object.entries(s.parts).filter(([k]) => /rels|notes/.test(k))), 'word/document.xml': Buffer.from(mutate(doc.toString())) }, { level: 0 }))
  }
  const from = performance.now(), r = ours(d), ms = performance.now() - from; if (ms > t.slowest) t.slowest = ms
  if (r.trap) { const f = `trap-${seed}-${t.traps}.docx`; fs.writeFileSync(f, d); note('traps', f, s.f, r.trap) }
  if (raw) { t.raw++; if (r.refused) t.rawRefused++; else if (r.text === s.text) t.rawSame++; else if (!r.trap) { const f = `wrong-${seed}-${t.rawWrong}.docx`; fs.writeFileSync(f, d); note('rawWrong', f, s.f) } } else {
    t.xml++; if (r.refused) { t.xmlRefused++; continue }
    let o; try { o = ref(d) } catch (e) { t.xmlRefRefused++; continue }
    if (o === r.text) t.xmlEqual++; else if (!r.trap) { const f = `differ-${seed}-${t.xmlDiffer}.docx`; fs.writeFileSync(f, d); let i = 0; while (o[i] === r.text[i]) i++; note('xmlDiffer', f, JSON.stringify(r.text.slice(Math.max(0, i - 15), i + 25)), 'ref', JSON.stringify(o.slice(Math.max(0, i - 15), i + 25))) }
  }
}
console.log(JSON.stringify(t))
