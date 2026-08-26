/**
 * Markdown -> DOCX converter, scoped to the constructs used by the TrialGuard
 * user-testing documents: headings, paragraphs, GFM tables, bullet/number/
 * checkbox lists, blockquote callouts and horizontal rules.
 *
 * [FILL: ...] placeholders are highlighted yellow so none are missed.
 */
const fs = require('fs');
const path = require('path');
const {
  AlignmentType, BorderStyle, Document, Footer, HeadingLevel, LevelFormat,
  PageNumber, Packer, Paragraph, ShadingType, Table, TableCell, TableRow,
  TextRun, WidthType, TableOfContents, PageBreak, convertInchesToTwip,
} = require('docx');

const FONT = 'Calibri';
const CONTENT_WIDTH = 9026;            // A4 (11906) minus 1in margins each side
const ACCENT = '2F3E9E';
const GREY_BG = 'F2F4F7';
const HEAD_BG = 'E4E8F5';

// ---------------------------------------------------------------- inline text

function inlineRuns(text, base = {}) {
  const runs = [];
  // Split on bold / italic / code / FILL placeholders, keeping delimiters.
  const re = /(\[FILL:[^\]]*\]|\*\*[^*]+\*\*|(?<!\*)\*(?!\*)[^*]+\*(?!\*)|`[^`]+`)/g;
  let last = 0, m;
  const push = (t, opts) => { if (t) runs.push(new TextRun({ text: t, font: FONT, ...base, ...opts })); };

  while ((m = re.exec(text)) !== null) {
    push(text.slice(last, m.index));
    const tok = m[0];
    if (tok.startsWith('[FILL')) {
      push(tok, { highlight: 'yellow', bold: true, color: '7A4E00' });
    } else if (tok.startsWith('**')) {
      push(tok.slice(2, -2), { bold: true });
    } else if (tok.startsWith('`')) {
      push(tok.slice(1, -1), { font: 'Consolas', size: 19, color: '9C2B54' });
    } else {
      push(tok.slice(1, -1), { italics: true });
    }
    last = m.index + tok.length;
  }
  push(text.slice(last));
  return runs.length ? runs : [new TextRun({ text: '', font: FONT, ...base })];
}

// ------------------------------------------------------------------- helpers

const hr = () => new Paragraph({
  spacing: { before: 160, after: 160 },
  border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: 'C9CEDB' } },
  children: [new TextRun({ text: '', font: FONT })],
});

function splitRow(line) {
  return line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim());
}

/** Proportional column widths, weighted by content length, min 900 DXA. */
function columnWidths(rows) {
  const n = Math.max(...rows.map((r) => r.length));
  const weight = new Array(n).fill(1);
  rows.forEach((r) => r.forEach((c, i) => {
    weight[i] = Math.max(weight[i], Math.min(c.replace(/\*|`/g, '').length, 60));
  }));
  const total = weight.reduce((a, b) => a + b, 0);
  let widths = weight.map((w) => Math.max(900, Math.round((w / total) * CONTENT_WIDTH)));
  // Normalise so the widths sum exactly to the table width.
  const sum = widths.reduce((a, b) => a + b, 0);
  widths = widths.map((w) => Math.round((w / sum) * CONTENT_WIDTH));
  const drift = CONTENT_WIDTH - widths.reduce((a, b) => a + b, 0);
  widths[widths.length - 1] += drift;
  return widths;
}

function buildTable(block) {
  const header = splitRow(block[0]);
  const bodyLines = block.slice(2); // skip the |---|---| separator
  const body = bodyLines.map(splitRow);
  const all = [header, ...body];
  const widths = columnWidths(all);
  const n = widths.length;

  const cell = (text, i, isHeader) => new TableCell({
    width: { size: widths[i] || 900, type: WidthType.DXA },
    shading: isHeader ? { type: ShadingType.CLEAR, fill: HEAD_BG, color: 'auto' } : undefined,
    margins: { top: 60, bottom: 60, left: 100, right: 100 },
    children: [new Paragraph({
      spacing: { before: 20, after: 20 },
      children: inlineRuns(text, isHeader ? { bold: true, size: 19 } : { size: 19 }),
    })],
  });

  const pad = (r) => { const c = r.slice(0, n); while (c.length < n) c.push(''); return c; };

  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: widths,
    rows: [
      new TableRow({ tableHeader: true, children: pad(header).map((t, i) => cell(t, i, true)) }),
      ...body.map((r) => new TableRow({ children: pad(r).map((t, i) => cell(t, i, false)) })),
    ],
  });
}

/** Blockquote callout: shaded single-cell table with an accent left edge. */
function buildCallout(lines) {
  const kids = [];
  let buf = [];
  // Markdown hard-wraps prose; re-flow consecutive plain lines into one
  // paragraph so Word does the wrapping instead of the source file.
  const flush = () => {
    if (!buf.length) return;
    kids.push(new Paragraph({
      spacing: { before: 40, after: 40 },
      children: inlineRuns(buf.join(' '), { size: 19 }),
    }));
    buf = [];
  };

  lines.forEach((raw) => {
    const t = raw.replace(/^>\s?/, '');
    if (!t.trim()) { flush(); return; }
    const bullet = t.match(/^\s*[-*]\s+(.*)$/);
    if (bullet) {
      flush();
      kids.push(new Paragraph({
        spacing: { before: 40, after: 40 },
        indent: { left: 460, hanging: 240 },
        children: [new TextRun({ text: '•   ', font: FONT, size: 19 }), ...inlineRuns(bullet[1], { size: 19 })],
      }));
    } else if (/^\s{2,}/.test(t) && kids.length && !buf.length) {
      // continuation of the previous bullet
      const prev = kids[kids.length - 1];
      prev.root.push(...inlineRuns(' ' + t.trim(), { size: 19 }));
    } else {
      buf.push(t.trim());
    }
  });
  flush();

  return new Table({
    width: { size: CONTENT_WIDTH, type: WidthType.DXA },
    columnWidths: [CONTENT_WIDTH],
    borders: {
      top: { style: BorderStyle.SINGLE, size: 2, color: 'D5DAE8' },
      bottom: { style: BorderStyle.SINGLE, size: 2, color: 'D5DAE8' },
      right: { style: BorderStyle.SINGLE, size: 2, color: 'D5DAE8' },
      left: { style: BorderStyle.SINGLE, size: 18, color: ACCENT },
      insideHorizontal: { style: BorderStyle.NONE, size: 0, color: 'auto' },
      insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
    },
    rows: [new TableRow({
      children: [new TableCell({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        shading: { type: ShadingType.CLEAR, fill: GREY_BG, color: 'auto' },
        margins: { top: 120, bottom: 120, left: 160, right: 160 },
        children: kids.length ? kids : [new Paragraph('')],
      })],
    })],
  });
}

// --------------------------------------------------------------- main parser

/**
 * Markdown continues a list item on the next line by indenting it. Left alone
 * those lines become separate paragraphs, so the item's wrapped text sits back
 * at the left margin. Merge each continuation into its item before parsing.
 */
function joinListContinuations(lines) {
  const out = [];
  for (const raw of lines) {
    const isContinuation =
      /^\s{2,}\S/.test(raw) &&
      !/^\s*[-*]\s/.test(raw) &&      // a nested bullet is its own item
      !/^\s*\d+\.\s/.test(raw) &&     // ditto a nested number
      !/^\s*[|>#]/.test(raw);         // tables, callouts and headings are handled elsewhere
    const prev = out.length ? out[out.length - 1] : '';
    if (isContinuation && /^\s*([-*]|\d+\.)\s/.test(prev)) {
      out[out.length - 1] = prev.replace(/\s+$/, '') + ' ' + raw.trim();
    } else {
      out.push(raw);
    }
  }
  return out;
}

function convert(md, opts) {
  const lines = joinListContinuations(md.split(/\r?\n/));
  const out = [];
  let i = 0;
  let titleDone = false;

  // Title + metadata block
  if (lines[0] && lines[0].startsWith('# ')) {
    out.push(new Paragraph({
      spacing: { after: 80 },
      alignment: AlignmentType.CENTER,
      children: [new TextRun({ text: lines[0].slice(2), font: FONT, size: 40, bold: true, color: ACCENT })],
    }));
    i = 1;
    while (i < lines.length && !lines[i].trim()) i++;
    const meta = [];
    while (i < lines.length && /^\*\*[^:]+:\*\*/.test(lines[i].trim())) {
      const mm = lines[i].trim().match(/^\*\*([^:]+):\*\*\s*(.*)$/);
      if (mm) meta.push([mm[1], mm[2]]);
      i++;
    }
    if (meta.length) {
      const w = [3000, CONTENT_WIDTH - 3000];
      out.push(new Table({
        width: { size: CONTENT_WIDTH, type: WidthType.DXA },
        columnWidths: w,
        borders: {
          top: { style: BorderStyle.SINGLE, size: 2, color: 'C9CEDB' },
          bottom: { style: BorderStyle.SINGLE, size: 2, color: 'C9CEDB' },
          left: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          right: { style: BorderStyle.NONE, size: 0, color: 'auto' },
          insideHorizontal: { style: BorderStyle.SINGLE, size: 1, color: 'E4E8F5' },
          insideVertical: { style: BorderStyle.NONE, size: 0, color: 'auto' },
        },
        rows: meta.map(([k, v]) => new TableRow({
          children: [
            new TableCell({
              width: { size: w[0], type: WidthType.DXA },
              margins: { top: 50, bottom: 50, left: 80, right: 80 },
              children: [new Paragraph({ children: [new TextRun({ text: k, font: FONT, size: 19, bold: true, color: '4A5468' })] })],
            }),
            new TableCell({
              width: { size: w[1], type: WidthType.DXA },
              margins: { top: 50, bottom: 50, left: 80, right: 80 },
              children: [new Paragraph({ children: inlineRuns(v, { size: 19 }) })],
            }),
          ],
        })),
      }));
      out.push(new Paragraph({ spacing: { after: 200 }, children: [] }));
    }
    titleDone = true;
  }

  if (opts.toc) {
    out.push(new Paragraph({
      spacing: { before: 200, after: 100 },
      children: [new TextRun({ text: 'Contents', font: FONT, size: 28, bold: true, color: ACCENT })],
    }));
    out.push(new TableOfContents('Contents', { hyperlink: true, headingStyleRange: '1-3' }));
    out.push(new Paragraph({ children: [new PageBreak()] }));
  }

  const flushPara = (buf) => {
    if (!buf.length) return;
    out.push(new Paragraph({
      spacing: { before: 60, after: 120, line: 276 },
      alignment: AlignmentType.JUSTIFIED,
      children: inlineRuns(buf.join(' ')),
    }));
    buf.length = 0;
  };

  let para = [];
  let numInstance = 0;      // one numbering instance per ordered list
  let inOrderedList = false;

  for (; i < lines.length; i++) {
    const raw = lines[i];
    const line = raw.trim();

    if (!line) { flushPara(para); continue; }

    // horizontal rule
    if (/^---+$/.test(line)) { flushPara(para); out.push(hr()); continue; }

    // headings
    const h = line.match(/^(#{1,4})\s+(.*)$/);
    if (h) {
      flushPara(para);
      const lvl = h[1].length;
      if (lvl === 1 && titleDone) {
        out.push(new Paragraph({ children: [new PageBreak()] }));
      }
      const sizes = { 1: 32, 2: 27, 3: 23, 4: 21 };
      const heads = { 1: HeadingLevel.HEADING_1, 2: HeadingLevel.HEADING_2, 3: HeadingLevel.HEADING_3, 4: HeadingLevel.HEADING_4 };
      out.push(new Paragraph({
        heading: heads[lvl],
        spacing: { before: lvl <= 2 ? 320 : 220, after: 120 },
        children: [new TextRun({ text: h[2], font: FONT, size: sizes[lvl], bold: true, color: lvl <= 2 ? ACCENT : '30384A' })],
      }));
      continue;
    }

    // blockquote callout
    if (line.startsWith('>')) {
      flushPara(para);
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) { buf.push(lines[i].trim()); i++; }
      i--;
      out.push(buildCallout(buf));
      out.push(new Paragraph({ spacing: { after: 120 }, children: [] }));
      continue;
    }

    // table
    if (line.startsWith('|') && lines[i + 1] && /^\|[\s:|-]+\|$/.test(lines[i + 1].trim())) {
      flushPara(para);
      const buf = [];
      while (i < lines.length && lines[i].trim().startsWith('|')) { buf.push(lines[i].trim()); i++; }
      i--;
      out.push(buildTable(buf));
      out.push(new Paragraph({ spacing: { after: 160 }, children: [] }));
      continue;
    }

    // checkbox item
    const cb = line.match(/^[-*]\s+\[([ xX])\]\s+(.*)$/);
    if (cb) {
      flushPara(para);
      out.push(new Paragraph({
        spacing: { before: 30, after: 30 },
        indent: { left: 300 },
        children: [
          new TextRun({ text: (cb[1].trim() ? '☒' : '☐') + '   ', font: FONT, size: 21 }),
          ...inlineRuns(cb[2]),
        ],
      }));
      continue;
    }

    // bullet item
    const bl = raw.match(/^(\s*)[-*]\s+(.*)$/);
    if (bl) {
      flushPara(para);
      const depth = Math.min(Math.floor(bl[1].length / 2), 2);
      // Explicit indent as well as the numbering style: without it, wrapped
      // lines fall back to the left margin instead of hanging under the text.
      out.push(new Paragraph({
        numbering: { reference: 'bullets', level: depth },
        indent: { left: 400 + depth * 320, hanging: 260 },
        spacing: { before: 30, after: 30 },
        children: inlineRuns(bl[2]),
      }));
      continue;
    }

    // numbered item
    const nl = raw.match(/^(\s*)(\d+)\.\s+(.*)$/);
    if (nl) {
      flushPara(para);
      const depth = Math.min(Math.floor(nl[1].length / 2), 2);
      // A fresh numbering instance per list, otherwise every ordered list in
      // the document continues the previous one's count (1-6 then 7,8,9,10...).
      if (!inOrderedList) { numInstance += 1; inOrderedList = true; }
      out.push(new Paragraph({
        numbering: { reference: 'numbers', level: depth, instance: numInstance },
        indent: { left: 400 + depth * 320, hanging: 260 },
        spacing: { before: 30, after: 30 },
        children: inlineRuns(nl[3]),
      }));
      continue;
    }
    inOrderedList = false;

    para.push(line);
  }
  flushPara(para);
  return out;
}

// ------------------------------------------------------------------ document

function build(mdPath, outPath, opts) {
  const md = fs.readFileSync(mdPath, 'utf8');
  const children = convert(md, opts);

  const doc = new Document({
    creator: opts.author || 'TrialGuard',
    title: opts.title,
    description: opts.description || '',
    numbering: {
      config: [
        {
          reference: 'bullets',
          levels: [0, 1, 2].map((l) => ({
            level: l, format: LevelFormat.BULLET, text: ['•', '◦', '▪'][l],
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 340 + l * 320, hanging: 240 } } },
          })),
        },
        {
          reference: 'numbers',
          levels: [0, 1, 2].map((l) => ({
            level: l, format: LevelFormat.DECIMAL, text: '%' + (l + 1) + '.',
            alignment: AlignmentType.LEFT,
            style: { paragraph: { indent: { left: 340 + l * 320, hanging: 240 } } },
          })),
        },
      ],
    },
    styles: {
      default: { document: { run: { font: FONT, size: 21 }, paragraph: { spacing: { line: 276 } } } },
    },
    sections: [{
      properties: {
        page: { margin: { top: convertInchesToTwip(1), bottom: convertInchesToTwip(1), left: convertInchesToTwip(1), right: convertInchesToTwip(1) } },
      },
      footers: {
        default: new Footer({
          children: [new Paragraph({
            alignment: AlignmentType.CENTER,
            border: { top: { style: BorderStyle.SINGLE, size: 4, color: 'D5DAE8' } },
            children: [
              new TextRun({ text: opts.footer + '    |    Page ', font: FONT, size: 16, color: '77808F' }),
              new TextRun({ children: [PageNumber.CURRENT], font: FONT, size: 16, color: '77808F' }),
              new TextRun({ text: ' of ', font: FONT, size: 16, color: '77808F' }),
              new TextRun({ children: [PageNumber.TOTAL_PAGES], font: FONT, size: 16, color: '77808F' }),
            ],
          })],
        }),
      },
      children,
    }],
  });

  return Packer.toBuffer(doc).then((buf) => {
    fs.writeFileSync(outPath, buf);
    console.log('wrote', path.basename(outPath), (buf.length / 1024).toFixed(1) + ' KB');
  });
}

const [, , mdPath, outPath, title, footer, toc] = process.argv;
build(mdPath, outPath, { title, footer, toc: toc === 'toc' }).catch((e) => {
  console.error('FAILED:', e.message);
  process.exit(1);
});
