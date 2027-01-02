# Security

docread is alpha software and not meant for production. Only the newest version gets fixes.

Please report security problems privately: open the [Security tab](https://github.com/brief-hq/docread/security) of this
repository and choose "Report a vulnerability". Do not open a public issue.

If a file causes the problem, attach it only if you may share it, and remove personal data first.

Worth reporting: a file that crashes docread, makes it run for more than a few seconds or use far more memory than it
should need, makes it return text that is not in the file, or puts a link or a mark into the Markdown that the document does
not have. Also a way to hide text that is not in the list below.

Decryption in `docread/pdf/crypt.blood` only opens PDFs that need no password. It has not been audited, and nothing in
docread protects data.

## Hidden text it does not find

docread finds the usual ways to hide text. It does not draw the document, so these get past it, and the text comes out as if
anybody could see it:

- **Everywhere:** text in plain view that addresses an AI. Single characters without a shape, which some languages need; more
  than three in a row are reported. Letters that look like others.
- **PDF:** near-white grey, and colours from patterns, blend modes, soft masks or transfer functions; text of 2 to 3 points;
  letters piled on one spot; text under several pieces that cover it together, under curves or boxes at an angle, or under a
  picture that fills half the page or more; layers that depend on usage or on an expression; white form fields; and a font
  whose own list of characters lies about what it draws.
- **Scanned pages** (`scanned`, `scan` and `found`): pictures that only a blend mode, a soft mask of the page, a curved clip or
  a colour program (Lab, ICC, several inks, PostScript) hides; and letters inside a picture that are small or in a grey that
  the OCR program still tells apart, or that share a line with more black ones. A page is not listed by `scanned` if it has more than a little text of its own, if its
  picture is part of the page's own instructions (an inline picture), or if its picture covers less than 40% of it. Text that
  only such a picture shows is then missing, without a notice. Letters drawn as shapes are missing as well.
- **Word:** white text in a box without a fill, colours from the conditional part of a table style, patterns as
  background, squeezed or raised characters, and text pushed off the page by indents or frames.
- **RTF:** hidden table rows, squeezed text, and indents that lead off the page.
- **PowerPoint and OpenDocument slides:** text under a rotated shape, under several shapes that cover it together, or under a
  PNG picture, a table or a chart; text in animated shapes; colours that a table style or a formula gives. In `.ppt`,
  anything that lies over text.
- **OpenDocument text:** frames off the page, transparent text and conditional styles.
- **Spreadsheets:** colours that a conditional format gives, a white or tiny part within a cell, rows and columns that are
  without size by default, and text boxes. Text in a narrow column is not reported, as it can run on into the next cell.
- **Web pages, mail and books:** nested CSS, `@container`, animations, `calc()`, `min()` and `clamp()`, masks, blur, rotation,
  letter spacing and line height; an element that lies on top; newer colour notations such as `oklch()`; text in SVG drawings;
  white text where a picture or a missing style sheet may be behind it. Closed `<details>` and all options of a list count as
  shown.
