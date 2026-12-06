import { chromium } from "playwright";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { installFilm, FILM_CSS, FILM_MARK } from "./film";

const ROOT = "D:/WORK/PROJECTS/DEV/WEB DEV/PORTFOLIO PROJECTS/4-orbit-analytics";
const DIR = `${ROOT}/portfolio/motion/frames/m-theme`;
const FPS = 60;
const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeInOut = (x: number) => {
  const p = clamp01(x);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};

rmSync(DIR, { recursive: true, force: true });
mkdirSync(DIR, { recursive: true });

const browser = await chromium.launch();
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3 });
const page = await context.newPage();
await page.goto("http://localhost:3105/settings", { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);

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
  cfg: { variant: "tall", freezeDecor: true, wipe: { start: 0.9, end: 1.9, image: "", x: box.x, y: box.y } },
  css: FILM_CSS,
  mark: FILM_MARK,
});
await page.evaluate(() => {
  (window as any).__film(0);
  (document.getElementById("film-layer") as HTMLElement).style.visibility = "hidden";
});
await page.waitForTimeout(180);
const still = await page.screenshot({ type: "jpeg", quality: 95 });
await page.evaluate((img) => {
  const layer = document.getElementById("film-layer") as HTMLElement;
  (layer.querySelector(".wipe") as HTMLElement).style.backgroundImage = `url('${img}')`;
  layer.style.visibility = "visible";
}, "data:image/jpeg;base64," + still.toString("base64"));

let switched = false;
for (let i = 0; i < 240; i++) {
  const t = i / FPS;
  if (i === 54 && !switched) {
    switched = true;
    await page.mouse.click(box.x, box.y);
    await page.waitForTimeout(180);
  }
  await page.evaluate((tt) => (window as any).__film(tt), t);
  const y = t <= 2.3 ? 0 : 360 * easeInOut((t - 2.3) / 1.3);
  await page.evaluate((yy) => window.scrollTo(0, yy), y);
  await page.evaluate((tt) => {
    document.querySelectorAll<HTMLElement>('[class*="tickerRow"]').forEach((el) => {
      el.style.animationPlayState = "paused";
      el.style.animationDelay = `${(-tt * 1.25).toFixed(3)}s`;
    });
    document.querySelectorAll<HTMLElement>(".liveDot").forEach((el) => {
      el.style.animationPlayState = "paused";
      el.style.animationDelay = `${(-tt).toFixed(3)}s`;
    });
  }, 0);
  const buf = await page.screenshot({ type: "jpeg", quality: 95 });
  writeFileSync(`${DIR}/${String(i).padStart(5, "0")}.jpg`, buf);
  if (i % 120 === 0) console.log("m3", i, "/ 240");
}
console.log("theme", await page.evaluate(() => document.documentElement.dataset.theme));
await context.close();
await browser.close();
console.log("done");
