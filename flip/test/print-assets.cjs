// Rebuilds the print PDFs and card images in flip/print/ from flip/print.html.
//   python3 -m http.server 8137 &   (from the repository root)
//   node flip/test/print-assets.cjs
const { chromium } = require('playwright');
const path = require('path');
const OUT = path.join(__dirname, '..', 'print');
const URL = 'http://localhost:8137/flip/print.html?';
(async () => {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1000, height: 1200 } });
  const pdf = async (q, file, format) => {
    await p.goto(URL + q); await p.waitForTimeout(1500);
    await p.pdf({ path: path.join(OUT, file), format, printBackground: true, margin: { top: 0, right: 0, bottom: 0, left: 0 } });
    console.log('wrote', file);
  };
  await pdf('sheet=base&players=2', 'flip-base-cards-2-dukes-letter.pdf', 'Letter');
  await pdf('sheet=base&players=4', 'flip-base-cards-3-4-dukes-letter.pdf', 'Letter');
  await pdf('sheet=numbers', 'flip-score-cards-letter.pdf', 'Letter');
  await pdf('sheet=base&players=2&paper=a4', 'flip-base-cards-2-dukes-a4.pdf', 'A4');
  await pdf('sheet=numbers&paper=a4', 'flip-score-cards-a4.pdf', 'A4');
  await pdf('sheet=sample&per=6', 'flip-base-test-sheet-6-up-letter.pdf', 'Letter');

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
