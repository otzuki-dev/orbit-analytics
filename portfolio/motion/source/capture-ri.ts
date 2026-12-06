import { chromium } from "playwright";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { installFilm, FILM_CSS, FILM_MARK } from "./film";
const ROOT = "D:/WORK/PROJECTS/DEV/WEB DEV/PORTFOLIO PROJECTS/4-orbit-analytics";
const DIR = `${ROOT}/portfolio/motion/frames/r-intro`;
rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
await page.goto("http://localhost:3105/", { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(400);
const cdp = await ctx.newCDPSession(page);
await page.evaluate(installFilm, { cfg: { variant: "tall", introEnd: 9, fadeOut: [2.3, 2.8] }, css: FILM_CSS, mark: FILM_MARK });
for (let i = 0; i < 168; i++) {
  await page.evaluate((t) => (window as any).__film(t), i / 60);
  const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, captureBeyondViewport: false });
  writeFileSync(`${DIR}/${String(i).padStart(5, "0")}.jpg`, Buffer.from(shot.data, "base64"));
}
await browser.close();
console.log("ri done");
