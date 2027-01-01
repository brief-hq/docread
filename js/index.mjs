// Plain text from PDF and Word files. Works in Node, browsers and workers.
const REASONS = {
  '-1': ['unknown-format', 'Neither a PDF nor a Word file'],
  '-2': ['needs-password', 'The file opens only with a password'],
  '-3': ['legacy-doc', 'Word 97-2003 .doc files are not supported'],
  '-4': ['damaged', 'The file is too damaged to read, or over a limit'],
};

const FIRST_TRY = 1024 * 1024;

// A fresh instance per file: nothing is left over from the last one, and its memory is released.
function run(module, bytes, size) {
  const { memory, blood_alloc, docread_text } = new WebAssembly.Instance(module, {}).exports;
  try {
    const data = blood_alloc(bytes.length, 1) >>> 0;
    new Uint8Array(memory.buffer, data, bytes.length).set(bytes);
    const out = blood_alloc(size, 1) >>> 0;
    return { memory, out, length: docread_text(data, bytes.length, out, size) };
  } catch (cause) {
    if (!(cause instanceof WebAssembly.RuntimeError)) throw cause;
    return { memory, out: 0, length: -4 };
  }
}

export class DocreadError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'DocreadError';
    this.code = code;
  }
}

/** `wasm` holds the bytes of docread.wasm or docread-cjk.wasm, or is a compiled WebAssembly.Module. */
export async function load(wasm) {
  const module = wasm instanceof WebAssembly.Module ? wasm : await WebAssembly.compile(wasm);
  return {
    /** Returns { kind, pages, scannedPages, unknownCharacters, truncated, leftOut, text }. */
    read(bytes, { maxTextBytes = 32 * 1024 * 1024 } = {}) {
      let result = run(module, bytes, Math.min(FIRST_TRY, maxTextBytes));
      const needed = -100 - result.length;
      if (needed > maxTextBytes) throw new DocreadError('too-long', `The text is longer than ${maxTextBytes} bytes`);
      if (needed > 0) result = run(module, bytes, needed);
      const { memory, out, length } = result;
      if (length < 0) throw new DocreadError(...REASONS[length]);
      const all = new TextDecoder().decode(new Uint8Array(memory.buffer, out, length));
      const line = all.indexOf('\n');
      return { ...JSON.parse(all.slice(0, line)), text: all.slice(line + 1) };
    },
  };
}
