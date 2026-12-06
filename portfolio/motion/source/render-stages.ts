import { chromium } from "playwright";
import { mkdirSync } from "node:fs";
const ROOT = "D:/WORK/PROJECTS/DEV/WEB DEV/PORTFOLIO PROJECTS/4-orbit-analytics/portfolio/motion";
const OUT = `${ROOT}/assets`;
mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch();
async function stage(file: string, w: number, h: number, query: string, out: string) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto(`file:///${ROOT}/stage.html${query}`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
  await page.screenshot({ path: out });
  await page.close();
}
async function frame(kind: string, w: number, h: number, out: string) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  await page.goto(`file:///${ROOT}/frame.html?kind=${kind}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  await page.screenshot({ path: out, omitBackground: true });
  await page.close();
}
await stage("stage.html", 1920, 1080, "", `${OUT}/stage-preview.png`);
const scenes = [
  ["01", "01 / Executive Overview", "Every signal, one surface.", "Revenue, retention and tenant health in one view."],
  ["02", "02 / Search & Navigate", "Jump anywhere.", "Tenants, events and invoices — one tap away."],
  ["03", "03 / Two Themes", "Executive. Telemetry.", "The same components, re-tokenised instantly."],
];
for (const [n, k, t, s] of scenes) {
  const q = `?kind=reel&n=${n}&kicker=${encodeURIComponent(k)}&title=${encodeURIComponent(t)}&sub=${encodeURIComponent(s)}`;
  await stage("stage.html", 1080, 1920, q, `${OUT}/stage-reel-${n}.png`);
}
await frame("preview", 1920, 1080, `${OUT}/frame-preview.png`);
await frame("reel", 1080, 1920, `${OUT}/frame-reel.png`);
await browser.close();
console.log("stages done");
