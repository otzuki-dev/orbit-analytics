import { chromium, type Page, type CDPSession } from "playwright";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { installFilm, FILM_CSS, FILM_MARK, type FilmConfig } from "./film";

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

async function open(browser: Awaited<ReturnType<typeof chromium.launch>>, width: number, height: number, path: string) {
  const context = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1 });
  const page = await context.newPage();
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(500);
  const cdp = await context.newCDPSession(page);
  return { context, page, cdp };
}

async function install(page: Page, cfg: FilmConfig) {
  await page.evaluate(installFilm, { cfg, css: FILM_CSS, mark: FILM_MARK });
}

async function shoot(cdp: CDPSession, dir: string, i: number) {
  const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, captureBeyondViewport: false });
  writeFileSync(`${dir}/${String(i).padStart(5, "0")}.jpg`, Buffer.from(shot.data, "base64"));
}

async function capture(page: Page, cdp: CDPSession, dir: string, frames: number, fn?: (t: number, i: number) => Promise<number | undefined> | number | undefined) {
  for (let i = 0; i < frames; i++) {
    const t = i / FPS;
    const y = fn ? await fn(t, i) : undefined;
    await page.evaluate(({ tt, yy }) => {
      if (typeof yy === "number") window.scrollTo(0, yy);
      (window as any).__film(tt);
    }, { tt: t, yy: y });
    await shoot(cdp, dir, i);
    if (i % 120 === 0) console.log(`${dir.split(/[\\/]/).pop()} ${i}/${frames}`);
  }
  console.log(`${dir.split(/[\\/]/).pop()} done ${frames}`);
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

async function decorFreeze(page: Page) {
  await page.addStyleTag({ content: '[class*="tickerRow"], .liveDot { animation-play-state: paused !important; }' });
  await page.evaluate(() => {
    document.querySelectorAll<HTMLElement>('[class*="tickerRow"], .liveDot').forEach((el) => {
      el.style.animationDelay = "0s";
    });
  });
}

const browser = await chromium.launch();

/* ---------------------------------------------------------------- */
/* 01 — intro + overview                                            */
/* ---------------------------------------------------------------- */
{
  const dir = fresh("a-overview");
  const { context, page, cdp } = await open(browser, 1920, 1080, "/");
  const max = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
  await install(page, {
    variant: "wide",
    introEnd: 3.9,
    captions: [{ start: 4.3, end: 10.2, kicker: "01 / Executive Overview", title: "Every signal, one surface.", sub: "Revenue, retention and tenant health in a single view." }],
    fadeOut: [10.9, 11.5],
  });
  await capture(page, cdp, dir, 690, (t) => {
    if (t <= 4.4) return 0;
    return max * easeInOut((t - 4.4) / 5.8);
  });
  await context.close();
}

/* ---------------------------------------------------------------- */
/* 02 — command palette -> billing                                  */
/* ---------------------------------------------------------------- */
{
  const dir = fresh("b-palette-billing");
  const { context, page, cdp } = await open(browser, 1920, 1080, "/");
  let billingMax = 0;
  let typed = 0;
  let navigated = false;
  await install(page, {
    variant: "wide",
    fadeIn: [0, 0.5],
    captions: [
      { start: 0.9, end: 3.0, kicker: "02 / Command Palette", title: "Type. Jump. Keep flow.", sub: "Search every tenant, event, invoice and page without leaving the keyboard." },
      { start: 3.7, end: 9.0, kicker: "03 / Billing & Invoices", title: "Every invoice, one registry.", sub: "Plan distribution, committed usage and collections, reconciled in one view." },
    ],
    fadeOut: [9.5, 10.1],
  });
  await capture(page, cdp, dir, 606, async (t, i) => {
    if (i === 48) {
      await page.locator('input[aria-label="Search tenants, events and invoices"]').click();
      await page.waitForTimeout(320);
    }
    if (t >= 1.3 && t <= 2.75) {
      const next = Math.min(7, Math.floor((t - 1.3) / 0.17) + 1);
      if (next !== typed) {
        typed = next;
        await setPaletteQuery(page, "billing".slice(0, next));
      }
    }
    if (i === 180 && !navigated) {
      navigated = true;
      await page.keyboard.press("Enter");
      await page.waitForTimeout(900);
      if (!page.url().endsWith("/billing")) throw new Error(`palette did not navigate: ${page.url()}`);
      billingMax = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    }
    if (t <= 3.8 || !navigated) return 0;
    return billingMax * easeInOut((t - 3.8) / 5.0);
  });
  await context.close();
}

/* ---------------------------------------------------------------- */
/* 03 — settings, theme wipe, overview in telemetry                 */
/* ---------------------------------------------------------------- */
{
  const dir = fresh("c-theme");
  const { context, page, cdp } = await open(browser, 1920, 1080, "/settings");
  await decorFreeze(page);
  const box = await page.evaluate(() => {
    const b = [...document.querySelectorAll('button[role="radio"]')].find((x) => x.textContent?.includes("Telemetry Cyan")) as HTMLElement;
    const r = b.getBoundingClientRect();
    return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
  });
  await install(page, {
    variant: "wide",
    freezeDecor: true,
    wipe: { start: 1.15, end: 2.35, image: "", x: box.x, y: box.y },
    captions: [
      { start: 0.55, end: 2.3, kicker: "04 / Appearance", title: "Two themes. One system.", sub: "Executive Precision and Telemetry Cyan change tokens, not layouts." },
      { start: 3.1, end: 6.4, kicker: "04 / Two Themes", title: "Executive. Telemetry. Instantly.", sub: "The same components, re-tokenised across every module." },
    ],
    fadeOut: [6.5, 7.1],
  });
  await page.evaluate(() => (window as any).__film(0));
  await page.evaluate(() => {
    const layer = document.getElementById("film-layer") as HTMLElement;
    layer.style.visibility = "hidden";
  });
  await page.waitForTimeout(180);
  const still = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, captureBeyondViewport: false });
  const data = "data:image/jpeg;base64," + still.data;
  await page.evaluate((img) => {
    const layer = document.getElementById("film-layer") as HTMLElement;
    const wipe = layer.querySelector(".wipe") as HTMLElement;
    wipe.style.backgroundImage = `url('${img}')`;
    layer.style.visibility = "visible";
  }, data);

  let max = 0;
  let switched = false;
  await capture(page, cdp, dir, 426, async (t, i) => {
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
    if (t <= 3.6 || !max) return 0;
    return max * easeInOut((t - 3.6) / 2.4);
  });
  console.log("theme now", await page.evaluate(() => document.documentElement.dataset.theme));
  await context.close();
}

/* ---------------------------------------------------------------- */
/* 04 — outro                                                       */
/* ---------------------------------------------------------------- */
{
  const dir = fresh("d-outro");
  const { context, page, cdp } = await open(browser, 1920, 1080, "/");
  await install(page, {
    variant: "wide",
    outro: { start: 0, end: 4.9 },
    fadeIn: [0, 0.25],
    fadeOut: [4.35, 4.9],
  });
  await capture(page, cdp, dir, 294);
  await context.close();
}

await browser.close();
console.log("desktop capture complete");
