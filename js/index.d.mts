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
export type HiddenReason = 'faint' | 'tiny' | 'off-page' | 'invisible' | 'covered' | 'marked' | 'shapeless';

export interface Notes {
  kind: 'pdf' | 'docx' | 'pptx' | 'xlsx';
  /** PDF pages that are only an image: most likely scans, which need OCR. */
  scannedPages: number;
  /** Characters the file does not identify. They are U+FFFD in the text, or missing. */
  unknownCharacters: number;
  /** Reading stopped at a limit, so the end is missing. */
  truncated: boolean;
  /** Something readable was left out: comments, page headers or an embedded document. */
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
  /** The places that `markdown.slice(start, end)` came from. */
  locate(start: number, end?: number): Place[];
}

export interface PlainText extends Notes {
  /** One line for each line on the page. A form feed separates pages. */
  text: string;
  pages: number;
}

export interface Options {
  /** The longest result to accept, in bytes of JSON. 128 MB unless set. */
  maxBytes?: number;
}

export interface ReadOptions extends Options {
  /**
   * PDF only. Headings come from the file's own tags and bookmarks. This adds the lines that look like headings; about
   * 1 in 6 of those is wrong.
   */
  guessHeadings?: boolean;
}

export interface Docread {
  read(bytes: Uint8Array | ArrayBuffer, options?: ReadOptions): Document;
  /** The text alone. Faster than `read`. */
  text(bytes: Uint8Array | ArrayBuffer, options?: Options): PlainText;
}

export declare class DocreadError extends Error {
  constructor(code: DocreadError['code'], message: string);
  code: 'unknown-format' | 'needs-password' | 'legacy-office' | 'damaged' | 'too-long';
}

/**
 * Loads `docread.wasm` from next to this file, or the build you pass: its URL, its bytes or the compiled module.
 * `docread-cjk.wasm` adds tables for Chinese, Japanese and Korean PDFs whose fonts do not say what their characters are.
 */
export declare function load(source?: URL | BufferSource | WebAssembly.Module): Promise<Docread>;
