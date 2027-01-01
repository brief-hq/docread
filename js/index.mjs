// Documents as Markdown with positions. Works in Node, browsers and workers.
const REASONS = {
  '-1': ['unknown-format', 'Not a document this library reads'],
  '-2': ['needs-password', 'The file opens only with a password'],
  '-3': ['legacy-office', 'Files from Office 97-2003 (.doc, .ppt, .xls) are not supported'],
  '-4': ['damaged', 'The file is too damaged to read, or over a limit'],
};

const FIRST_TRY = 1024 * 1024;

export class DocreadError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'DocreadError';
    this.code = code;
  }
}

// A fresh instance per file: nothing is left over from the last one, and its memory is released.
function run(module, name, bytes, size, more) {
  const { memory, blood_alloc, [name]: call } = new WebAssembly.Instance(module, {}).exports;
  try {
    const data = blood_alloc(bytes.length, 1) >>> 0;
    new Uint8Array(memory.buffer, data, bytes.length).set(bytes);
    const out = blood_alloc(size, 1) >>> 0;
    return { memory, out, length: call(data, bytes.length, ...more, out, size) };
  } catch (cause) {
    if (!(cause instanceof WebAssembly.RuntimeError)) throw cause;
    return { memory, out: 0, length: -4 };
  }
}

function call(module, name, source, { maxBytes = 128 * 1024 * 1024 } = {}, ...more) {
  const bytes = source instanceof Uint8Array ? source : new Uint8Array(source);
  let result = run(module, name, bytes, Math.min(FIRST_TRY, maxBytes), more);
  const needed = -100 - result.length;
  if (needed > maxBytes) throw new DocreadError('too-long', `The result is longer than ${maxBytes} bytes`);
  if (needed > 0) result = run(module, name, bytes, needed, more);
  const { memory, out, length } = result;
  if (length < 0) throw new DocreadError(...REASONS[length]);
  return JSON.parse(new TextDecoder().decode(new Uint8Array(memory.buffer, out, length)));
}

function place([page, row, column, ...box]) {
  const at = { page };
  if (row) at.row = row;
  if (column) at.column = column;
  if (box.length) at.box = box;
  return at;
}

function shape({ text, blocks, spots, parts, hidden, running, pages, ...notes }) {
  const spans = spots.map(([start, end, at]) => ({ start, end, at: place(at) }));
  return {
    ...notes,
    markdown: text,
    pages: parts.map(([name, width, height]) => ({ name, width, height })),
    blocks: blocks.map(([type, level, number, start, end, at]) => {
      const block = { type, start, end, at: place(at) };
      if (type === 'heading' || type === 'item') block.level = level;
      if (number) block.number = number;
      return block;
    }),
    spans,
    hidden: hidden.map(([reason, text, at]) => ({ reason, text, at: place(at) })),
    running: running.map(([text, at]) => ({ text, at: place(at) })),
    locate(start, end = start + 1) {
      // Spans are in order, so the first one that ends after `start` can be searched for.
      let low = 0;
      let high = spans.length;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (spans[middle].end <= start) low = middle + 1;
        else high = middle;
      }
      const found = [];
      for (let i = low; i < spans.length && spans[i].start < end; i++) found.push(spans[i].at);
      return found;
    },
  };
}

async function compile(source) {
  if (source instanceof WebAssembly.Module) return source;
  if (!(source instanceof URL)) return WebAssembly.compile(source);
  if (source.protocol === 'file:') {
    const { readFile } = await import('node:fs/promises');
    return WebAssembly.compile(await readFile(source));
  }
  const response = await fetch(source);
  if (!response.ok) throw new Error(`${source} answered ${response.status}`);
  return WebAssembly.compile(await response.arrayBuffer());
}

export async function load(source = new URL('./docread.wasm', import.meta.url)) {
  const module = await compile(source);
  return {
    read: (bytes, options) => shape(call(module, 'docread_read', bytes, options, options?.guessHeadings ? 1 : 0)),
    text: (bytes, options) => call(module, 'docread_text', bytes, options),
  };
}
