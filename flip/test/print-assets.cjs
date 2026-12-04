// Rebuilds the print PDFs and card images in flip/print/ from flip/print.html.
//   python3 -m http.server 8137 &   (from the repository root)
//   node flip/test/print-assets.cjs [--only name-part] [--vector]
// Each sheet is captured as one 300 dpi picture and written into a plain PDF of JPEG pages: no fonts,
// no transparency, nothing a printer has to interpret. (Browser-made PDFs are full of soft masks and
// transparency groups that some printers print as pages of raw "dictionary" text.) Same approach as
// tools/proof-sheets.mjs. --vector writes the browser's own PDF instead.
const { chromium } = require('playwright');
const path = require('path');
const fs = require('fs');
const OUT = path.join(__dirname, '..', 'print');
const args = process.argv.slice(2);
const vector = args.includes('--vector');
const only = args.includes('--only') ? args[args.indexOf('--only') + 1] : null;
const DPI = 300;
const PAPER = { Letter: [612, 792], A4: [595.28, 841.89] }; // points wide, high
const URL = 'http://localhost:8137/flip/print.html?';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 1200 }, deviceScaleFactor: vector ? 1 : DPI / 96 });
  await p.emulateMedia({ media: 'print' });
  const pdf = async (q, file, format) => {
    if (only && !file.includes(only)) return;
    await p.goto(URL + q); await p.waitForTimeout(1500);
    if (vector) {
      await p.pdf({ path: path.join(OUT, file), format, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    } else {
      const jpegs = [];
      for (const sh of await p.$$('.sheet')) jpegs.push(await sh.screenshot({ type: 'jpeg', quality: 90 }));
      fs.writeFileSync(path.join(OUT, file), imagePdf(jpegs, PAPER[format][0], PAPER[format][1]));
    }
    console.log('wrote', file);
  };
  await pdf('sheet=base&players=2', 'flip-base-cards-2-dukes-letter.pdf', 'Letter');
  await pdf('sheet=base&players=4', 'flip-base-cards-3-4-dukes-letter.pdf', 'Letter');
  await pdf('sheet=numbers', 'flip-score-cards-letter.pdf', 'Letter');
  await pdf('sheet=base&players=2&paper=a4', 'flip-base-cards-2-dukes-a4.pdf', 'A4');
  await pdf('sheet=numbers&paper=a4', 'flip-score-cards-a4.pdf', 'A4');
  await pdf('sheet=sample&per=6', 'flip-base-test-sheet-6-up-letter.pdf', 'Letter');
  await pdf('sheet=base&players=12&per=7', 'flip-base-set-12-each-7-up-letter.pdf', 'Letter');

  if (only) { await b.close(); return; }
  // single-card images at 600 dpi-ish (58 mm wide = 1370 px)
  const img = await b.newPage({ viewport: { width: 1000, height: 1200 }, deviceScaleFactor: 6 });
  await img.goto(URL + 'sheet=numbers'); await img.waitForTimeout(1500);
  const fronts = await img.$$('.sheet:nth-child(1) .slot .card');
  const names = ['0-1', '2-3', '4-5', '6-7', '8-9'];
  for (let i = 0; i < fronts.length; i++) { await fronts[i].screenshot({ path: path.join(OUT, `score-card-${names[i]}.png`), omitBackground: true }); }
  const back = await img.$('.sheet:nth-child(2) .slot .card');
  await back.screenshot({ path: path.join(OUT, 'card-back.png'), omitBackground: true });
  console.log('wrote images');
  await b.close();
})();

// A minimal PDF: one JPEG filling each page (sizes in points, 72 to the inch).
function imagePdf(images, w, h) {
  const parts = [];
  const offsets = [];
  let size = 0;
  const put = (chunk) => { const buf = typeof chunk === 'string' ? Buffer.from(chunk, 'latin1') : chunk; parts.push(buf); size += buf.length; };
  const obj = (n, body) => { offsets[n] = size; put(`${n} 0 obj\n`); for (const c of [].concat(body)) put(c); put('\nendobj\n'); };
  put('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n');
  const pageIds = images.map((_, i) => 3 + i * 3);
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>');
  obj(2, `<< /Type /Pages /Count ${images.length} /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] >>`);
  images.forEach((jpg, i) => {
    const [pw, ph] = jpegSize(jpg);
    const id = pageIds[i];
    const draw = `q ${w} 0 0 ${h} 0 0 cm /Im0 Do Q`;
    obj(id, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${w} ${h}] /Resources << /XObject << /Im0 ${id + 1} 0 R >> >> /Contents ${id + 2} 0 R >>`);
    obj(id + 1, [`<< /Type /XObject /Subtype /Image /Width ${pw} /Height ${ph} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpg.length} >>\nstream\n`, jpg, '\nendstream']);
    obj(id + 2, `<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`);
  });
  const n = 3 + images.length * 3;
  const xref = size;
  put(`xref\n0 ${n}\n0000000000 65535 f \n`);
  for (let i = 1; i < n; i++) put(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  put(`trailer\n<< /Size ${n} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return Buffer.concat(parts);
}
// Width and height from a JPEG's start-of-frame marker.
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) { i++; continue; }
    const m = buf[i + 1];
    const len = buf.readUInt16BE(i + 2);
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
    i += 2 + len;
  }
  throw new Error('not a JPEG');
}
