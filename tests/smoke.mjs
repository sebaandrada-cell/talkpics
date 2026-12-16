// Smoke test: opens the app and the landing page in the 23 languages and fails
// if the page throws a JavaScript error or the board shows no cards.
// Runs offline: every request outside the local server is blocked.
// Usage: node tests/smoke.mjs   (needs the "playwright" package and Chromium)
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const ROOT = new URL("..", import.meta.url).pathname;
const LANGS = ["es","ca","en","fr","it","pt","de","lv","uk","ru","ne","he","ar","zh-hans","zh-hant","ja","ko","hi","bn","id","ur","tr","vi"];
const TYPES = { ".html":"text/html; charset=utf-8", ".js":"text/javascript", ".mjs":"text/javascript",
  ".json":"application/json", ".webmanifest":"application/manifest+json", ".png":"image/png",
  ".svg":"image/svg+xml", ".jpg":"image/jpeg", ".webp":"image/webp", ".mp4":"video/mp4", ".pdf":"application/pdf" };

const server = http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^\/+/, "");
  try {
    const body = await readFile(join(ROOT, path || "index.html"));
    res.writeHead(200, { "Content-Type": TYPES[extname(path)] || "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;

const browser = await chromium.launch();
const failures = [];

async function check(url, lang, test) {
  const ctx = await browser.newContext({ serviceWorkers: "block", viewport: { width: 390, height: 844 } });
  await ctx.route("**/*", route => route.request().url().startsWith(base) ? route.continue() : route.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(e.message));
  try {
    await page.goto(base + url, { waitUntil: "load" });
    await page.waitForTimeout(500);
    await test(page);
    const dir = await page.evaluate(() => document.documentElement.dir || "ltr");
    if (["he","ar","ur"].includes(lang) !== (dir === "rtl")) errors.push(`dir="${dir}"`);
  } catch (e) { errors.push(e.message.split("\n")[0]); }
  if (errors.length) failures.push(`${url}: ${errors.join(" | ")}`);
  console.log(`${errors.length ? "FAIL" : "ok  "} ${url}`);
  await ctx.close();
}

// A phone 320 px wide must not get a horizontal scrollbar (the editor header used to overflow in most languages).
async function noSideScroll(page, what) {
  await page.setViewportSize({ width: 320, height: 640 });
  await page.waitForTimeout(150);
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  if (extra > 1) throw new Error(`${what} is ${extra}px wider than a 320px screen`);
}

for (const lang of LANGS) {
  await check(`TalkPics.html?lang=${lang}`, lang, async page => {
    await page.waitForFunction(() => document.querySelector("#grid")?.childElementCount > 0, null, { timeout: 10000 });
    if (lang === "es") {
      // Every base card must show a drawing: an image of a single colour is a blank card
      // (v46 drew 🍽️, 🛏️, ▶️ and 🏖️ split in two and "Tengo hambre" and others came out empty).
      const blank = await page.evaluate(async () => {
        const out = [];
        for (const p of state.pics) {
          const im = new Image(); im.src = p.img;
          try { await im.decode(); } catch { out.push(p.name); continue; }
          const c = document.createElement("canvas"); c.width = c.height = 48;
          const x = c.getContext("2d"); x.drawImage(im, 0, 0, 48, 48);
          const d = x.getImageData(0, 0, 48, 48).data; let n = 0;
          for (let i = 4; i < d.length; i += 4) if (Math.abs(d[i]-d[0]) + Math.abs(d[i+1]-d[1]) + Math.abs(d[i+2]-d[2]) > 24) n++;
          if (n < 20) out.push(p.name);
        }
        return out;
      });
      if (blank.length) throw new Error(`blank card images: ${blank.join(", ")}`);
      // Since v49 a new install starts with the ARASAAC pictograms bundled in pictos/ (works offline).
      const noPicto = await page.evaluate(() => state.pics.filter(p => pictoId(p.name) && !(p.basePicto && p.arasaac && p.img.startsWith("data:image/jpeg"))).map(p => p.name));
      if (noPicto.length) throw new Error(`starter cards without their ARASAAC pictogram: ${noPicto.join(", ")}`);
    }
    await page.evaluate(() => { state.mode = "care"; applyBodyClasses(); });
    await noSideScroll(page, "editor mode");
  });
  await check(`index.html?lang=${lang}`, lang, async page => {
    const shown = await page.evaluate(l => document.documentElement.lang === l, lang);
    if (!shown) throw new Error(`html lang is not ${lang}`);
    await noSideScroll(page, "landing page");
  });
}

await browser.close();
server.close();
if (failures.length) { console.error(`\n${failures.length} failed:\n` + failures.join("\n")); process.exit(1); }
console.log(`\nAll ${LANGS.length * 2} pages opened without errors.`);
