// js.mjs: checks the JavaScript wrapper.
import fs from 'fs'; import assert from 'assert'; import { load, DocreadError } from '../js/index.mjs';
const d = await load();
const page = content => Buffer.from(`%PDF-1.4
1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj 2 0 obj<</Type/Pages/Count 1/Kids[3 0 R]>>endobj 3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 400 400]/Resources<</Font<</F 5 0 R/B 6 0 R>>>>/Contents 4 0 R>>endobj 5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj 6 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica-Bold>>endobj
4 0 obj<</Length ${content.length}>>stream\n${content}endstream endobj trailer<</Root 1 0 R>>`);
const line = (font, size, y, text) => `BT /${font} ${size} Tf 20 ${y} Td (${text}) Tj ET\n`;

const small = page(line('B', 20, 370, 'A title') + line('F', 10, 340, 'A paragraph of text that is long enough to follow a title, as it should.') + '1 g ' + line('F', 10, 200, 'white on white'));
const plain = d.read(small), guessed = d.read(small, { guessHeadings: true });
assert.equal(plain.kind, 'pdf'); assert.deepEqual(plain.pages, [{ name: '', width: 400, height: 400 }]);
assert.deepEqual(plain.blocks.map(b => b.type), ['paragraph', 'paragraph']);
assert.deepEqual(guessed.blocks.map(b => b.type), ['heading', 'paragraph']); assert.equal(guessed.blocks[0].level, 1);
assert.equal(guessed.markdown.slice(guessed.blocks[0].start, guessed.blocks[0].end), 'A title');
const [at] = plain.locate(plain.markdown.indexOf('paragraph')); assert.equal(at.page, 1); assert(at.box[1] < 60 && at.box[3] > 59);
assert.deepEqual(plain.hidden.map(h => [h.reason, h.text]), [['faint', 'white on white']]);
assert(d.text(small).text.includes('white on white'));

const big = page('BT /F 9 Tf ' + '(a) Tj '.repeat(3e6) + 'ET\n');
assert.equal(d.text(big).text.length, 3000001);
assert.throws(() => d.text(big, { maxBytes: 2e6 }), e => e instanceof DocreadError && e.code === 'too-long');
for (const bad of [Buffer.from('hi'), new ArrayBuffer(0)]) assert.throws(() => d.read(bad), e => e.code === 'unknown-format');
assert.throws(() => d.read(Buffer.from('d0cf11e0a1b11ae1' + '00'.repeat(600), 'hex')), e => ['legacy-office', 'unknown-format', 'damaged'].includes(e.code));
const locked = '/corpus/pypdf-samples/005-libreoffice-writer-password/libreoffice-writer-password.pdf';
if (fs.existsSync(locked)) assert.throws(() => d.read(fs.readFileSync(locked)), e => e.code === 'needs-password');
console.log('wrapper checks pass');
