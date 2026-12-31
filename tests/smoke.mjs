// Smoke test: opens the app and the landing page in the 26 languages and fails
// if the page throws a JavaScript error or the board shows no cards.
// Runs offline: every request outside the local server is blocked.
// Usage: node tests/smoke.mjs   (needs the "playwright" package and Chromium)
import http from "node:http";
import { readFile } from "node:fs/promises";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright";

const ROOT = new URL("..", import.meta.url).pathname;
const LANGS = ["es","ca","en","fr","it","pt","de","lv","uk","ru","ne","he","ar","zh-hans","zh-hant","ja","ko","hi","bn","id","ur","tr","vi","nb","da","sv"];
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

const browser = await chromium.launch({ args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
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

// Guide for families: Spanish or English text, pictures present, and every card it mentions exists in the app with that name.
for (const [lang, shown] of [["es","es"],["en","en"],["fr","en"]]) {
  await check(`guia.html?lang=${lang}`, shown, async page => {
    const r = await page.evaluate(() => ({
      visible: [...document.querySelectorAll("article")].filter(a => !a.hidden).map(a => a.id).join(),
      broken: [...document.querySelectorAll("article:not([hidden]) img")].filter(i => !i.naturalWidth).length,
      cards: [...document.querySelectorAll("article:not([hidden]) .tile")].map(t => t.textContent.trim()) }));
    if (r.visible !== shown) throw new Error(`shows "${r.visible}", not ${shown}`);
    if (r.broken) throw new Error(`${r.broken} pictures do not load`);
    await noSideScroll(page, "guide");
    await page.goto(`${base}TalkPics.html?lang=${shown}`, { waitUntil: "load" });
    await page.waitForFunction(() => document.querySelector("#grid")?.childElementCount > 0, null, { timeout: 10000 });
    const names = await page.evaluate(() => state.pics.map(p => dispName(p)));
    const missing = r.cards.filter(c => !names.includes(c));
    if (!r.cards.length || missing.length) throw new Error(`cards not in the app: ${missing}`);
  });
}

// Editor actions (v53). Opening the pages did not catch these: each one lost or mixed up a family's cards.
const PNG = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==", "base64");
const ok = (cond, what) => { if (!cond) throw new Error(what); };
async function action(name, run) {
  await check(`TalkPics.html?lang=es#${name}`, "es", async page => {
    const ready = () => page.waitForFunction(() => document.querySelector("#grid")?.childElementCount > 0, null, { timeout: 10000 });
    const editor = () => page.evaluate(() => { document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")); state.mode = "care"; applyBodyClasses(); renderCats(); renderBoard(); });
    await ready(); await editor();
    await run(page, async () => { await page.reload({ waitUntil: "load" }); await ready(); await editor(); });
  });
}
const badge = page => page.evaluate(() => dirty && document.querySelector("#shareBar .lbl").textContent.includes("•"));
const count = page => page.evaluate(() => state.pics.length);

await action("reminder", async (page, reopen) => {
  ok(!(await badge(page)), "a new install already asks for a backup");
  await page.locator("#grid .edit").first().click();
  await page.click("#savePic");
  ok(await badge(page), "no reminder after a change");
  await page.waitForTimeout(200); await reopen();
  ok(await badge(page), "the backup reminder is lost when the app is reopened");
  await page.evaluate(() => applyLang());
  ok(await badge(page), "the backup reminder is lost when the language changes");
  await page.click("#setBtn");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#exportBtn")]);
  ok(file.suggestedFilename().endsWith(".json"), "no .json backup");
  ok(!(await badge(page)), "the .json backup does not clear the reminder");
  await page.waitForTimeout(200); await reopen();
  ok(!(await badge(page)), "the reminder comes back after a backup");
});

await action("recording", async page => {
  await page.locator("#grid .edit").first().click();
  await page.click("#recBtn"); await page.waitForSelector("#recBtn.recording");
  await page.waitForTimeout(400); await page.click("#editCancel"); await page.waitForTimeout(500);
  ok(await page.evaluate(() => pending === null), "a cancelled recording waits for the next card");
  await page.locator("#grid .edit").nth(1).click();
  await page.click("#recBtn"); await page.waitForSelector("#recBtn.recording");
  await page.waitForTimeout(400); await page.click("#recBtn");
  await page.waitForFunction(() => pending?.audio?.startsWith("data:audio"), null, { timeout: 5000 });
  await page.click("#savePic"); await page.waitForTimeout(200);
  ok(await page.evaluate(() => state.pics.filter(p => p.audio).length) === 1, "the recording is not on exactly one card");
});

await action("delete", async page => {
  const n = await count(page), edit = i => page.locator("#grid .edit").nth(i).click();
  await edit(0); await page.click("#delPic");
  ok(await count(page) === n, "one tap deletes a card");
  await page.click("#editCancel"); await edit(1); await page.click("#delPic");
  ok(await count(page) === n, "the confirmation is carried over to another card");
  await page.click("#delPic"); await page.waitForTimeout(200);
  ok(await count(page) === n - 1, "two taps do not delete the card");
});

await action("photos", async page => {
  const n = await count(page);
  const cat = await page.evaluate(() => { const c = state.cats[2].id; state.curCat = c; renderCats(); renderBoard(); return c; });
  await page.setInputFiles("#fileLib", ["a", "b", "c"].map(x => ({ name: x + ".png", mimeType: "image/png", buffer: PNG })));
  await page.waitForFunction(m => state.pics.length === m, n + 2, { timeout: 5000 });
  await page.fill("#fName", "Foto"); await page.click("#savePic"); await page.waitForTimeout(200);
  const cats = await page.evaluate(m => state.pics.slice(m).map(p => p.cat), n);
  ok(cats.length === 3 && cats.every(c => c === cat), `photos went to ${cats} instead of ${cat}`);
});

await action("restore", async page => {
  const evil = `<img src=x onerror="window.hacked=1">`;
  const data = await page.evaluate(() => JSON.parse(JSON.stringify({ pics: state.pics, cats: state.cats, settings: state.settings })));
  data.cats[0].dot = evil; data.pics.forEach(p => { p.img = `data:image/png;base64,x')">${evil}`; });
  await page.click("#setBtn");
  await page.setInputFiles("#fileRestore", { name: "x.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(data)) });
  await page.waitForFunction(() => document.querySelector("#importBtn").dataset.armed);
  await page.click("#importBtn"); await page.waitForTimeout(600);
  ok(await page.evaluate(() => state.cats[0].dot.includes("onerror")), "the test backup was not restored");
  ok(await page.evaluate(() => !window.hacked && !document.querySelector("#cats img, #grid img")), "a .json backup can run code");
});

// v68: eight faults found in the review of 31 Dec 2026. None lost photos; each left a family stuck or told them something untrue.
await action("v68-backup-remote", async page => {
  // A tampered backup must not make the app ask another server for a picture or a sound.
  const n = await count(page);
  for (const bad of [{ img: "https://example.com/a.png" }, { img: "data:image/png;base64,AA", audio: "https://example.com/a.mp3" }]) {
    await page.evaluate(() => document.querySelector("#setBtn").click());
    await page.setInputFiles("#fileRestore", { name: "x.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ pics: [{ id: "x1", name: "Hola", cat: "comida", ...bad }] })) });
    await page.waitForTimeout(300);
    ok(await page.evaluate(() => !document.querySelector("#importBtn").dataset.armed) && await count(page) === n, "a backup that points outside the device is accepted");
  }
});

await action("v68-rename", async page => {
  const shown = (l, name) => page.evaluate(([l, name]) => { state.settings.lang = l; applyLang(); renderBoard(); return dispName(state.pics.find(p => p.basePicto === name || p.name === name)); }, [l, name]);
  const id = await page.evaluate(() => state.pics.find(p => p.name === "Agua").id);
  const rename = async (l, field, text) => {
    await page.evaluate(([l, id]) => { state.settings.lang = l; applyLang(); openEdit(state.pics.find(p => p.id === id)); }, [l, id]);
    await page.fill(field, text); await page.click("#savePic"); await page.waitForTimeout(200);
    return page.evaluate(id => dispName(state.pics.find(p => p.id === id)), id);
  };
  ok(await rename("en", "#fName", "Juice") === "Juice", "in English, renaming a starter card in the first field changes nothing");
  ok(await rename("en", "#fNameEn", "Squash") === "Squash", "the English name field no longer wins");
  ok(await rename("ca", "#fName", "Suc") === "Suc", "in Catalan, renaming a starter card in the first field changes nothing");
  ok(await rename("es", "#fName", "Zumo") === "Zumo" && await page.evaluate(id => state.pics.find(p => p.id === id).nameEn, id) === "Squash", "renaming in Spanish touched the English name");
  // A → Z follows the name on screen, not the Spanish one underneath.
  const names = await page.evaluate(() => { state.settings.lang = "en"; applyLang(); state.curCat = null; document.querySelector("#sortSel").value = "alpha"; renderCats(); renderBoard();
    return [...document.querySelectorAll("#grid .pcard")].map(e => e.querySelector(".name").textContent.replace("🔊", "").trim()); });
  ok(names.length > 5 && names.every((x, i) => !i || names[i - 1].localeCompare(x, "en") <= 0), `A → Z is not in order in English: ${names.slice(0, 6)}`);
  await page.evaluate(() => { state.settings.lang = "es"; applyLang(); });
});

await action("v68-unreadable-photo", async page => {
  const n = await count(page), junk = { name: "IMG_0001.heic", mimeType: "image/heic", buffer: Buffer.from("not a picture") };
  const hint = () => page.evaluate(() => document.querySelector("#hint").classList.contains("show") && document.querySelector("#hint").textContent === t("hReadFail"));
  await page.setInputFiles("#fileLib", junk);
  await page.waitForFunction(() => document.querySelector("#hint").classList.contains("show"), null, { timeout: 5000 }).catch(() => {});
  ok(await hint(), "a photo that cannot be read fails without a word");
  ok(await page.evaluate(() => !document.querySelector("#editScrim").classList.contains("show") && document.querySelector("#fileLib").value === ""), "an unreadable photo leaves the editor open or the picker stuck");
  await page.setInputFiles("#fileLib", [junk, { name: "a.png", mimeType: "image/png", buffer: PNG }, { name: "b.png", mimeType: "image/png", buffer: PNG }]);
  await page.waitForFunction(m => state.pics.length === m, n + 1, { timeout: 5000 });
  await page.fill("#fName", "Foto"); await page.click("#savePic"); await page.waitForTimeout(200);
  ok(await count(page) === n + 2, "the good photos next to an unreadable one are not added");
});

await action("v68-silent-recording", async page => {
  // A recording this device cannot play (made on another phone) must fall back to the device voice, and a phrase must go on.
  const said = await page.evaluate(async () => { const calls = [];
    speechSynthesis.speak = u => { calls.push(u.text); setTimeout(() => { u.onstart && u.onstart(); u.onend && u.onend(); }, 30); };
    const p = state.pics.find(x => x.name === "Agua"), q = state.pics.find(x => x.id !== p.id && !x.audio);
    p.audio = "data:audio/webm;base64,AAAAAAAA"; let ended = false;
    sayCard(p, null, () => { ended = true; }); await new Promise(r => setTimeout(r, 1500));
    const one = { calls: calls.slice(), ended }; calls.length = 0;
    sayItems([p, q]); await new Promise(r => setTimeout(r, 2000));
    return { one, phrase: calls.slice(), want: [dispName(p), dispName(q)] }; });
  ok(said.one.ended && said.one.calls.join() === said.want[0], "a recording that cannot be played leaves the card silent");
  ok(said.phrase.join() === said.want.join(), `a phrase stops at a recording that cannot be played: ${said.phrase}`);
});

await action("v68-share-cancelled", async page => {
  await page.locator("#grid .edit").first().click(); await page.click("#savePic"); await page.waitForTimeout(200);
  ok(await badge(page), "no reminder after a change");
  await page.evaluate(() => { window.dl = 0; downloadHtml = () => { window.dl++; };
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true });
    Object.defineProperty(navigator, "share", { value: () => Promise.reject(new DOMException("cancelled", "AbortError")), configurable: true }); });
  await page.evaluate(() => doShare(true)); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.dl === 0), "closing the share menu downloads the file anyway");
  ok(await badge(page), "closing the share menu counts as a backup made");
  await page.evaluate(() => Object.defineProperty(navigator, "share", { value: () => Promise.reject(new DOMException("no", "NotAllowedError")), configurable: true }));
  await page.evaluate(() => doShare(true)); await page.waitForTimeout(300);
  ok(await page.evaluate(() => window.dl === 1) && !(await badge(page)), "no download when sharing is not possible");
});

await action("v68-back-to-copy", async (page, reopen) => {
  // A family on v53 with emojis updates, gets ARASAAC, and goes back to the copy from before the update. It must stay that way.
  await page.evaluate(async () => { await setPictoStyle("emoji"); const s = state.settings; delete s.pictoStyle; delete s.pictoV54; delete s.pictoV56; delete s.pictoNote; s.appVer = "talkpics-v53"; await save(); });
  await reopen(); await page.waitForTimeout(600);
  const picto = () => page.evaluate(() => state.pics.filter(p => p.basePicto).length);
  ok(await picto() > 50, "the test install did not move to ARASAAC on update");
  await page.evaluate(() => document.querySelector("#setBtn").click()); await page.waitForTimeout(300);
  await page.evaluate(() => document.querySelector("#snapRestore").click()); await page.waitForTimeout(200);
  await page.evaluate(() => document.querySelector("#snapRestore").click()); await page.waitForTimeout(800);
  ok(await picto() === 0, "going back to the copy did not bring the old cards");
  await reopen(); await page.waitForTimeout(600);
  ok(await picto() === 0, "after going back to the copy, reopening the app changes the cards again");
});

// Persistent storage (v55): Firefox shows a permission prompt, and it used to cover the welcome sheet on the first visit.
// `persist` is counted, not answered, so this checks when the app asks and not what the browser decides.
const spy = ({ firefox }) => {
  window.asked = 0;
  StorageManager.prototype.persist = async () => { window.asked++; return false; };
  if (firefox) Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:140.0) Gecko/20100101 Firefox/140.0" });
};
const asked = page => page.evaluate(() => window.asked);
const addPhoto = async page => {
  await page.setInputFiles("#fileLib", { name: "a.png", mimeType: "image/png", buffer: PNG });
  await page.waitForSelector("#editScrim.show");
  await page.fill("#fName", "Foto"); await page.click("#savePic"); await page.waitForTimeout(300);
};
const reload = async page => {
  await page.reload({ waitUntil: "load" });
  await page.waitForFunction(() => document.querySelector("#grid")?.childElementCount > 0, null, { timeout: 10000 });
  await page.waitForTimeout(300);
};
const holdPadlock = async page => {
  await page.evaluate(() => document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")));
  await page.hover("#lockBtn"); await page.mouse.down();
  await page.waitForFunction(() => state.mode === "care", null, { timeout: 5000 }); await page.mouse.up();
};

await action("storage-photo", async page => {
  await page.addInitScript(spy, { firefox: true }); await reload(page);
  ok(await asked(page) === 0, "asks for storage as soon as a new install opens");
  await holdPadlock(page);
  ok(await asked(page) === 0, "asks for storage in the editor before there is any photo");
  await page.locator("#grid .edit").first().click(); await page.click("#savePic"); await page.waitForTimeout(200);
  ok(await asked(page) === 0, "asks for storage after a change without a photo or recording");
  await page.evaluate(async () => { await setPictoStyle("emoji"); await save(); });
  ok(await asked(page) === 0, "takes the starter emojis for family photos");
  await addPhoto(page);
  ok(await asked(page) === 1, "does not ask for storage when the first photo is saved");
  await addPhoto(page);
  ok(await asked(page) === 1, "asks for storage twice in the same visit");
});

await action("storage-recording", async page => {
  await page.addInitScript(spy, { firefox: true }); await reload(page); await holdPadlock(page);
  await page.locator("#grid .edit").first().click();
  await page.click("#recBtn"); await page.waitForSelector("#recBtn.recording");
  await page.waitForTimeout(400); await page.click("#recBtn");
  await page.waitForFunction(() => pending?.audio?.startsWith("data:audio"), null, { timeout: 5000 });
  await page.click("#savePic"); await page.waitForTimeout(300);
  ok(await asked(page) === 1, "does not ask for storage when the first recording is saved");
});

await action("storage-existing", async page => {
  await addPhoto(page); // a family that already had photos
  await page.addInitScript(spy, { firefox: true }); await reload(page);
  ok(await asked(page) === 0, "Firefox asks for storage on opening, in front of the child");
  await page.evaluate(() => document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")));
  await page.locator("#grid .pcard").first().click(); await page.waitForTimeout(300);
  ok(await asked(page) === 0, "Firefox asks for storage when the child taps a card");
  await reload(page); await holdPadlock(page); await page.waitForTimeout(200);
  ok(await asked(page) === 1, "a family with photos is not asked on entering the editor");
});

await action("storage-silent", async page => {
  await page.addInitScript(spy, { firefox: false }); await reload(page);
  ok(await asked(page) === 0, "a new install without photos asks for storage");
  await page.evaluate(() => { state.mode = "care"; applyBodyClasses(); renderBoard(); document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")); });
  await addPhoto(page); await reload(page);
  ok(await asked(page) === 1, "browsers without a prompt no longer protect existing photos on opening");
});

await check("index.html?lang=es#storage", "es", async page => {
  await page.addInitScript(spy, { firefox: true }); await page.reload({ waitUntil: "load" }); await page.waitForTimeout(300);
  ok(await asked(page) === 0, "the landing page asks for storage");
});

// Sentences without the big picture (v58): off by default, and then one tap per card is enough.
await action("sentence-stay", async page => {
  await page.evaluate(() => { document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")); state.mode = "child"; state.settings.strip = true; applyBodyClasses(); renderBoard(); renderStrip(); });
  const cards = page.locator("#grid .pcard .img"), zoom = () => page.evaluate(() => document.querySelector("#zoom").classList.contains("show")), strip = () => page.evaluate(() => state.strip.length);
  await cards.nth(0).click(); ok(await zoom() && await strip() === 1, "with the setting off, a card no longer opens large");
  await page.click("#closeZoom"); await page.click("#clearStrip");
  await page.evaluate(() => { state.mode = "care"; applyBodyClasses(); renderBoard(); });
  await page.click("#setBtn"); await page.click("#swStay"); await page.click("#setClose");
  await page.evaluate(() => { state.mode = "child"; applyBodyClasses(); renderBoard(); window.said = []; sayCard = p => said.push(p.name); });
  for (let i = 0; i < 6; i++) await cards.nth(i).click({ timeout: 2000 });
  ok(!(await zoom()) && await strip() === 6, "cards still open large or are not added to the sentence");
  ok(await page.evaluate(() => said.join() === state.strip.map(p => p.name).join()), "each card is not said once when tapped");
  ok(await page.evaluate(() => { const b = document.querySelector("#stripItems").getBoundingClientRect(), c = document.querySelector("#stripItems").children[5].getBoundingClientRect(); return c.left >= b.left - 1 && c.right <= b.right + 1; }), "the last card added is out of sight in the strip");
  await page.locator("#stripItems .thumb").nth(5).click(); ok(await zoom(), "a card in the sentence does not open large");
  await page.click("#closeZoom");
  await page.evaluate(() => { state.settings.strip = false; applyBodyClasses(); });
  await cards.nth(0).click(); ok(await zoom(), "with sentences off, cards do not open large");
  const miss = await page.evaluate(() => LANG_CODES.flatMap(l => Object.keys(STAY_STR.es).filter(k => !(STAY_STR[l] || {})[k]).map(k => l + ":" + k)));
  ok(!miss.length, `missing texts: ${miss.join(", ")}`);
});

// v62: every category in sight on a phone, and the five fixes that came with it.
await action("categories-v62", async (page, reopen) => {
  const child = () => page.evaluate(() => { state.mode = "child"; applyBodyClasses(); renderCats(); renderBoard(); });
  const twins = await page.evaluate(() => { const ids = state.pics.filter(p => p.arasaac).map(p => p.img); return ids.length - new Set(ids).size; });
  ok(twins === 0, `${twins} starter cards share a picture with another one`);
  // editor: a tap on the card opens its form, not the big picture
  await page.locator("#grid .pcard .img").first().click();
  ok(await page.evaluate(() => document.querySelector("#editScrim").classList.contains("show") && !document.querySelector("#zoom").classList.contains("show")), "tapping a card in the editor does not open its form");
  await page.evaluate(() => document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")));
  // a category always opens at the top
  await child();
  await page.evaluate(() => { document.querySelector("main").scrollTop = 300; });
  await page.locator("#cats .cat").nth(4).click();
  ok(await page.evaluate(() => document.querySelector("main").scrollTop === 0), "a category opens half way down");
  // all the categories in sight, no word cut in two, in every language, upright and sideways
  const problems = () => page.evaluate(async langs => {
    const out = [];
    for (const l of langs) {
      state.settings.lang = l; applyLang(); renderCats();
      const nav = document.querySelector("#cats").getBoundingClientRect();
      for (const c of document.querySelectorAll("#cats .cat")) {
        const r = c.getBoundingClientRect();
        if (r.left < -1 || r.right > innerWidth + 1 || r.bottom > Math.min(nav.bottom, innerHeight) + 1 || c.scrollWidth > c.clientWidth + 1 || c.scrollHeight > c.clientHeight + 1) out.push(`${l}: ${c.textContent}`);
      }
    }
    return out;
  }, LANGS);
  for (const size of [{ width: 390, height: 844 }, { width: 320, height: 568 }, { width: 844, height: 390 }, { width: 667, height: 375 }]) {
    await page.setViewportSize(size);
    const bad = await problems();
    ok(!bad.length, `${size.width}x${size.height}: ${bad.slice(0, 4).join(", ")}`);
    ok(await page.evaluate(() => { const m = document.querySelector("main").getBoundingClientRect(), c = document.querySelector(".pcard").getBoundingClientRect(); return c.top >= m.top && c.bottom <= m.bottom; }), `${size.width}x${size.height}: not one whole card fits`);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  // a family that already had the app keeps its single row and all its cards; the editor offers the change once
  const cards = await count(page);
  await page.evaluate(async () => { state.settings.lang = "es"; delete state.settings.catgrid; state.settings.appVer = "talkpics-v61"; await save(); });
  await reopen();
  ok(await count(page) === cards, "updating changed the number of cards");
  ok(await page.evaluate(() => !document.body.classList.contains("catgrid") && getComputedStyle(document.querySelector("#cats")).display === "flex"), "an existing family got the new layout without asking");
  ok(await page.locator("#catWarn").isVisible(), "the editor does not offer the new layout");
  await page.click("#catWarnGo");
  ok(await page.evaluate(() => document.body.classList.contains("catgrid")), "the offer does not switch it on");
  await page.waitForTimeout(400); // the save to IndexedDB
  await reopen();
  ok(await page.evaluate(() => document.body.classList.contains("catgrid") && document.querySelector("#catWarn").classList.contains("hidden")), "the choice is lost when the app reopens");
});

// Core words pack (v57): optional, only adds, works from the bundled pictograms and can be taken out again.
await action("core-words", async page => {
  const snap = () => page.evaluate(() => JSON.stringify([state.cats.filter(c => c.id !== "basicas"), state.pics.filter(p => p.pack !== "basicas")]));
  const press = async id => { await page.click("#setBtn"); await page.click(id); };
  const before = await snap(), n = await count(page);
  ok(!(await page.evaluate(() => state.cats.some(c => c.id === "basicas") || state.pics.some(p => p.pack))), "the pack is there before anyone asks for it");
  await press("#coreBtn"); await page.waitForFunction(m => state.pics.length === m + 24, n, { timeout: 10000 });
  ok(await snap() === before, "adding the pack changes the family's cards");
  const bad = await page.evaluate(() => { const own = { id: "x", name: "Abrir" };
    return [...LANG_CODES.filter(l => l !== "es").flatMap(l => state.pics.filter(p => p.pack).filter(p => !dispNameIn(p, l) || !BASIC_NAMES[l].includes(dispNameIn(p, l))).map(p => l + ":" + p.name)),
      ...LANG_CODES.filter(l => dispNameIn(own, l) !== "Abrir").map(l => l + ": a family card is translated"),
      ...LANG_CODES.flatMap(l => Object.keys(BASIC_STR.es).filter(k => !(k in I18N[l])).map(k => l + ":" + k)),
      ...state.pics.filter(p => p.pack && !(p.arasaac && p.basePicto && p.img.startsWith("data:image/jpeg"))).map(p => "picto " + p.name)]; });
  ok(!bad.length, `core words: ${bad.join(", ")}`);
  ok(!(await page.evaluate(() => hasOwnMedia())), "the pack is taken for family photos");
  await press("#coreBtn"); await page.waitForTimeout(300);
  ok(await count(page) === n + 24, "pressing twice duplicates the pack");
  await page.evaluate(async () => { state.pics.find(p => p.name === "Yo").audio = "data:audio/webm;base64,AAAA"; await save(); });
  await press("#coreDel"); ok(await count(page) === n + 24, "one tap removes the pack");
  await page.click("#coreDel"); await page.waitForTimeout(300);
  ok(await count(page) === n + 1 && await page.evaluate(() => state.pics.some(p => p.name === "Yo" && p.audio)), "a recorded card is removed with the pack");
  await page.evaluate(async () => { delete state.pics.find(p => p.name === "Yo").audio; await save(); });
  await page.click("#setClose"); await press("#coreDel"); await page.click("#coreDel"); await page.waitForTimeout(300);
  ok(await count(page) === n && await snap() === before && !(await page.evaluate(() => state.cats.some(c => c.id === "basicas"))), "removing the pack does not leave everything as it was");
});
// iPhone and iPad in the browser (v59): the advice to use the Home Screen icon, with a backup first when there is something to carry over.
const asIPhone = ({ installed }) => {
  Object.defineProperty(navigator, "userAgent", { get: () => "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.5 Mobile/15E148 Safari/604.1" });
  Object.defineProperty(navigator, "standalone", { get: () => installed });
};
await action("iphone-advice", async page => {
  const shown = id => page.locator(id).isVisible();
  ok(!(await shown("#iosWarn")), "the iPhone advice shows on other devices");
  await page.addInitScript(asIPhone, { installed: false }); await reload(page);
  await page.evaluate(() => document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")));
  ok(!(await shown("#iosWarn")), "the iPhone advice shows in child mode");
  await holdPadlock(page); ok(await shown("#iosWarn"), "no advice on an iPhone");
  await page.click("#iosWarnGo");
  ok(!(await shown("#iosBackup")) && !(await shown("#iosLast")), "a new install is told to make a backup");
  await page.click("#iosClose"); await addPhoto(page); await page.click("#iosWarnGo");
  ok(await shown("#iosLast") && (await page.textContent("#iosLast")).includes(await page.evaluate(() => t("restore"))), "no step to bring the cards over");
  const [file] = await Promise.all([page.waitForEvent("download"), page.click("#iosBackup")]);
  ok(file.suggestedFilename().endsWith(".json"), "the button does not make a backup");
  await page.waitForTimeout(200); await reload(page); await holdPadlock(page); await page.click("#iosWarnGo");
  ok(await shown("#iosLast"), "after the backup, the step to bring the cards over is missing");
  await page.keyboard.press("Escape"); ok(!(await shown("#iosScrim")), "Escape does not close the steps");
  for (const l of LANGS) {
    await page.evaluate(x => { state.settings.lang = x; applyLang(); }, l); await noSideScroll(page, "iPhone advice " + l);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("#iosWarnClose"); await page.waitForTimeout(200); await reload(page); await holdPadlock(page);
  ok(!(await shown("#iosWarn")), "the advice comes back after closing it");
  const miss = await page.evaluate(() => LANG_CODES.flatMap(l => Object.keys(IOS_STR.es).filter(k => !(IOS_STR[l] || {})[k]).map(k => l + ":" + k).concat(IOS_STR[l].iosRestore.includes("{r}") ? [] : [l + ":{r}"])));
  ok(!miss.length, `missing texts: ${miss.join(", ")}`);
});
await action("iphone-installed", async page => {
  await page.addInitScript(asIPhone, { installed: true }); await reload(page); await holdPadlock(page);
  ok(!(await page.locator("#iosWarn").isVisible()), "the advice shows inside the installed app");
});

// v64: pictograms saved on the device. Nothing is fetched until the family asks; then the search works with no internet.
await action("offline-search", async page => {
  const asked = []; page.on("request", r => { if (r.url().includes("/buscar/")) asked.push(r.url()); });
  await reload(page);
  await page.evaluate(() => document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")));
  await holdPadlock(page); await page.click("#setBtn"); await page.waitForTimeout(200);
  ok(!asked.length, "the pictograms download without being asked for");
  ok(await page.locator("#findGet").isVisible() && !(await page.locator("#findDel").isVisible()), "wrong buttons before downloading");
  // A download that fails leaves nothing behind.
  await page.route("**/buscar/pictos.bin", r => r.fulfill({ status: 200, body: "corto" }));
  await page.click("#findGet"); await page.waitForFunction(() => document.querySelector("#findMsg").textContent === t("fndFail"));
  ok(!(await page.evaluate(() => caches.has(FIND_CACHE))), "a failed download stays in the cache");
  await page.unroute("**/buscar/pictos.bin");
  await page.click("#findGet"); await page.waitForFunction(() => document.querySelector("#findMsg").textContent === t("fndDone"), null, { timeout: 30000 });
  await reload(page); // it is still there after closing the app
  const find = (l, q) => page.evaluate(async ([l, q]) => (await findLocal(q, l)).map(x => x.name), [l, q]);
  for (const [l, q, want] of [["es","manzanas","manzana"],["es","MAMA","mamá"],["fr","ecole","école"],["hi","पानी","पानी"],["uk","вода","вода"],["ja","りんご","りんご"],["ar","ماء","ماء"],["zh-hans","水","水"],["vi","nước","nước"]]) {
    const got = await find(l, q); ok(got.length && got[0].toLowerCase().includes(want), `${l} "${q}" gives ${got.slice(0, 5).join(", ") || "nothing"}`);
  }
  ok(!(await find("es", "xqzt")).length, "a made-up word gives results");
  const bad = await page.evaluate(async () => {
    const d = await findLoad(), out = [];
    if (d.ids.length !== FIND_N || d.len.length !== FIND_N || d.skin.length !== FIND_N || new Set(d.ids).size !== FIND_N) out.push("ids/len/skin");
    for (const l of LANG_CODES) { if ((d.n[l] || []).length !== FIND_N) out.push("names " + l); const miss = Object.keys(FIND_STR.es).filter(k => k !== "fndMt" && (!FIND_STR[l][k] || /[{](n|mb)[}]/.test(I18N[l][k]))); if (miss.length) out.push(l + ":" + miss); }
    for (const i of [0, 700, FIND_N - 1]) { const im = new Image(); im.src = findSrc(i); await im.decode(); if (Math.max(im.naturalWidth, im.naturalHeight) !== 400) out.push("image " + i); }
    return out;
  });
  ok(!bad.length, bad.join("; "));
  // From the search sheet to a card, with everything outside blocked.
  await holdPadlock(page); await page.evaluate(() => openArasaac());
  await page.fill("#araQuery", "manzana"); await page.click("#araGo"); await page.waitForSelector("#araResults button img");
  await page.waitForTimeout(600); ok(!(await page.textContent("#araStatus")).trim(), "an error shows although there are results");
  await page.click("#araResults button"); await page.waitForSelector("#editScrim.show");
  await page.evaluate(() => { document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")); });
  await page.click("#setBtn"); await page.waitForSelector("#findDel:visible");
  for (const l of LANGS) { await page.evaluate(x => { state.settings.lang = x; applyLang(); }, l); await noSideScroll(page, "offline search " + l); }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("#findDel"); ok(await page.evaluate(() => caches.has(FIND_CACHE)), "one tap removes the pictograms");
  await page.click("#findDel"); await page.waitForSelector("#findGet:visible");
  ok(!(await page.evaluate(() => caches.has(FIND_CACHE))), "the pictograms are not removed");
});

// v65: cards always in view, schedule timer, "not today" and sharing the sentence. All off until switched on in Settings.
await action("v65", async page => {
  await page.evaluate(() => { state.mode = "child"; applyBodyClasses(); renderBoard(); });
  const shown = sel => page.locator(sel).isVisible();
  ok(!(await shown("#urgbar")) && !(await shown("#shareStrip")), "the new row or the share button shows on a new install");
  ok(await page.evaluate(() => !state.settings.urg && !state.settings.schedtimer && !state.settings.schedno && !state.settings.stripShare), "a v65 option is on by default");
  const miss = await page.evaluate(() => LANG_CODES.flatMap(l => Object.keys(V65_STR.es).filter(k => !V65_STR[l] || !V65_STR[l][k] || I18N[l][k] !== V65_STR[l][k]).map(k => l + ":" + k)));
  ok(!miss.length, "v65 texts missing: " + miss.join(", "));
  // Cards always in view: four by default, the same in every category, and a tap says the card.
  await holdPadlock(page); await page.click("#setBtn"); await page.click("#swUrg");
  ok((await page.evaluate(() => urgCards().map(p => p.name).join())) === "No,Ayuda,Baño,Me duele", "the row does not start with No, Ayuda, Baño and Me duele");
  const rows = n => page.waitForFunction(n => document.querySelectorAll("#urgList .srow").length === n, n, { timeout: 3000 }).then(() => true, () => false);
  await page.locator("#urgList .srow").first().locator("button.danger").click();
  ok(await rows(3), "a card is not removed from the row");
  await page.click("#urgAddBtn"); await page.locator("#urgPickGrid button").first().click();
  ok(await rows(4) && await page.locator("#urgList .srow").count() === 4 && await page.locator("#urgAddBtn").isDisabled(), "the row takes more or fewer than 4 cards");
  await page.evaluate(() => { document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show")); state.mode = "child"; applyBodyClasses(); renderCats(); renderBoard(); });
  const names = () => page.locator("#urgbar .ucard").evaluateAll(a => a.map(e => e.getAttribute("aria-label")).join());
  const before = await names(); ok(before.startsWith("Ayuda,Baño,Me duele,"), "wrong cards in the row: " + before);
  await page.locator("nav .cat").nth(3).click(); ok(await names() === before, "the row changes with the category");
  await page.locator("#urgbar .ucard").first().click();
  ok(await page.evaluate(() => lastSaid && lastSaid.p && lastSaid.p.name === "Ayuda"), "a tap on the row does not say the card");
  await page.evaluate(() => closeZoom()).catch(() => {});
  await reload(page); ok(await names() === before, "the row is lost on reopening");
  // Schedule: timer and "not today".
  await page.evaluate(async () => { document.querySelectorAll(".scrim.show").forEach(e => e.classList.remove("show"));
    Object.assign(state.settings, { sched: true, schedSteps: state.pics.slice(0, 3).map(p => p.id), schedIdx: 0 }); await save(); applyBodyClasses(); });
  await page.click("#schedBtn");
  ok(!(await shown("#schedTimer")), "the timer shows without being switched on");
  await page.evaluate(async () => { state.mode = "care"; state.settings.schedall = true; applyBodyClasses(); renderSched(); });
  ok(await page.locator("#schedSteps .srow button").count() === 9, "the editor shows the not-today button without being switched on");
  await page.evaluate(async () => { state.settings.schedtimer = true; state.settings.schedno = true; await save(); renderSched(); });
  const saved = () => page.waitForTimeout(250);
  await page.locator("#schedSteps .srow").nth(1).locator("button").first().click(); await saved();
  ok(await page.evaluate(() => JSON.stringify(state.settings.schedNo)) === "[false,true,false]", "the step is not marked as not today");
  await page.locator("#schedSteps .srow").nth(1).locator("button").nth(1).click(); await saved(); // move it up: the mark goes with its step
  ok(await page.evaluate(() => JSON.stringify(state.settings.schedNo) + state.settings.schedSteps.indexOf(state.pics[1].id)) === "[true,false,false]0", "the mark does not move with its step");
  await page.evaluate(() => { state.mode = "child"; applyBodyClasses(); renderSched(); });
  ok(await page.locator(".schedSlot.now .schedCard.no .notag").isVisible() && (await page.getAttribute(".schedSlot.now .schedCard", "aria-label")).includes("Hoy no"), "the step is not shown or named as not today");
  await page.click(".schedSlot.now .schedCard"); ok(await page.evaluate(() => lastSaid.text === "Hoy no. " + dispName(state.pics[1])), "a not-today step is not said as such");
  await page.locator("#timerChips .tchip").nth(2).click();
  ok(await shown("#timerPie") && /^[45]:\d\d$/.test(await page.textContent("#timerOut")) && !(await shown("#timerChips")), "the timer does not start");
  await page.evaluate(() => { timerEnd = Date.now() + 200; }); await page.waitForFunction(() => timerUp && document.querySelector("#timerOut").textContent === t("timerUp"));
  await page.locator("#timerChips .tchip").first().click(); await page.click("#timerStop");
  ok(await shown("#timerChips") && !(await shown("#timerPie")), "the timer does not stop");
  await page.evaluate(() => document.querySelector("#schedClose").click());
  // Share the sentence: a picture with every card, and the ARASAAC credit when there are pictograms.
  await page.evaluate(async () => { state.settings.strip = true; state.settings.stripShare = true; await save(); applyBodyClasses(); state.strip = state.pics.slice(0, 6); renderStrip();
    window.__shared = null; navigator.canShare = () => true; navigator.share = async d => { window.__shared = { n: d.files.length, type: d.files[0].type, size: d.files[0].size, text: d.text }; }; });
  ok(await shown("#shareStrip"), "the share button does not show");
  const size = await page.evaluate(async () => { const a = await stripCanvas(state.strip), b = await stripCanvas(state.strip.map(p => ({ ...p, arasaac: false }))); return [a.width, a.height, b.height]; });
  ok(size[0] === 1320 && size[1] > size[2] && size[2] === 600, "wrong picture size " + size);
  await page.click("#shareStrip"); await page.waitForFunction(() => window.__shared);
  const sh = await page.evaluate(() => window.__shared);
  ok(sh.n === 1 && sh.type === "image/png" && sh.size > 5000 && sh.text.split(" ").length >= 6, "wrong share " + JSON.stringify(sh));
  await page.evaluate(() => { navigator.canShare = undefined; });
  const [dl] = await Promise.all([page.waitForEvent("download"), page.click("#shareStrip")]);
  ok(dl.suggestedFilename() === "talkpics.png", "no download where sharing files is not possible");
  // Everything on, every language, on the narrowest phone.
  await page.evaluate(() => { state.mode = "care"; applyBodyClasses(); renderBoard(); document.querySelector("#schedBtn").click(); });
  for (const l of LANGS) { await page.evaluate(x => { state.settings.lang = x; applyLang(); renderBoard(); renderSched(); }, l); await noSideScroll(page, "v65 " + l); }
  await page.setViewportSize({ width: 390, height: 844 });
});

// Every bundled pictogram the app can ask for must be in the service worker's list, or it is missing offline.
{
  const sw = await readFile(join(ROOT, "sw.js"), "utf8"), app = await readFile(join(ROOT, "TalkPics.html"), "utf8");
  const listed = new Set(JSON.parse(sw.match(/const PICTOS = (\[[\d,]+\])/)[1]));
  const used = [...Object.values(JSON.parse(app.match(/const PICTO_IDS=(\{.*?\});/)[1])), ...JSON.parse(app.match(/const BASIC_PACK=(\[.*?\]);/)[1]).map(c => c[1])];
  const miss = used.filter(id => !listed.has(id));
  // v66: a new block of texts must not reuse a key that already means something else (v65 replaced the help of "Share the app").
  const v65 = app.split("\n").find(l => l.startsWith("const V65_STR=")), rest = app.replace(v65, "");
  const twice = Object.keys(JSON.parse(v65.slice("const V65_STR=".length, -1)).es).filter(k => new RegExp(`[{,\\s]"?${k}"?\\s*:`).test(rest));
  if (twice.length) failures.push(`V65_STR reuses existing text keys: ${twice}`);
  if (miss.length) failures.push(`sw.js does not cache pictos: ${miss}`);
  // v68: the guide, the privacy policy and the terms must open offline even if nobody visited them before.
  const off = ["guia.html", "privacy.html", "terms.html"].filter(p => !sw.includes(`"${p}"`));
  if (off.length) failures.push(`sw.js does not keep for offline: ${off}`);
}

await browser.close();
server.close();
if (failures.length) { console.error(`\n${failures.length} failed:\n` + failures.join("\n")); process.exit(1); }
console.log(`\nAll ${LANGS.length * 2} pages opened and the editor actions work.`);
