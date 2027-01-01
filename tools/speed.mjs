// speed.mjs: docread next to other readers, on the same files in the same process. Medians of five runs of each file.
import fs from 'fs'; import { createRequire } from 'module'; import { load } from '../js/index.mjs';
const r = createRequire('/opt/js/'), { PDFParse } = r('/opt/js/node_modules/pdf-parse'), mammoth = r('/opt/js/node_modules/mammoth'), excel = r('/opt/js/node_modules/read-excel-file/node');
const { PDFiumLibrary } = await import('/work/pdfium-pkg/pdfium/dist/index.esm.js'), pdfium = await PDFiumLibrary.init();
const big = await load(), small = await load(fs.readFileSync(process.argv[2])), old = process.argv[3] && await (await import(process.argv[3] + '/index.mjs')).load(fs.readFileSync(process.argv[3] + '/docread.wasm'));
const log = console.log; for (const k of ['log', 'warn', 'error']) console[k] = () => {};
const median = a => a.sort((x, y) => x - y)[a.length >> 1];
async function compare(name, files, readers) {
  const total = {}; let used = 0, size = 0;
  for (const file of files) {
    const data = fs.readFileSync(file), row = {}; let ok = true;
    for (const k in readers) {
      const times = [];
      for (let i = 0; i < 5 && ok; i++) { const t = performance.now(); try { if (!(await readers[k](data))) ok = false } catch { ok = false } times.push(performance.now() - t) }
      row[k] = median(times);
    }
    if (!ok) continue; // Only files that every reader opens count.
    used++; size += data.length; for (const k in row) total[k] = (total[k] ?? 0) + row[k];
  }
  log(name, used, 'of', files.length, 'files', (size / 1e6).toFixed(1), 'MB', Object.entries(total).map(([k, v]) => `${k} ${v.toFixed(0)} ms`).join(', '));
}
const C = '/corpus/', walk = p => fs.readdirSync(p, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(p + '/' + e.name) : [p + '/' + e.name]);
const own = (t) => ({ 'docread.text': d => t(big.text(d)), 'docread.read': d => t(big.read(d)), 'small.text': d => t(small.text(d)), 'small.read': d => t(small.read(d)) });
const pdfs = fs.readdirSync(C + 'safedocs').sort().filter((_, i) => i % 7 == 0).slice(0, 45).map(f => C + 'safedocs/' + f);
await compare('PDF', pdfs, {
  'pdf-parse': async d => { const p = new PDFParse({ data: new Uint8Array(d) }); try { return (await p.getText({ pageJoiner: '' })).text.length > 49 } finally { await p.destroy() } },
  pdfium: async d => { const doc = await pdfium.loadDocument(d); let s = ''; for (const p of doc.pages()) s += p.getText(); doc.destroy(); return s.length > 49 },
  ...(old ? { 'docread 0.1': d => old.read(d).text.length > 49 } : {}), ...own(x => (x.text ?? x.markdown).length > 49) });
await compare('Word', walk(C + 'webdocx').filter(f => /docx$/.test(f)).sort(), {
  'mammoth text': async d => (await mammoth.extractRawText({ buffer: d })).value.length > 49,
  'mammoth HTML': async d => (await mammoth.convertToHtml({ buffer: d })).value.length > 49,
  ...(old ? { 'docread 0.1': d => old.read(d).text.length > 49 } : {}), ...own(x => (x.text ?? x.markdown).length > 49) });
const sheets = walk(C + 'office2').concat(walk(C + 'poi')).filter(f => /\.xlsx$/.test(f)).sort().filter((_, i) => i % 6 == 0);
await compare('Excel', sheets, { 'read-excel-file': async d => !!(await (excel.default ?? excel)(d)), ...own(x => true) });
