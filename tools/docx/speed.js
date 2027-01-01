// Time of the WebAssembly build and mammoth in one Node process. usage: node speed.js WASM DIR
const fs = require('fs'), mammoth = require('mammoth'), ours = require('./load.js')(process.argv[2])
const files = fs.readdirSync(process.argv[3]).filter(f => /\.docx$/.test(f)).map(f => fs.readFileSync(process.argv[3] + '/' + f)), med = a => a.sort((x, y) => x - y)[a.length >> 1]
;(async () => {
  const a = files.map(() => []), b = files.map(() => [])
  for (let r = 0; r < 5; r++) for (let i = 0; i < files.length; i++) {
    let s = performance.now(); await mammoth.extractRawText({ buffer: files[i] }); b[i].push(performance.now() - s)
    s = performance.now(); ours(files[i]); a[i].push(performance.now() - s)
  }
  const A = a.map(med), B = b.map(med), sum = x => x.reduce((p, q) => p + q, 0)
  console.log(`${files.length} files: docread ${sum(A).toFixed(1)} ms, mammoth ${sum(B).toFixed(0)} ms, ${(sum(B) / sum(A)).toFixed(0)}x; per file median ${med(B.map((x, i) => x / A[i])).toFixed(0)}x, lowest ${Math.min(...B.map((x, i) => x / A[i])).toFixed(1)}x`)
})()
