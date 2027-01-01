// js.mjs: checks the JavaScript wrapper.
import fs from 'fs'; import assert from 'assert'; import { syncBuiltinESMExports } from 'module'; import { load, DocreadError } from '../js/index.mjs';
const d = await load();
const page = content => Buffer.from(`%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 400]/Resources<</Font<</F 5 0 R/B 6 0 R>>>>/Contents 4 0 R>>endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj 6 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>endobj
4 0 obj<</Length ${content.length}>>stream\n${content}endstream endobj trailer<</Root 1 0 R>>`);
const line = (font, size, y, text) => `BT /${font} ${size} Tf 20 ${y} Td (${text}) Tj ET\n`;

const small = page(line('B', 20, 370, 'A title') + line('F', 10, 340, 'A paragraph of text that is long enough to follow a title, as it should.') + '1 g ' + line('F', 10, 200, 'white on white'));
const plain = d.read(small), guessed = d.read(small, { guessHeadings: true });
assert.equal(plain.kind, 'pdf'); assert.deepEqual(plain.pages, [{ name: '', width: 400, height: 400 }]);
assert.deepEqual(plain.blocks.map(b => b.type), ['paragraph', 'paragraph']);
assert(plain.markdown.startsWith('**A title**\n\n'));
assert.deepEqual(guessed.blocks.map(b => b.type), ['heading', 'paragraph']); assert.equal(guessed.blocks[0].level, 1);
assert.equal(guessed.markdown.slice(guessed.blocks[0].start, guessed.blocks[0].end), 'A title');
const [at] = plain.locate(plain.markdown.indexOf('paragraph')); assert.equal(at.page, 1); assert(at.box[1] < 60 && at.box[3] > 59);
assert.deepEqual(plain.hidden.map(h => [h.reason, h.text]), [['faint', 'white on white']]);
assert(d.text(small).text.includes('white on white'));

// Offsets count as JavaScript counts. The second line has letters of two and three bytes in front of it.
const accents = page(line('F', 10, 340, '\\351\\200 first') + line('B', 20, 200, 'second')).toString('latin1').replaceAll('BaseFont/', 'Encoding/WinAnsiEncoding/BaseFont/');
const other = d.read(Buffer.from(accents, 'latin1')), last = other.spans.at(-1);
assert.match(other.markdown, /^é€ first/); assert.equal(other.markdown.slice(last.start, last.end), '**second**');

const big = page('BT /F 9 Tf ' + '(a) Tj '.repeat(3e6) + 'ET\n');
assert.equal(d.text(big).text.length, 3000001);
assert.throws(() => d.text(big, { maxBytes: 2e6 }), e => e instanceof DocreadError && e.code === 'too-long');
for (const bad of [Buffer.from('hi'), new ArrayBuffer(0)]) assert.throws(() => d.read(bad), e => e.code === 'unknown-format');
assert.throws(() => d.read(Buffer.from('d0cf11e0a1b11ae1' + '00'.repeat(600), 'hex')), e => ['legacy-office', 'unknown-format', 'damaged'].includes(e.code));
const locked = '/corpus/pypdf-samples/005-libreoffice-writer-password/libreoffice-writer-password.pdf';
if (fs.existsSync(locked)) assert.throws(() => d.read(fs.readFileSync(locked)), e => e.code === 'needs-password');

// Blocks and spans are made on demand, once, and are there for anything that lists the fields.
const lists = d.read(small); assert.equal(lists.blocks, lists.blocks); assert.equal(lists.spans, lists.spans);
assert.deepEqual(JSON.parse(JSON.stringify(lists)).spans, lists.spans); assert.ok(lists.spans.length > 0);
assert.deepEqual(d.read(small).locate(0), [lists.spans[0].at]);

// `load({ file })` gets the part for that file, and only that.
const zip = Buffer.from('UEsDBAoAAAAAAA', 'base64'), part = await load({ file: small });
assert.equal(part.read(small).markdown, plain.markdown); assert.equal(part.text(small).text, d.text(small).text);
assert.throws(() => part.read(zip), e => e.code === 'other-part');
assert.throws(() => d.read(zip), e => e.code === 'damaged');
const office = await load({ file: zip }); assert.throws(() => office.read(zip), e => e.code === 'damaged');
// A build of the library is never taken from a file to read.
const build = fs.readFileSync(new URL('../js/docread.wasm', import.meta.url));
const notOne = await load({ file: build }); assert.throws(() => notOne.read(build), e => e.code === 'unknown-format');
assert.equal((await load(build)).read(small).markdown, plain.markdown);
// Nothing but the fixed names is fetched, whatever the file says.
const { readFile } = fs.promises, asked = []; fs.promises.readFile = (...a) => { asked.push(String(a[0]).split('/').pop()); return readFile(...a); }; syncBuiltinESMExports();
const again = await import('../js/index.mjs?again'); await again.load({ file: page('(docread-evil.wasm) Tj https://evil.example/x.wasm') }); await again.load({ file: small });
assert.deepEqual(asked, ['docread-pdf.wasm']); fs.promises.readFile = readFile; syncBuiltinESMExports();
// Each family has its own part, known by the first bytes, and mail gives its files.
const mail = Buffer.from('From: a@example.org\nSubject: s\nContent-Type: multipart/mixed; boundary=b\n\n--b\n\nhi\n--b\nContent-Type: text/csv; name=t.csv\nContent-Transfer-Encoding: base64\n\nYSxiCjEsMgozLDQKNSw2Cg==\n--b--');
for (const [kind, data] of [['mail', mail], ['html', Buffer.from('<!doctype html><p>hi')], ['html', Buffer.from('\ufeff<html><p>hi', 'utf16le')], ['rtf', Buffer.from('{\\rtf1 hi}')], ['csv', Buffer.from('a,b\n1,2\n3,4\n5,6\n')], ['fodt', Buffer.from('<?xml version="1.0"?><office:document xmlns:office="o" xmlns:text="t"><office:body><office:text><text:p>hi</text:p></office:text></office:body></office:document>')]]) {
  const one = await load({ file: data }), a = one.read(data), b = d.read(data);
  assert.equal(a.kind, kind === 'fodt' ? 'odt' : kind); assert.equal(a.markdown, b.markdown); assert.equal(one.text(data).text, d.text(data).text);
}
const letter = d.read(mail); assert.deepEqual(letter.attachments, [{ name: 't.csv', type: 'text/csv', size: 16 }]);
const inner = d.attachment(mail, 0); assert.equal(Buffer.from(inner).toString(), 'a,b\n1,2\n3,4\n5,6\n'); assert.equal(d.read(inner).kind, 'csv');
assert.throws(() => d.attachment(mail, 1), e => e.code === 'no-attachment'); assert.throws(() => part.attachment(small, 0), e => e.code === 'no-attachment');
assert.equal(d.read(Buffer.from('just words'), { csv: true }).kind, 'csv');
assert.throws(() => d.read(small, { maxBytes: NaN }), TypeError); assert.throws(() => d.attachment(mail, 0.5), TypeError); assert.throws(() => d.read('text'), TypeError);
assert.equal(d.read(new DataView(small.buffer, small.byteOffset, small.length)).markdown, plain.markdown); assert.equal(d.read(small, null).kind, 'pdf');

// `load()` and `load({ file })` read every file in the same way, also one that is several formats at once.
const names = ['[Content_Types].xml', 'META-INF/container.xml', 'META-INF/manifest.xml', 'mimetype', 'a.pdf', 'word/document.xml'], entry = name => { const h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(name.length, 26); return Buffer.concat([h, Buffer.from(name)]); };
const listed = name => { const h = Buffer.alloc(46); h.writeUInt32LE(0x02014b50, 0); h.writeUInt16LE(name.length, 28); return Buffer.concat([h, Buffer.from(name)]); };
const wide = text => Buffer.from(text, 'utf16le'), cell = text => Buffer.concat([wide(text), Buffer.alloc(128)]).subarray(0, 128);
const bits = ['PK', '\xd0\xcf\x11\xe0\xa1\xb1\x1a\xe1', '\xef\xbb\xbf', '\xff\xfe', '\0', ' ', '\n', '\r\n', '{\\rtf1 a}', '%PDF-1.4\n', '%x', '1 0 obj', '<p>hi</p>', '<?xml version="1.0"?>', '<office:document xmlns:office="o">', '<!--', '-->', 'from ', 'From: a@b.test', 'name:,x', 'Content-Type: multipart/mixed', 'X-A: b', 'a,b', '1,2', '\t', '\x09\x08\x10\x00', '\xdb\xa5'].map(x => Buffer.from(x, 'latin1'))
  .concat(names.map(entry), names.map(listed), ['WordDocument', 'encryptedpackage', '__properties_version1.0', 'Workbook'].map(cell), [small, mail]);
let seed = 7; const pick = list => { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return list[(seed >>> 8) % list.length]; };
const outcome = (reader, bytes) => { try { return JSON.stringify(reader.read(bytes)); } catch (e) { return e.code; } };
for (let i = 0; i < 4000; i++) {
  let file = Buffer.concat(Array.from({ length: 1 + i % 7 }, () => pick(bits)));
  if (file[0] === 0xd0) file = Buffer.concat([file.subarray(0, 8), Buffer.alloc(504), file.subarray(8)]);
  if (file[0] === 0x50 && i % 2) { const end = Buffer.alloc(22), list = Buffer.concat([pick(names), pick(names)].map(listed)); end.writeUInt32LE(0x06054b50, 0); end.writeUInt32LE(file.length, 16); file = Buffer.concat([file, list, end]); }
  assert.equal(outcome(await load({ file }), file), outcome(d, file), JSON.stringify(file.toString('latin1').slice(0, 300)));
}
// Nothing is left of a file: after any other file, good or bad, a result is the same as the first time.
const secret = Buffer.from('<p>' + 'SECRET '.repeat(50000)), first = JSON.stringify(d.read(small));
for (const other of [secret, mail, big.subarray(0, 3e5), zip, Buffer.from('{\\rtf1' + '{'.repeat(1e5)), Buffer.from('hi')]) { try { d.read(other); } catch {} assert.equal(JSON.stringify(d.read(small)), first); }
// Memory has a maximum, and a file that runs into it is refused.
for (const name of ['docread', 'docread-cjk', 'docread-pdf', 'docread-office', 'docread-old', 'docread-open', 'docread-web']) {
  const { memory } = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync(new URL(`../js/${name}.wasm`, import.meta.url)))).exports;
  assert.throws(() => memory.grow(16384), RangeError);
}
console.log('wrapper checks pass');
