// Documents as Markdown with positions. Works in Node, browsers and workers.
const REASONS = {
  '-1': ['unknown-format', 'Not a document this library reads'],
  '-2': ['needs-password', 'The file opens only with a password'],
  '-3': ['legacy-office', 'This very old Office format is not supported'],
  '-4': ['damaged', 'The file is too damaged to read, or over a limit'],
  '-5': ['protected', 'The book has copy protection (DRM) and opens only in the programs of its shop'],
  '-6': ['no-attachment', 'There is no attached file or page with this number, or it has no bytes'],
};

// Every file that `load` may fetch by itself. Nothing in a document can add to them.
const PARTS = {
  all: () => new URL('./docread.wasm', import.meta.url),
  cjk: () => new URL('./docread-cjk.wasm', import.meta.url),
  pdf: () => new URL('./docread-pdf.wasm', import.meta.url),
  office: () => new URL('./docread-office.wasm', import.meta.url),
  old: () => new URL('./docread-old.wasm', import.meta.url),
  open: () => new URL('./docread-open.wasm', import.meta.url),
  web: () => new URL('./docread-web.wasm', import.meta.url),
};

const latin = (bytes) => new TextDecoder('latin1').decode(bytes);
const starts = (bytes, ...signs) => signs.every((byte, i) => bytes[i] === byte);

// Parts that only one family has, and which counts if there are several.
const SIGNS = new Map([['meta-inf/container.xml', ['web', 3]], ['[content_types].xml', ['office', 2]], ['meta-inf/manifest.xml', ['open', 1]], ['mimetype', ['open', 1]]]);

// By the names in the list at the end, or if that says nothing, those in front of the entries.
function partOfZip(bytes) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.length);
  const is = (at, sign) => at + 4 <= bytes.length && view.getUint32(at, true) === sign;
  let best = ['office', 0];
  const see = (from, size) => {
    const found = size <= 64 && from + size <= bytes.length && SIGNS.get(latin(bytes.subarray(from, from + size)).toLowerCase());
    if (found && found[1] > best[1]) best = found;
  };
  let end = Math.max(0, bytes.length - 22);
  for (const stop = Math.max(0, end - 65536); end > stop && !is(end, 0x06054b50); ) end--;
  if (is(end, 0x06054b50) && end + 20 <= bytes.length) {
    for (let at = view.getUint32(end + 16, true); at + 46 <= bytes.length && is(at, 0x02014b50); ) {
      const size = view.getUint16(at + 28, true);
      see(at + 46, size);
      at += 46 + size + view.getUint16(at + 30, true) + view.getUint16(at + 32, true);
    }
  }
  for (let at = 0; best[1] === 0; at++) {
    at = bytes.indexOf(0x50, at);
    if (at < 0 || at + 30 > bytes.length) break;
    if (is(at, 0x04034b50)) see(at + 30, view.getUint16(at + 26, true));
  }
  return best[0];
}

// The entries of an OLE file start at multiples of 128, with their name in UTF-16. The first that only one family has decides.
const ENTRIES = [['EncryptedPackage', 'office'], ['__properties_version1.0', 'web'], ...['WordDocument', 'Workbook', 'Book', 'PowerPoint Document', 'PP97_DUALSTORAGE', 'PP40'].map((name) => [name, 'old'])];

function partOfOle(bytes) {
  for (let at = 512; at + 128 <= bytes.length; at += 128) {
    for (const [name, part] of ENTRIES) {
      let k = 0;
      // Names compare without regard to case.
      while (k < name.length && (bytes[at + 2 * k] | 32) === (name.charCodeAt(k) | 32) && bytes[at + 2 * k + 1] === 0) k++;
      if (k === name.length && bytes[at + 2 * k] === 0) return part;
    }
  }
  return 'old';
}

const FIELDS = new Set('from to cc subject received return-path delivered-to reply-to message-id mime-version x-mailer in-reply-to envelope-to sender content-transfer-encoding'.split(' '));

// Whether one of the first lines is a field that only mail has.
function isMail(head) {
  let at = /^(\xef\xbb\xbf)?[ \t\n\f\r]*/.exec(head)[0].length;
  const next = () => {
    const end = head.indexOf('\n', at);
    at = end < 0 ? head.length : end + 1;
  };
  if (head.slice(at, at + 5).toLowerCase() === 'from ') next();
  for (let n = 0; n < 60; n++, next()) {
    if (at >= head.length || /^\r?(\n|$)/.test(head.slice(at, at + 2))) return false;
    let end = at;
    while (end < head.length && head[end] > ' ' && head[end] < '\x7f' && head[end] !== ':') end++;
    let colon = end;
    while (head[colon] === ' ' || head[colon] === '\t') colon++;
    if (end > at && head[colon] === ':') {
      const name = head.slice(at, Math.min(end, at + 40)).toLowerCase();
      if (FIELDS.has(name) || (name === 'content-type' && head.slice(at, at + 40).includes('multipart/'))) return true;
    } else if (n === 0 || (head[at] !== ' ' && head[at] !== '\t')) return false;
  }
  return false;
}

// Which part of the library reads a file. `docread/family.blood` decides in the same way: change both together.
function partOf(bytes) {
  if (starts(bytes, 0x50, 0x4b)) return partOfZip(bytes);
  if (starts(bytes, 0xd0, 0xcf, 0x11, 0xe0)) return partOfOle(bytes);
  if (bytes[0] === 9 && bytes[1] < 9 && bytes[3] === 0) return 'old';
  if ((bytes[0] === 0xdb || bytes[0] === 0x9b || bytes[0] === 0xdc) && bytes[1] === 0xa5) return 'old';
  const raw = latin(bytes.subarray(0, 65536));
  const wide = starts(bytes, 0xff, 0xfe) || starts(bytes, 0xfe, 0xff);
  const head = (wide ? raw.slice(2).replaceAll('\0', '') : raw.replace(/^\xef\xbb\xbf/, '')).replace(/^[\0- ]+/, '');
  if (head.startsWith('{\\rtf')) return 'open';
  // A mail may hold a PDF.
  if (isMail(raw)) return 'web';
  if (raw.slice(0, 1024).includes('%PDF-') || (raw[0] === '%' && raw.slice(0, 64).includes(' 0 obj'))) return 'pdf';
  if (head[0] === '<') return head.includes('<office:document') ? 'open' : 'web';
  return 'office';
}

const TYPES = ['paragraph', 'heading', 'item', 'table', 'code', 'note'];
// Room for the result at first. All of it is wiped again, which for small files would take longer than reading them.
const firstTry = (size) => Math.min(Math.max(size * 16, 256 * 1024), 2 * 1024 * 1024);

export class DocreadError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'DocreadError';
    this.code = code;
  }
}

function bytesOf(source) {
  if (source instanceof Uint8Array) return source;
  if (ArrayBuffer.isView(source)) return new Uint8Array(source.buffer, source.byteOffset, source.byteLength);
  if (source instanceof ArrayBuffer || Object.prototype.toString.call(source) === '[object ArrayBuffer]') return new Uint8Array(source);
  throw new TypeError('The file has to be a Uint8Array or an ArrayBuffer');
}

// A whole number from 0, or an error: a limit that is not a number would be no limit.
function whole(value, name, most) {
  if (Number.isInteger(value) && value >= 0) return Math.min(value, most);
  throw new TypeError(`${name} has to be a whole number from 0`);
}

// An instance is used again only after all of its memory is as it was before its first file, so nothing is left over from one
// file to the next. One that failed halfway or grew large is never used again. Starting anew for every file would be
// as safe, but Node then collects the garbage of the whole program every few files.
const KEEP = 16 * 1024 * 1024;
const idle = new WeakMap();
const images = new WeakMap();

function take(module) {
  const ready = idle.get(module);
  idle.delete(module);
  if (ready) return ready;
  const fresh = new WebAssembly.Instance(module, {}).exports;
  if (!images.has(module)) images.set(module, new Uint8Array(fresh.memory.buffer).slice());
  return fresh;
}

function giveBack(module, used) {
  if (used.memory.buffer.byteLength > KEEP) return;
  const all = new Uint8Array(used.memory.buffer);
  const image = images.get(module);
  all.fill(0, image.length);
  all.set(image);
  idle.set(module, used);
}

// Calls `name` with room for `size` bytes, and gives `use` the result: the memory, where it starts and its length. Returns the
// length, which is below 0 if there is none.
function run(module, name, bytes, size, more, use) {
  const instance = take(module);
  const { memory, blood_alloc, [name]: call } = instance;
  let length;
  let out;
  try {
    const put = (bytes) => {
      const at = blood_alloc(bytes.length, 1) >>> 0;
      new Uint8Array(memory.buffer, at, bytes.length).set(bytes);
      return [at, bytes.length];
    };
    const given = [bytes, ...more].flatMap((x) => (typeof x === 'number' ? x : put(x)));
    out = blood_alloc(size, 8) >>> 0;
    length = call(...given, out, size);
  } catch (cause) {
    // A RangeError is a full stack, or memory over the maximum.
    if (!(cause instanceof WebAssembly.RuntimeError || cause instanceof RangeError)) throw cause;
    return -4;
  }
  if (length >= 0) use(memory, out, length);
  giveBack(module, instance);
  return length;
}

function call(module, name, source, options, more, convert) {
  const maxBytes = whole(options?.maxBytes ?? 128 * 1024 * 1024, 'maxBytes', 2 ** 30);
  const bytes = bytesOf(source);
  let result;
  const use = (...where) => {
    result = convert(...where);
  };
  let length = run(module, name, bytes, Math.min(firstTry(bytes.length), maxBytes), more, use);
  const needed = -100 - length;
  if (needed > maxBytes) throw new DocreadError('too-long', `The result is longer than ${maxBytes} bytes`);
  if (needed > 0) length = run(module, name, bytes, needed, more, use);
  if (length < 0) throw new DocreadError(...(REASONS[length] ?? REASONS[-4]));
  return result;
}

// Reads the numbers from `next` on, and the texts from `used` on.
function reader(numbers, texts, boxes, next, used) {
  const number = () => numbers[next++];
  const string = () => texts.slice(used, (used += number()));
  const place = () => {
    const at = { page: number() };
    const row = number();
    const column = number();
    if (row) at.row = row;
    if (column) at.column = column;
    if (boxes) {
      const box = [number() / 10, number() / 10, number() / 10, number() / 10];
      if (box[2] || box[3]) at.box = box;
    }
    return at;
  };
  return { number, string, place };
}

// `docread/packed.blood` describes the numbers and texts.
function unpack(memory, out, length) {
  const size = new Int32Array(memory.buffer, out, 1)[0] * 4;
  const numbers = new Int32Array(memory.buffer.slice(out, out + size));
  const texts = new TextDecoder().decode(new Uint8Array(memory.buffer, out + size, length - size));
  const [, pages, scannedPages, unknownCharacters, flags, ...counts] = numbers.subarray(0, 11);
  const [kind, text] = [numbers[11], numbers[12]];
  const notes = { scannedPages, unknownCharacters, truncated: (flags & 1) > 0, leftOut: (flags & 2) > 0 };
  const read = (next, used) => reader(numbers, texts, flags & 4, next, used);
  return { kind: texts.slice(0, kind), pages, notes, text: texts.slice(kind, kind + text), counts, numbers, read, boxes: (flags & 4) > 0 };
}

function shape({ kind, notes, text, counts, numbers, read, boxes }) {
  const list = (count, item) => Array.from({ length: count }, item);
  const [blocks, spots, parts, hidden, running, attachments] = counts;
  // A million positions as objects would slow everything down, so they stay numbers until someone asks.
  const place = boxes ? 7 : 3;
  const first = 13 + blocks * (5 + place);
  const width = 2 + place;
  const { number, string, place: at } = read(first + spots * width, kind.length + text.length);
  let madeBlocks;
  let madeSpans;
  return {
    kind,
    ...notes,
    markdown: text,
    pages: list(parts, () => ({ name: string(), width: number() / 10, height: number() / 10 })),
    get blocks() {
      if (madeBlocks) return madeBlocks;
      const { number, place } = read(13, 0);
      madeBlocks = list(blocks, () => {
        const type = TYPES[number()];
        const level = number();
        const order = number();
        const block = { type, start: number(), end: number(), at: place() };
        if (type === 'heading' || type === 'item') block.level = level;
        if (order) block.number = order;
        return block;
      });
      return madeBlocks;
    },
    get spans() {
      if (madeSpans) return madeSpans;
      const { number, place } = read(first, 0);
      madeSpans = list(spots, () => ({ start: number(), end: number(), at: place() }));
      return madeSpans;
    },
    hidden: list(hidden, () => ({ reason: string(), text: string(), at: at() })),
    running: list(running, () => ({ text: string(), at: at() })),
    attachments: list(attachments, () => ({ name: string(), type: string(), size: number() })),
    locate(start, end = start + 1) {
      // Spans are in order, so the first one that ends after `start` can be searched for.
      let low = 0;
      let high = spots;
      while (low < high) {
        const middle = (low + high) >> 1;
        if (numbers[first + middle * width + 1] <= start) low = middle + 1;
        else high = middle;
      }
      const found = [];
      for (let i = first + low * width; low < spots && numbers[i] < end; low++, i += width) found.push(read(i + 2, 0).place());
      return found;
    },
  };
}

const copy = (memory, out, length) => new Uint8Array(memory.buffer, out, length).slice();

// `found` in `docread/packed.blood` takes this apart.
function packFound(lines) {
  const texts = lines.map(({ text }) => new TextEncoder().encode(text));
  const all = new Uint8Array(texts.reduce((sum, text) => sum + 28 + text.length, 0));
  const view = new DataView(all.buffer);
  let at = 0;
  lines.forEach(({ page, box, turn, faint, partial }, i) => {
    view.setUint32(at, whole(page, 'The page of a found line', 2 ** 32 - 1), true);
    box.forEach((value, k) => view.setFloat32(at + 4 + 4 * k, value, true));
    view.setUint32(at + 20, whole(turn ?? 0, 'The turn of a found line', 3) + (faint ? 4 : 0) + (partial ? 8 : 0), true);
    view.setUint32(at + 24, texts[i].length, true);
    all.set(texts[i], at + 28);
    at += 28 + texts[i].length;
  });
  return all;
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

// The parts compiled so far, so that `load` can be called for every file.
const compiled = new Map();

function part(name) {
  if (!compiled.has(name)) {
    const module = compile(PARTS[name]());
    compiled.set(name, module);
    module.catch(() => compiled.delete(name));
  }
  return compiled.get(name);
}

const flags = (options) => (options?.guessHeadings ? 1 : 0) + (options?.csv ? 2 : 0);

export async function load(source) {
  let only;
  let module;
  if (source?.file) {
    only = partOf(bytesOf(source.file));
    module = await part(source.cjk ? 'cjk' : only);
    if (source.cjk) only = undefined;
  } else {
    module = await (source ? compile(source) : part('all'));
  }
  const check = (bytes) => {
    if (only && partOf(bytesOf(bytes)) !== only) throw new DocreadError('other-part', 'Call load({ file }) for this file: it needs another part of the library');
    return bytes;
  };
  const has = (name) => WebAssembly.Module.exports(module).some((x) => x.name === name);
  const answer = (name, bytes, options, flag) => {
    if (!options?.found?.length || !has('docread_read_found')) return call(module, name, check(bytes), options, [flags(options)], unpack);
    return call(module, 'docread_read_found', check(bytes), options, [packFound(options.found), flags(options) + flag], unpack);
  };
  return {
    read: (bytes, options) => shape(answer('docread_read', bytes, options, 0)),
    scanned: (bytes, options) => (has('docread_scanned') && partOf(bytesOf(bytes)) === 'pdf' ? call(module, 'docread_scanned', check(bytes), options, [], (...at) => [...new Uint32Array(copy(...at).buffer)]) : []),
    scan: (bytes, page, options) => {
      if (!has('docread_scan')) throw new DocreadError(...REASONS[-6]);
      return call(module, 'docread_scan', check(bytes), options, [whole(page, 'The number of a page', 2 ** 32 - 1)], copy);
    },
    text: (bytes, options) => {
      const { kind, pages, notes, text } = answer('docread_text', bytes, options, 4);
      return { kind, pages, ...notes, text };
    },
    attachment: (bytes, index, options) => {
      if (!has('docread_attachment')) throw new DocreadError(...REASONS[-6]);
      return call(module, 'docread_attachment', check(bytes), options, [whole(index, 'The number of a file', 2 ** 32 - 1)], copy);
    },
  };
}
