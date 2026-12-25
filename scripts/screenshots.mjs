// Refresh the README gallery from a running copy of the site.
//
// 1. In one terminal: npm run dev
// 2. In another:      npm run screenshots
//
// Needs Playwright's Chromium once: npx playwright install chromium
// Set SAKINAH_URL to point at a different copy (default: http://127.0.0.1:3000).
//
// Note: docs/screenshots/banner.jpg is composed separately from the desktop
// and phone home screenshots; this script refreshes the gallery images only.

import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import path from "node:path";

const BASE = (process.env.SAKINAH_URL || "http://127.0.0.1:3000").replace(/\/$/, "");
const OUT = path.resolve("docs/screenshots");

const SHOT_CSS = `
  ::-webkit-scrollbar { display: none !important; }
  html { scrollbar-width: none !important; }
  *, *::before, *::after { transition: none !important; animation: none !important; }
  .reveal { opacity: 1 !important; transform: none !important; }
`;

async function prepare(page) {
  await page.evaluate((css) => {
    if (document.getElementById("shot-mode")) return;
    const style = document.createElement("style");
    style.id = "shot-mode";
    style.textContent = css;
    document.head.appendChild(style);
    document.querySelectorAll(".reveal").forEach((node) => node.classList.add("is-visible"));
  }, SHOT_CSS);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(300);
}

async function open(page, route) {
  await page.goto(`${BASE}${route}`, { waitUntil: "networkidle" });
  await prepare(page);
}

async function scrollTo(page, selector, offset = 92) {
  await page.evaluate(
    ({ selector, offset }) => {
      const element = document.querySelector(selector);
      if (!element) return;
      window.scrollTo({
        top: element.getBoundingClientRect().top + window.scrollY - offset,
        behavior: "instant",
      });
    },
    { selector, offset }
  );
  await page.waitForTimeout(300);
}

async function selectSlot(page) {
  await page.locator('.chip:has(input[name="area"][value="east"])').click();
  await page.locator(".chip--day").nth(2).click();
  await page.locator('.chip:has(input[name="time"][value="15:00"])').click();
  await page.locator('.segment:has(input[name="duration"][value="30"])').click();
  await page.waitForTimeout(200);
  return page.locator('input[name="day"]:checked').inputValue();
}

async function shot(page, name, options = {}) {
  await page.screenshot({ path: path.join(OUT, name), type: "jpeg", quality: 86, ...options });
  console.log(`saved docs/screenshots/${name}`);
}

const browser = await chromium.launch();

try {
  await mkdir(OUT, { recursive: true });

  // ---------- Desktop ----------
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const page = await desktop.newPage();

  await open(page, "/");
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "desktop-home.jpg");

  const day = await selectSlot(page);
  await scrollTo(page, ".booking", 92);
  await shot(page, "desktop-booking.jpg");

  await open(page, "/");
  await scrollTo(page, "#real", 80);
  await shot(page, "desktop-honest.jpg");

  await page.setViewportSize({ width: 1440, height: 840 });
  await open(page, "/partner");
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "desktop-partner.jpg");

  await page.setViewportSize({ width: 1440, height: 1420 });
  await open(page, `/thank-you?area=east&day=${encodeURIComponent(day)}&start=15%3A00&duration=30`);
  await page.evaluate(() => window.scrollTo(0, 0));
  await shot(page, "desktop-thankyou.jpg");
  await desktop.close();

  // ---------- Phone ----------
  const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const small = await phone.newPage();

  await open(small, "/");
  await small.evaluate(() => window.scrollTo(0, 0));
  await shot(small, "phone-home.jpg", { quality: 88 });

  const phoneDay = await selectSlot(small);
  await scrollTo(small, ".booking", 78);
  await shot(small, "phone-booking.jpg", { quality: 88 });
  await scrollTo(small, ".ticket", 84);
  await shot(small, "phone-ticket.jpg", { quality: 88 });

  await open(small, "/partner");
  await small.evaluate(() => window.scrollTo(0, 0));
  await shot(small, "phone-partner.jpg", { quality: 88 });

  await open(small, `/thank-you?area=east&day=${encodeURIComponent(phoneDay)}&start=15%3A00&duration=30`);
  await small.evaluate(() => window.scrollTo(0, 0));
  await shot(small, "phone-thankyou.jpg", { quality: 88 });
  await phone.close();
} finally {
  await browser.close();
}
