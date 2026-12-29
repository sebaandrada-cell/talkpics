// The app in WebKit, the engine of Safari, with an iPhone and an iPad size. It is not a real device: voices, the Home Screen
// icon and VoiceOver still need one. Usage: node tests/webkit.mjs   (ENGINE=chromium to try the script without WebKit)
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import * as pw from "playwright";

const ROOT = new URL("..", import.meta.url).pathname;
const TYPES = { ".html":"text/html; charset=utf-8", ".js":"text/javascript", ".webmanifest":"application/manifest+json", ".png":"image/png", ".webp":"image/webp" };
const server = http.createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)).replace(/^\/+/, "");
  try { const body = await readFile(join(ROOT, path || "index.html")); res.writeHead(200, { "Content-Type": TYPES[extname(path)] || "application/octet-stream" }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}/`;
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const ok = (cond, what) => { if (!cond) throw new Error(what); };
const browser = await pw[process.env.ENGINE || "webkit"].launch();
let failed = 0;

for (const [name, lang] of [["iPhone SE", "es"], ["iPhone 15", "ar"], ["iPad Mini", "en"], ["iPad Pro 11 landscape", "ja"]]) {
  const { defaultBrowserType, ...device } = pw.devices[name];
  const ctx = await browser.newContext(device), page = await ctx.newPage(), errors = [];
  page.on("pageerror", e => errors.push(e.message));
  const ready = async () => { await page.waitForFunction(() => document.querySelector("#grid")?.childElementCount > 0, null, { timeout: 20000 }); };
  const closeSheets = () => page.evaluate(() => document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")));
  const editor = async () => { await closeSheets(); await page.evaluate(() => { state.mode = "care"; applyBodyClasses(); renderCats(); renderBoard(); }); };
  const fits = async what => ok(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth) <= 1, `${what} scrolls sideways`);
  try {
    await page.goto(`${base}TalkPics.html?lang=${lang}`); await ready();
    ok(await page.evaluate(() => state.pics.filter(p => p.arasaac).length) >= 80, "the starter pictograms did not load");
    await page.tap("#welcomeClose"); await fits("child mode");
    await page.locator("#grid .pcard").first().tap(); await page.waitForSelector("#zoom.show"); await page.tap("#closeZoom");
    await editor(); await fits("editor mode");
    ok(await page.locator("#iosWarn").isVisible(), "the Home Screen advice is missing");
    await page.setInputFiles("#fileLib", { name: "a.png", mimeType: "image/png", buffer: PNG });
    await page.waitForSelector("#editScrim.show"); await page.fill("#fName", "Foto"); await page.tap("#savePic"); await page.waitForTimeout(500);
    const n = await page.evaluate(() => state.pics.length);
    await page.reload(); await ready(); await editor();
    ok(await page.evaluate(() => state.pics.some(p => p.name === "Foto" && p.img.startsWith("data:image/jpeg"))), "the photo is lost on reopening");
    await page.tap("#iosWarnGo");
    const [file] = await Promise.all([page.waitForEvent("download"), page.tap("#iosBackup")]);
    const data = await readFile(await file.path()); await page.tap("#iosClose");
    // The icon starts empty: a separate context stands in for it.
    const icon = await browser.newContext(device), p2 = await icon.newPage();
    await p2.goto(`${base}TalkPics.html?lang=${lang}`); await p2.waitForFunction(() => document.querySelector("#grid")?.childElementCount > 0, null, { timeout: 20000 });
    await p2.evaluate(() => { document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")); state.mode = "care"; applyBodyClasses(); });
    await p2.tap("#setBtn"); await p2.setInputFiles("#fileRestore", { name: "copia.json", mimeType: "application/json", buffer: data });
    await p2.waitForFunction(() => document.querySelector("#importBtn").dataset.armed); await p2.tap("#importBtn"); await p2.waitForTimeout(800);
    ok(await p2.evaluate(m => state.pics.length === m && state.pics.some(p => p.name === "Foto"), n), "the backup does not bring the cards over");
    await icon.close();
    await page.tap("#setBtn"); await page.tap("#coreBtn"); await page.waitForFunction(m => state.pics.length === m + 24, n, { timeout: 20000 });
  } catch (e) { errors.push(e.message.split("\n")[0]); }
  if (errors.length) failed++;
  console.log(`${errors.length ? "FAIL" : "ok  "} ${name} (${lang}) ${errors.join(" | ")}`);
  await ctx.close();
}
await browser.close(); server.close();
process.exit(failed ? 1 : 0);
