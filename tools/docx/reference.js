// What a reader sees in a .docx, worked out on a DOM tree with fflate and xmldom. Written from the rules in the README
// and the Open XML standard, not from the Blood code, so that the two can check each other.
const ff = require('fflate'), path = require('path').posix, ding = require('dingbat-to-unicode')
const { DOMParser } = require('@xmldom/xmldom')
const W = /\/wordprocessingml\/(2006\/)?main$/, M = /\/(officeDocument\/2006|ooxml\/officeDocument)\/math$/, MC = /markup-compatibility\/2006$/
const ns = n => W.test(n.namespaceURI || '') ? 'w' : M.test(n.namespaceURI || '') ? 'm' : MC.test(n.namespaceURI || '') ? 'mc' : ''
const name = n => ns(n) + ':' + n.localName
const kids = n => { const r = []; for (let c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 1) r.push(c); return r }
const kid = (n, ...names) => names.reduce((a, x) => a && kids(a).find(c => name(c) === x), n)
const attr = (n, local) => { for (let i = 0; i < n.attributes.length; i++) if (n.attributes[i].localName === local || n.attributes[i].name === local) return n.attributes[i].value; return '' }
const on = n => n && !['0', 'false', 'off'].includes(attr(n, 'val'))
const GONE = new Set(['w:del', 'w:moveFrom', 'w:delText', 'w:instrText', 'w:delInstrText', 'w:rt', 'w:pPr', 'w:rPr', 'w:tblPr', 'w:trPr', 'w:tcPr', 'w:sectPr'])
function dom (bytes) {
  const b = Buffer.from(bytes); let s
  if (b[0] === 0xFF && b[1] === 0xFE || b[1] === 0) s = b.toString('utf16le')
  else if (b[0] === 0xFE && b[1] === 0xFF || b[0] === 0) s = Buffer.from(b).swap16().toString('utf16le')
  else s = b.toString('utf8')
  const bad = (l, m) => { if (l !== 'warning') throw new Error('xml: ' + m) }
  return new DOMParser({ onError: bad, errorHandler: bad }).parseFromString(s.replace(/^\ufeff/, ''), 'text/xml').documentElement
}
function keeps (n) { for (; n && n.nodeType === 1; n = n.parentNode) { const v = n.getAttribute('xml:space'); if (v) return v === 'preserve' } return false }
function chars (n) { let s = ''; for (let c = n.firstChild; c; c = c.nextSibling) if (c.nodeType === 3 || c.nodeType === 4) s += c.data; if (!keeps(n)) s = s.replace(/^[\x00-\x20]+|[\x00-\x20]+$/g, ''); return s.replace(/[\r\n]/g, ' ') }
function symbol (f, c) {
  const d = ding.codePoint(f.replace(/\b\w/g, x => x.toUpperCase()), c >= 0xF000 && c < 0xF100 ? c - 0xF000 : c)
  if (d) return String.fromCodePoint(d.codePoint)
  return /^(symbol|wingdings( [23])?|webdings)$/i.test(f) || !(c >= 32) || (c >= 0xD800 && c <= 0xF8FF) ? '\ufffd' : String.fromCodePoint(c)
}
// Elements inside field instructions, found in one pass in document order because fields cross paragraphs.
function instructions (root) {
  const dead = new Set(), order = [], open = []
  ;(function go (n) {
    for (const c of kids(n)) {
      if (GONE.has(name(c))) continue
      if (name(c) === 'w:fldChar') {
        const k = attr(c, 'fldCharType')
        if (k === 'begin') open.push({ at: order.length, code: true })
        else if (open.length) {
          const f = open[open.length - 1]
          if (f.code) for (let i = f.at; i < order.length; i++) dead.add(order[i])
          f.code = false
          if (k === 'end') open.pop()
        }
      }
      order.push(c); if (c.localName !== 't' || !ns(c)) go(c)
    }
  })(root)
  return dead
}
function story (root, notes) {
  const dead = instructions(root)
  const all = (n, c) => kids(n).map(k => walk(k, c)).join('')
  function walk (n, c) {
    const t = name(n)
    if (GONE.has(t)) return ''
    const leaf = s => dead.has(n) || c.hidden ? '' : s
    switch (t) {
      case 'w:t': case 'm:t': {
        const fonts = kid(n.parentNode, 'w:rPr', 'w:rFonts'), f = fonts && attr(fonts, 'ascii')
        return leaf(/^(symbol|wingdings( [23])?|webdings)$/i.test(f || '') ? chars(n).replace(/[\x21-\xff\uf020-\uf0ff]/g, x => symbol(f, x.charCodeAt(0))) : chars(n))
      }
      case 'w:br': case 'w:cr': return leaf('\n')
      case 'w:tab': case 'w:ptab': return leaf('\t')
      case 'w:noBreakHyphen': return leaf('\u2011')
      case 'w:sym': return leaf(symbol(attr(n, 'font'), parseInt(attr(n, 'char'), 16)))
      case 'w:footnoteReference': notes.foot.push(attr(n, 'id')); return ''
      case 'w:endnoteReference': notes.end.push(attr(n, 'id')); return ''
      case 'w:r': case 'm:r': { const h = on(kid(n, 'w:rPr', 'w:vanish')); return all(n, { ...c, hidden: c.hidden || h }) }
      case 'w:p': {
        const boxes = [], s = all(n, { ...c, boxes }), mark = kid(n, 'w:pPr', 'w:rPr')
        const frame = kid(n, 'w:pPr', 'w:framePr'), drop = frame && !['', 'none'].includes(attr(frame, 'dropCap'))
        const joined = (drop || mark && (kid(mark, 'w:del') || kid(mark, 'w:moveFrom'))) && !boxes.length
        return s + (joined ? '' : '\n') + boxes.join('')
      }
      case 'w:tc': return c.row ? all(n, { ...c, row: false }).replace(/\n$/, '') + '\t' : all(n, c)
      case 'w:txbxContent': { const s = all(n, { ...c, boxes: [], row: false }); if (s.trim()) c.boxes.push(s); return '' }
      case 'w:tr': {
        const p = kid(n, 'w:trPr')
        if (p && (kid(p, 'w:del') || on(kid(p, 'w:hidden')))) return ''
return all(n, { ...c, row: true }).replace(/\t$/, '') + '\n'
      }
      case 'mc:AlternateContent': {
        for (const b of kids(n)) { const c2 = { ...c, boxes: [] }, s = all(b, c2); if ((s + c2.boxes.join('')).trim()) { c.boxes.push(...c2.boxes); return s } }
        return ''
      }
      case 'm:d': {
        const p = kid(n, 'm:dPr'), v = (k, d) => { const e = p && kid(p, k); return e ? attr(e, 'val') : d }
        const e = kids(n).filter(k => name(k) === 'm:e').map(k => all(k, c))
        return e.length ? v('m:begChr', '(') + e.join(v('m:sepChr', '|')) + v('m:endChr', ')') : ''
      }
      case 'm:naryPr': { const e = kid(n, 'm:chr'); return e ? attr(e, 'val') : '\u222b' }
      case 'm:den': return '/' + all(n, c)
      case 'm:rad': return '\u221a' + all(n, c)
    }
    return all(n, c)
  }
  return { walk, all }
}
module.exports = function read (buf) {
  const z = ff.unzipSync(buf), low = new Map(Object.keys(z).map(k => [k.toLowerCase(), k])), get = p => z[low.get(p.toLowerCase())]
  const rel = (file, dir, type) => { const r = get(file); if (!r) return; const e = kids(dom(r)).find(x => attr(x, 'Type').endsWith(type) && attr(x, 'TargetMode') !== 'External'); return e && path.join('/', attr(e, 'Target').startsWith('/') ? '' : dir, attr(e, 'Target')).slice(1) }
  const main = rel('_rels/.rels', '', '/officeDocument') || 'word/document.xml', notes = { foot: [], end: [] }
  const root = dom(get(main)); if (name(root) !== 'w:document') throw new Error('not word')
  const top = { boxes: [], hidden: false }
  let out = story(root, notes).all(root, top) + top.boxes.join('')
  const dir = path.dirname(main), rels = path.join(dir, '_rels', path.basename(main) + '.rels')
  for (const [k, ids] of [['footnotes', notes.foot], ['endnotes', notes.end]]) {
    const p = ids.length && rel(rels, dir, '/' + k); if (!p || !get(p)) continue
    const r = dom(get(p)), s = story(r, { foot: [], end: [] })
    for (const id of new Set(ids.map(Number))) { const n = kids(r).find(x => +attr(x, 'id') === id && ['', 'normal'].includes(attr(x, 'type'))); if (n) { const c = { boxes: [], hidden: false }; out += s.all(n, c) } }
  }
  return out
}
if (require.main === module) process.stdout.write(module.exports(require('fs').readFileSync(process.argv[2])))
