// Laver PNG-udgaver af logoet (e-mail kan ikke vise SVG; iOS vil have PNG-ikon).
// Kør efter generate.py:  node scripts/brand/png.js   (bruger Playwright/Chromium)
const fs = require("fs");
const path = require("path");
const { chromium } = require("playwright");
const root = path.resolve(__dirname, "../..");
const svg = (p) => fs.readFileSync(path.join(root, p), "utf8");

const jobs = [
  { out: "src/app/apple-icon.png", src: "public/brand/grvty-ikon.svg", w: 180, h: 180 },
  { out: "public/brand/grvty-ikon-512.png", src: "public/brand/grvty-ikon.svg", w: 512, h: 512 },
  // E-mail: vandret logo i 32 px højde, 2× opløsning, gennemsigtig bund
  { out: "public/brand/grvty-logo-email.png", src: "public/brand/grvty-logo.svg", h: 64 },
];

(async () => {
  const browser = await chromium.launch();
  for (const j of jobs) {
    const s = svg(j.src);
    const vb = s.match(/viewBox="([^"]+)"/)[1].split(" ").map(Number);
    const w = j.w ?? Math.ceil((vb[2] / vb[3]) * j.h);
    const page = await browser.newPage({ viewport: { width: w, height: j.h } });
    await page.setContent(`<body style="margin:0;background:transparent">${s.replace("<svg", `<svg width="${w}" height="${j.h}"`)}</body>`);
    await page.screenshot({ path: path.join(root, j.out), omitBackground: true });
    await page.close();
    console.log(j.out, `${w}×${j.h}`);
  }
  await browser.close();
})();
