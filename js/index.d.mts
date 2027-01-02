/** Where something is in the file. What the format does not have is left out. */
export interface Place {
  /** The page, slide or sheet, counted from 1. */
  page: number;
  /** The table or sheet cell, counted from 1. */
  row?: number;
  column?: number;
  /** Left, top, right and bottom in points, from the top left corner of the page as it is shown. */
  box?: [number, number, number, number];
}

export type BlockType = 'paragraph' | 'heading' | 'item' | 'table' | 'code' | 'note';

/** `markdown.slice(start, end)` is the block's own text, without the Markdown mark in front of it. */
export interface Block {
  type: BlockType;
  start: number;
  end: number;
  at: Place;
  /** 1 to 6 for a heading. For a list item, 0 is the outermost list. */
  level?: number;
  /** The number of an item in a numbered list. */
  number?: number;
}

/** The finest known position of a piece of `markdown`: a line of a PDF, or a cell of a table. */
export interface Span {
  start: number;
  end: number;
  at: Place;
}

/**
 * Why a person would not see the text: the colour of its background, too small, outside the page, drawn with no ink,
 * painted over, marked as hidden, or made of characters that have no shape.
 */
export type HiddenReason = 'faint' | 'tiny' | 'off-page' | 'invisible' | 'covered' | 'marked' | 'deleted' | 'shapeless';

export interface Notes {
  kind: 'pdf' | 'docx' | 'pptx' | 'xlsx' | 'xlsb' | 'xls' | 'csv' | 'doc' | 'ppt' | 'rtf' | 'odt' | 'ods' | 'odp' | 'odg' | 'epub' | 'html' | 'mail';
  /** PDF pages that are only an image: most likely scans, which need OCR. */
  scannedPages: number;
  /** Characters the file does not identify. They are U+FFFD in the text, or missing. */
  unknownCharacters: number;
  /** Reading stopped at a limit, so the end is missing. */
  truncated: boolean;
  /** Something readable was left out: a damaged part, an embedded file or part of a scanned page, and for `text` of Word files also charts. */
  leftOut: boolean;
}

export interface Document extends Notes {
  markdown: string;
  /** Pages, slides or sheets, with their size in points if they have one. */
  pages: { name: string; width: number; height: number }[];
  blocks: Block[];
  spans: Span[];
  /** Text that is in the file but not in view. It is never part of `markdown`. */
  hidden: { reason: HiddenReason; text: string; at: Place }[];
  /** Page headers, page footers and page numbers. They are not part of `markdown` either. */
  running: { text: string; at: Place }[];
  /**
   * The files in a mail, and those inside a Word, PowerPoint or Excel file. Names, types and sizes are what the file says.
   * A name is a label, not a path to write to.
   */
  attachments: { name: string; type: string; size: number }[];
  /** The places that `markdown.slice(start, end)` came from. */
  locate(start: number, end?: number): Place[];
}

export interface PlainText extends Notes {
  /** One line for each line on the page. A form feed separates pages. */
  text: string;
  pages: number;
}

/** A line that an OCR program read from the picture of a page. */
export interface Found {
  /** Counted from 1. */
  page: number;
  text: string;
  /** Left, top, right and bottom in points, from the top left corner of the page as it is shown. */
  box: [number, number, number, number];
  /** Quarter turns against the clock from text that runs to the right. */
  turn?: 0 | 1 | 2 | 3;
  /** Its letters are hardly darker or lighter than what is behind them. It is listed as hidden. */
  faint?: boolean;
  /** The page shows more than could be read, or something that may hide the line. It sets `leftOut`. */
  partial?: boolean;
}

export interface Options {
  /**
   * PDF only: what was read from the pages that are pictures, in reading order. It becomes part of the text, with tables and
   * positions like the rest, except where the file has text of its own.
   */
  found?: Found[];
  /** The longest result to accept, in bytes. 128 MB unless set. */
  maxBytes?: number;
  /**
   * The file is known to be a table in plain text, such as `.csv` or `.tsv`, so it is read as one even if it does not
   * look like it. Without this, every row must have the same number of cells.
   */
  csv?: boolean;
}

export interface ReadOptions extends Options {
  /**
   * PDF only. Headings come from the file's own tags and bookmarks. This adds the lines that look like headings; about
   * 1 in 8 of those is wrong.
   */
  guessHeadings?: boolean;
}

export interface Docread {
  read(bytes: Uint8Array | ArrayBuffer, options?: ReadOptions): Document;
  /**
   * The text alone. Faster than `read`. For PDF and Word files, text that a person would not see is part of it: only `read`
   * tells it apart.
   */
  text(bytes: Uint8Array | ArrayBuffer, options?: Options): PlainText;
  /** The pages of a PDF that are pictures with no text behind them, counted from 1. Empty for other files. */
  scanned(bytes: Uint8Array | ArrayBuffer, options?: Options): number[];
  /** The pictures of such a page and where they go, packed as the `scanread` library takes them. */
  scan(bytes: Uint8Array | ArrayBuffer, page: number, options?: Options): Uint8Array;
  /** The bytes of an attached file, by its place in `attachments`. `read` takes them like any other file. */
  attachment(bytes: Uint8Array | ArrayBuffer, index: number, options?: Options): Uint8Array;
}

export declare class DocreadError extends Error {
  constructor(code: DocreadError['code'], message: string);
  code: 'unknown-format' | 'needs-password' | 'protected' | 'legacy-office' | 'damaged' | 'no-attachment' | 'too-long' | 'other-part';
}

export interface For {
  /** The file to read. Its first bytes tell which part of the library it needs; its name and what it says do not count. */
  file: Uint8Array | ArrayBuffer;
  /** Use the tables for Chinese, Japanese and Korean: for PDFs whose fonts do not say what their characters are, and for old files that are not in Unicode. This gets the build that reads everything. */
  cjk?: boolean;
}

/**
 * Loads the part of the library that one file needs, from next to this file: `load({ file })`. Call it for every file:
 * each part is fetched once. The result reads other files of the same family, and throws `other-part` for the rest.
 *
 * Without `file` it loads everything at once: `docread.wasm`, or the build you pass, as its URL, its bytes or the
 * compiled module. `docread-cjk.wasm` has the same and the Chinese, Japanese and Korean tables. Never pass a file that
 * someone gave you in this way: use `{ file }`.
 */
export declare function load(source?: For | URL | BufferSource | WebAssembly.Module): Promise<Docread>;
