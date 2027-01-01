# docread

Plain text from PDF and Word files, for search and AI agents. Written in [Blood](https://blood-lang.org), runs as
WebAssembly in Node, browsers and workers.

**Beta, not for production.** Blood is pre-alpha and makes no compatibility promise. Built and tested with 0.0.29.

- **Fast.** About 5 to 14 times faster than the usual JavaScript and WebAssembly readers (table below).
- **Small.** 234 KB compressed for both formats, or 185 KB built for size. PDFium's WebAssembly build is 2.4 MB, for PDF alone.
- **Contained.** It has no access to files, the network or the clock, and the compiler checks that.
- **Says what it could not read.** Scanned pages and unidentifiable characters are counted, not guessed.

## Use

```js
import { readFile } from 'node:fs/promises';
import { load } from './js/index.mjs';

const docread = await load(await readFile('js/docread.wasm'));
const doc = docread.read(await readFile('report.pdf'));
// { kind: 'pdf', pages: 12, scannedPages: 0, unknownCharacters: 0, truncated: false, leftOut: false, text: '...' }
```

Errors have a `code`: `unknown-format`, `needs-password`, `legacy-doc`, `damaged` or `too-long`.

`docread.wasm` reads most files. `docread-cjk.wasm` adds tables for Chinese, Japanese and Korean PDFs whose fonts do
not say what their characters are (423 KB compressed, or 375 KB built for size).

From Blood:

```sh
blood pkg add github:brief-hq/docread@v0.1.0-beta.1 --path docread
```

Then `docread.text(data, docread.Limits {})`, or `docread.pdf.text` and `docread.docx.text` on their own.

## Build and test

```sh
blood test
blood build docread_wasm.root -o js/docread.wasm --cdylib --target wasm32-unknown-unknown --opt 3
blood build docread_wasm_cjk.root -o js/docread-cjk.wasm --cdylib --target wasm32-unknown-unknown --opt 3
```

These give the same bytes as the files in `js/`. For the smaller build, use `--opt z --lto full`.

## How it compares

Measured on 1 January 2027 in Node 22, on real files from the web. Total time, median of three runs.

| Files | docread | Smallest build | Others |
|---|---|---|---|
| 41 PDFs | 194 ms | 249 ms | pdf-parse (PDF.js) 2,014 ms, PDFium WebAssembly 932 ms |
| 95 Word files | 213 ms | 263 ms | mammoth 2,906 ms |

Accuracy on PDFs, higher is better:

| Check | docread | PDF.js | PDFium |
|---|---|---|---|
| olmOCR: text present, of 262 | 219 | 219 | 219 |
| olmOCR: reading order, of 841 | 595 | 596 | 593 |
| olmOCR: table cells, of 941 | 854 | 855 | 854 |
| 14 papers with reference text: words | 97.3% | 97.3% | 96.2% |
| 38 Chinese, Japanese and Korean files: agreement with PDFium | 97.4% | 85.3% | |

The olmOCR totals leave out 302 checks on scanned pages, which no reader of this kind can pass. Of 339 real web PDFs
where PDF.js and PDFium agree with each other, docread gives the same text for 336.

On the 95 Word files, 17 of the 294,397 words mammoth finds are missing here, mostly words that mammoth ran together.

Robustness: more than 475,000 randomly damaged PDFs, 35,000 of them damaged inside their compressed fonts and maps, and
more than 130,000 damaged Word files, with no crash. 2,906 veraPDF test files, no crash. Of the files built to waste time
or memory, the slowest PDF took 0.9 seconds and the slowest Word file 1.3.

## What it does not do

- No OCR: a scanned page is counted in `scannedPages` and gives no text.
- No headings, tables or other structure. Text comes out as lines.
- PDF: older byte encodings for Chinese, Japanese and Korean (such as `90ms-RKSJ-H`), 9 of 2,522 test files, come out as
  unknown characters. So do fonts that carry no character information, where other readers print wrong letters.
- PDF: password-protected files are refused. Files that only restrict printing or copying open normally.
- Word: list numbers, chart and SmartArt text, headers, footers and comments are left out. So is hidden text, which
  sets `leftOut`, except that text hidden through a style is still shown.
- Word: a space at the edge of a text run is dropped unless the file marks it as kept, which is what Word does.

## Test files

None are included: the web files may hold personal data. Scripts in `tools/` fetch the first, second and fourth sets and
score them all; their paths are those of the machine they were written on.

| Source | Used for | Licence of the set |
|---|---|---|
| [SafeDocs CC-MAIN-2021-31](https://digitalcorpora.org/corpora/file-corpora/cc-main-2021-31-pdf-untruncated/) | 400 real web PDFs | see the site |
| [olmOCR-bench](https://huggingface.co/datasets/allenai/olmOCR-bench) | 747 pages with human-checked tests | ODC-BY 1.0 |
| [py-pdf benchmarks](https://github.com/py-pdf/benchmarks) | papers with reference text | BSD-3-Clause |
| [docx-corpus](https://github.com/superdoc/docx-corpus) | 95 real Word files in 50 languages | see the site |
| PDF.js, Apache Tika, Docling, LiteParse, veraPDF, Apache POI, Pandoc, PyDocX, mammoth | their own test files | each project's |

## Credits

The PDF reader started from [bpdf](https://github.com/sn41lz/bpdf) by Sergi Espí Zamora (MIT). docread adds decryption,
right-to-left text, vertical text, font recovery, cropping and work limits. See `NOTICE` for the full list.

## Licence

MIT, see `LICENSE`.
