import { chromium, type Page, type CDPSession } from "playwright";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { installFilm, FILM_CSS, FILM_MARK } from "./film";

const ROOT = "D:/WORK/PROJECTS/DEV/WEB DEV/PORTFOLIO PROJECTS/4-orbit-analytics";
const FRAMES = `${ROOT}/portfolio/motion/frames`;
const BASE = "http://localhost:3105";
const FPS = 60;

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const easeInOut = (x: number) => {
  const p = clamp01(x);
  return p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
};

function fresh(name: string) {
  const dir = `${FRAMES}/${name}`;
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  return dir;
}

async function open(browser: Awaited<ReturnType<typeof chromium.launch>>, width: number, height: number, dpr: number, path: string) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  return { context, page, cdp };
}

async function decorFreeze(page: Page) {
  await page.addStyleTag({ content: '[class*="tickerRow"], .liveDot { animation-play-state: paused !important; }' });
  await page.evaluate(() => {
    document.querySelectorAll<HTMLElement>('[class*="tickerRow"], .liveDot').forEach((el) => {
      el.style.animationDelay = "0s";
    });
  });
}

async function tick(page: Page, t: number, freeze = false) {
  const d = freeze ? 0 : t;
  await page.evaluate((tt) => {
    document.querySelectorAll<HTMLElement>('[class*="tickerRow"]').forEach((el) => {
      el.style.animationPlayState = "paused";
      el.style.animationDelay = `${(-tt * 1.25).toFixed(3)}s`;
    });
    document.querySelectorAll<HTMLElement>(".liveDot").forEach((el) => {
      el.style.animationPlayState = "paused";
      el.style.animationDelay = `${(-tt).toFixed(3)}s`;
    });
  }, d);
}

async function shootMobile(page: Page, dir: string, i: number) {
  const buf = await page.screenshot({ type: "jpeg", quality: 95 });
  writeFileSync(`${dir}/${String(i).padStart(5, "0")}.jpg`, buf);
}

async function captureM(page: Page, cdp: CDPSession, dir: string, frames: number, fn: (t: number, i: number) => Promise<number | undefined> | number | undefined) {
  for (let i = 0; i < frames; i++) {
    const t = i / FPS;
    const y = await fn(t, i);
    await page.evaluate((yy) => window.scrollTo(0, yy ?? 0), y as number | undefined);
    await tick(page, t);
    await shootMobile(page, dir, i);
    if (i % 120 === 0) console.log(`${dir.split(/[\\/]/).pop()} ${i}/${frames}`);
  }
  console.log(`${dir.split(/[\\/]/).pop()} done`);
}

async function setPaletteQuery(page: Page, value: string) {
  await page.evaluate((val) => {
    const input = document.querySelector('input[aria-label="Search tenants, events, invoices and pages"]') as HTMLInputElement | null;
    if (!input) return;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(input, val);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  }, value);
}

const browser = await chromium.launch();

/* M1 — mobile overview */
{
  const dir = fresh("m-overview");
  const { context, page, cdp } = await open(browser, 390, 844, 3, "/");
  await decorFreeze(page);
  await captureM(page, cdp, dir, 360, (t) => {
    if (t <= 0.3) return 0;
    return 950 * easeInOut((t - 0.3) / 5.2);
  });
  await context.close();
}

/* M2 — mobile search -> security */
{
  const dir = fresh("m-search");
  const { context, page, cdp } = await open(browser, 390, 844, 3, "/");
  await decorFreeze(page);
  let typed = 0;
  let securityMax = 0;
  let navigated = false;
  await captureM(page, cdp, dir, 360, async (t, i) => {
    if (i === 30) {
      const box = await page.evaluate(() => {
        const b = document.querySelector('button[aria-label="Search tenants, events and invoices"]') as HTMLElement;
        const r = b.getBoundingClientRect();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      });
      await page.mouse.click(box.x, box.y);
      await page.waitForTimeout(380);
    }
    if (t >= 1.0 && t <= 2.3) {
      const next = Math.min(8, Math.floor((t - 1.0) / 0.15) + 1);
      if (next !== typed) {
        typed = next;
        await setPaletteQuery(page, "security".slice(0, next));
      }
    }
    if (i === 144 && !navigated) {
      navigated = true;
      await page.keyboard.press("Enter");
      await page.waitForTimeout(1000);
      if (!page.url().endsWith("/security")) throw new Error(`mobile palette did not navigate: ${page.url()}`);
      securityMax = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      console.log("security max", securityMax, "palette open:", await page.evaluate(() => !!document.querySelector('[role="dialog"][aria-label="Global search"]')));
    }
    if (t <= 2.9 || !navigated) return 0;
    return Math.min(securityMax, 900) * easeInOut((t - 2.9) / 2.6);
  });
  await context.close();
}

/* M3 — mobile theme wipe */
{
  const dir = fresh("m-theme");
  const { context, page, cdp } = await open(browser, 390, 844, 3, "/settings");
  await decorFreeze(page);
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
  const still = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, captureBeyondViewport: false });
  await page.evaluate((img) => {
    const layer = document.getElementById("film-layer") as HTMLElement;
    (layer.querySelector(".wipe") as HTMLElement).style.backgroundImage = `url('${img}')`;
    layer.style.visibility = "visible";
  }, "data:image/jpeg;base64," + still.data);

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
    await tick(page, t, true);
    await shootMobile(page, dir, i);
    if (i % 120 === 0) console.log(`m-theme ${i}/240`);
  }
  console.log("mobile theme", await page.evaluate(() => document.documentElement.dataset.theme));
  await context.close();
}

/* Reel intro */
{
  const dir = fresh("r-intro");
  const { context, page, cdp } = await open(browser, 1080, 1920, 1, "/");
  await page.evaluate(installFilm, {
    cfg: { variant: "tall", introEnd: 9, fadeOut: [1.9, 2.3] },
    css: FILM_CSS,
    mark: FILM_MARK,
  });
  for (let i = 0; i < 138; i++) {
    await page.evaluate((t) => (window as any).__film(t), i / FPS);
    await shootMobile(page, dir, i);
  }
  await context.close();
  console.log("r-intro done");
}

/* Reel outro */
{
  const dir = fresh("r-outro");
  const { context, page, cdp } = await open(browser, 1080, 1920, 1, "/");
  await page.evaluate(installFilm, {
    cfg: { variant: "tall", outro: { start: 0, end: 4 }, fadeIn: [0, 0.2], fadeOut: [3.45, 4.0] },
    css: FILM_CSS,
    mark: FILM_MARK,
  });
  for (let i = 0; i < 240; i++) {
    await page.evaluate((t) => (window as any).__film(t), i / FPS);
    await shootMobile(page, dir, i);
  }
  await context.close();
  console.log("r-outro done");
}

await browser.close();
console.log("mobile + bookends complete");



