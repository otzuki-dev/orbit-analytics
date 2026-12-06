import { chromium } from "playwright";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { installFilm, FILM_CSS, FILM_MARK } from "./film";

const ROOT = "D:/WORK/PROJECTS/DEV/WEB DEV/PORTFOLIO PROJECTS/4-orbit-analytics";
const DIR = `${ROOT}/portfolio/motion/frames/c-theme`;
const FPS = 60;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeInOut = (x: number) => {
  const p = clamp01(x);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};

rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
const page = await context.newPage();
await page.goto("http://localhost:3105/settings", { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
const cdp = await context.newCDPSession(page);

await page.addStyleTag({ content: '[class*="tickerRow"], .liveDot { animation-play-state: paused !important; }' });
await page.evaluate(() => {
  document.querySelectorAll<HTMLElement>('[class*="tickerRow"], .liveDot').forEach((el) => {
    el.style.animationDelay = "0s";
  });
});

const box = await page.evaluate(() => {
  const b = [...document.querySelectorAll('button[role="radio"]')].find((x) => x.textContent?.includes("Telemetry Cyan")) as HTMLElement;
  const r = b.getBoundingClientRect();
  return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
});

await page.evaluate(installFilm, {
  cfg: {
    variant: "wide",
    freezeDecor: true,
    wipe: { start: 1.15, end: 2.35, image: "", x: box.x, y: box.y },
    captions: [
      { start: 0.55, end: 2.3, kicker: "04 / Appearance", title: "Two themes. One system.", sub: "Executive Precision and Telemetry Cyan change tokens, not layouts." },
      { start: 3.1, end: 6.4, kicker: "04 / Two Themes", title: "Executive. Telemetry. Instantly.", sub: "The same components, re-tokenised across every module." },
    ],
    fadeOut: [6.5, 7.1],
  },
  css: FILM_CSS,
  mark: FILM_MARK,
});
await page.evaluate(() => (window as any).__film(0));
await page.evaluate(() => {
  (document.getElementById("film-layer") as HTMLElement).style.visibility = "hidden";
});
await page.waitForTimeout(180);
const still = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, captureBeyondViewport: false });
await page.evaluate((img) => {
  const layer = document.getElementById("film-layer") as HTMLElement;
  (layer.querySelector(".wipe") as HTMLElement).style.backgroundImage = `url('${img}')`;
  layer.style.visibility = "visible";
}, "data:image/jpeg;base64," + still.data);

let max = 0;
let switched = false;
for (let i = 0; i < 426; i++) {
  const t = i / FPS;
  if (i === 69 && !switched) {
    switched = true;
    await page.mouse.click(box.x, box.y);
    await page.waitForTimeout(180);
  }
  if (i === 180) {
    await page.evaluate(() => {
      const link = [...document.querySelectorAll('nav a[href="/"]')][0] as HTMLElement | undefined;
      link?.click();
    });
    await page.waitForTimeout(800);
    max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  }
  const y = t > 3.6 && max ? max * easeInOut((t - 3.6) / 2.4) : 0;
  await page.evaluate(({ tt, yy }) => {
    window.scrollTo(0, yy);
    (window as any).__film(tt);
  }, { tt: t, yy: y });
  const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, captureBeyondViewport: false });
  writeFileSync(`${DIR}/${String(i).padStart(5, "0")}.jpg`, Buffer.from(shot.data, "base64"));
  if (i % 120 === 0) console.log("c", i, "/ 426");
}
console.log("theme", await page.evaluate(() => document.documentElement.dataset.theme));
await context.close();
await browser.close();
console.log("done");
