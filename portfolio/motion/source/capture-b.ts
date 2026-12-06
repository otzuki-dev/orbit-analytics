import { chromium } from "playwright";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import { installFilm, FILM_CSS, FILM_MARK } from "./film";

const ROOT = "D:/WORK/PROJECTS/DEV/WEB DEV/PORTFOLIO PROJECTS/4-orbit-analytics";
const DIR = `${ROOT}/portfolio/motion/frames/b-palette-billing`;
const BASE = "http://localhost:3105";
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
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(500);
const cdp = await context.newCDPSession(page);

await page.evaluate(installFilm, {
  cfg: {
    variant: "wide",
    fadeIn: [0, 0.5],
    captions: [
      { start: 0.9, end: 3.0, kicker: "02 / Command Palette", title: "Type. Jump. Keep flow.", sub: "Search every tenant, event, invoice and page without leaving the keyboard." },
      { start: 3.7, end: 9.0, kicker: "03 / Billing & Invoices", title: "Every invoice, one registry.", sub: "Plan distribution, committed usage and collections, reconciled in one view." },
    ],
    fadeOut: [9.5, 10.1],
  },
  css: FILM_CSS,
  mark: FILM_MARK,
});

let billingMax = 0;
let typed = 0;
let navigated = false;

for (let i = 0; i < 606; i++) {
  const t = i / FPS;
  if (i === 48) {
    await page.locator('input[aria-label="Search tenants, events and invoices"]').click();
    await page.waitForTimeout(320);
  }
  if (t >= 1.3 && t <= 2.75) {
    const next = Math.min(7, Math.floor((t - 1.3) / 0.17) + 1);
    if (next !== typed) {
      typed = next;
      await page.evaluate((val) => {
        const input = document.querySelector('input[aria-label="Search tenants, events, invoices and pages"]') as HTMLInputElement | null;
        if (!input) return;
        const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
        setter.call(input, val);
        input.dispatchEvent(new Event("input", { bubbles: true }));
      }, "billing".slice(0, next));
    }
  }
  if (i === 180 && !navigated) {
    navigated = true;
    await page.evaluate(() => {
      const input = document.querySelector('input[aria-label="Search tenants, events and invoices"]') as HTMLInputElement | null;
      if (input) input.focus = () => {};
    });
    await page.keyboard.press("Enter");
    await page.waitForTimeout(1000);
    if (!page.url().endsWith("/billing")) throw new Error(`palette did not navigate: ${page.url()}`);
    billingMax = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
    console.log("billing max", billingMax, "palette still open:", await page.evaluate(() => !!document.querySelector('[role="dialog"][aria-label="Global search"]')));
  }
  const y = t > 3.8 && navigated ? billingMax * easeInOut((t - 3.8) / 5.0) : 0;
  await page.evaluate(({ tt, yy }) => {
    window.scrollTo(0, yy);
    (window as any).__film(tt);
  }, { tt: t, yy: y });
  const shot = await cdp.send("Page.captureScreenshot", { format: "jpeg", quality: 95, captureBeyondViewport: false });
  writeFileSync(`${DIR}/${String(i).padStart(5, "0")}.jpg`, Buffer.from(shot.data, "base64"));
  if (i % 120 === 0) console.log("b", i, "/ 606");
}

await context.close();
await browser.close();
console.log("done");
