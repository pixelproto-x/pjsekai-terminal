import assert from "node:assert/strict";
import { chromium } from "playwright";
import { createGoogleToken } from "../../workers/player-api/test/google-auth-fixture.mjs";

const mockGoogleIdToken = await createGoogleToken("mock-account");

const base = "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
const results = [];

async function record(name, fn) {
  try {
    const detail = await fn();
    results.push({ name, result: "passed", detail });
  } catch (error) {
    results.push({ name, result: "failed", error: error.message });
  }
}

await record("five-region-live-game-database", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: "zh-TW" });
  const pageErrors = [];
  const requestFailures = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => requestFailures.push({ url: request.url(), error: request.failure()?.errorText || "" }));
  await page.goto(base + "/#game-tools", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#gameToolsRoot", { timeout: 30000 });
  await page.waitForFunction(() => {
    const status = document.querySelector("#gtStatus")?.textContent || "";
    return status.includes("載入完成") || status.includes("資料載入失敗");
  }, null, { timeout: 60000 }).catch(async error => {
    const diagnostics = await page.evaluate(() => ({
      activePage: document.querySelector(".page.active")?.dataset.page || "",
      status: document.querySelector("#gtStatus")?.textContent || "missing",
      panel: document.querySelector("#gtPanel")?.innerText?.slice(0, 300) || "missing",
      cards: document.querySelectorAll("#gtPanel .gt-card").length,
      region: document.querySelector("#gtRegion")?.value || "missing"
    }));
    throw new Error(error.message + " " + JSON.stringify({ diagnostics, pageErrors, requestFailures }));
  });
  assert.match(await page.locator("#gtStatus").innerText(), /載入完成/);
  const checked = [];
  for (const region of ["jp", "tw", "en", "kr", "cn"]) {
    process.stderr.write("Loading regional database: " + region + "\n");
    await page.locator("#gtRegion").selectOption(region);
    await page.waitForFunction(value => {
      const status = document.querySelector("#gtStatus")?.textContent || "";
      return document.querySelector("#gtRegion")?.value === value && (status.includes("載入完成") || status.includes("資料載入失敗"));
    }, region, { timeout: 60000 }).catch(async error => {
      const diagnostics = await page.evaluate(() => ({
        status: document.querySelector("#gtStatus")?.textContent || "missing",
        region: document.querySelector("#gtRegion")?.value || "missing",
        cards: document.querySelectorAll("#gtPanel .gt-card").length,
        panel: document.querySelector("#gtPanel")?.innerText?.slice(0, 300) || "missing"
      }));
      throw new Error(region + ": " + error.message + " " + JSON.stringify({ diagnostics, pageErrors, requestFailures }));
    });
    const status = await page.locator("#gtStatus").innerText();
    assert.match(status, /載入完成/, region + " failed to load: " + status);
    process.stderr.write("Loaded regional database: " + region + "\n");
    const countText = await page.locator("#gtPanel .gt-count").first().innerText();
    const count = Number(countText.replace(/[^0-9]/g, ""));
    assert.ok(count > 0, region + " returned no game database entries");
    const stats = status.match(/載入完成 · ([0-9,]+) 張卡片 · ([0-9,]+) 位角色 · ([0-9,]+) 個活動 · ([0-9,]+) 首歌曲/);
    assert.ok(stats, region + " did not report all loaded data bundles");
    assert.ok(stats.slice(1).every(value => Number(value.replace(/,/g, "")) > 0), region + " has an empty core dataset");
    const image = page.locator("#gtPanel .gt-card-image").first();
    await image.scrollIntoViewIfNeeded();
    await page.waitForFunction(() => {
      const item = document.querySelector("#gtPanel .gt-card-image");
      return item && item.complete && item.naturalWidth > 0;
    }, null, { timeout: 30000 });
    const artwork = await image.evaluate(item => ({ src: item.currentSrc, width: item.naturalWidth }));
    checked.push({ region, count, stats: stats.slice(1), artwork, status });
  }
  assert.deepEqual(pageErrors, []);
  await page.close();
  return checked;
});

await record("card-image-loading-fallback-and-collection", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: "zh-TW" });
  await page.goto(base + "/#game-tools", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const status = document.querySelector("#gtStatus")?.textContent || "";
    return status.includes("載入完成") || status.includes("資料載入失敗");
  }, null, { timeout: 120000 });
  assert.match(await page.locator("#gtStatus").innerText(), /載入完成/);
  const images = page.locator("#gtPanel .gt-card-image");
  await images.first().scrollIntoViewIfNeeded();
  await page.waitForFunction(() => {
    const image = document.querySelector("#gtPanel .gt-card-image");
    return image && image.complete;
  }, null, { timeout: 30000 });
  const loaded = await images.evaluateAll(items => items.slice(0, 8).filter(image => image.complete && image.naturalWidth > 0).length);
  assert.ok(loaded > 0, "no live card artwork loaded");
  await page.locator("#gtRarity").selectOption("rarity_4");
  await page.waitForSelector("#gtPanel button[data-training-preview]", { timeout: 30000 });
  await page.route("https://storage.sekai.best/**", route => route.abort());
  await page.route("https://storage.exmeaning.com/**", route => route.fulfill({
    status: 200,
    contentType: "image/svg+xml",
    body: "<svg xmlns=\"http://www.w3.org/2000/svg\" width=\"128\" height=\"128\"><rect width=\"128\" height=\"128\" fill=\"#777\"/></svg>"
  }));
  const card = page.locator("#gtPanel .gt-card").filter({ has: page.locator("button[data-training-preview]") }).first();
  await card.locator("button[data-training-preview]").click();
  const image = card.locator("img.gt-card-image");
  await page.waitForFunction(() => { const element = document.querySelector("#gtPanel .gt-card button[data-training-preview]")?.closest(".gt-card")?.querySelector("img.gt-card-image"); return element?.dataset.trained === "true" && element.dataset.fallbackIndex === "1" && element.complete && element.naturalWidth > 0; }, null, { timeout: 30000 });
  const fallback = await image.evaluate(element => ({ src: element.currentSrc, trained: element.dataset.trained, width: element.naturalWidth }));
  assert.ok(fallback.src.includes("storage.exmeaning.com"));
  await card.locator("button[data-owned]").click();
  await page.locator('#gameToolsRoot [data-tab="collection"]').click();
  const collection = await page.locator("#gtCollectionCount").innerText();
  assert.match(collection, /已持有\s*1\s*\//);
  await page.close();
  return { liveImagesLoaded: loaded, fallback, collection };
});

await record("practice-room-full-interaction", async () => {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: "zh-TW" });
  await page.addInitScript(() => {
    window.__beepCount = 0;
    class FakeAudioContext {
      constructor() { this.startedAt = Date.now(); this.destination = {}; }
      get currentTime() { return (Date.now() - this.startedAt) / 1000; }
      async resume() {}
      createOscillator() { return { frequency: {}, connect() {}, start() { window.__beepCount++; }, stop() {} }; }
      createGain() { return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} }; }
    }
    window.AudioContext = FakeAudioContext;
  });
  await page.goto(base + "/#dojo", { waitUntil: "domcontentloaded" });
  await page.waitForSelector("#dojoFile");
  await page.locator("#dojoFile").setInputFiles({
    name: "acceptance-chart.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify([
      { time: 0, lane: 0, type: "tap" },
      { time: 1, lane: 5, type: "hold" },
      { time: 2, lane: 11, type: "tap" }
    ]))
  });
  await page.waitForFunction(() => document.querySelector("#dojoNoteCount")?.textContent.trim() === "3");
  const analysis = {
    notes: await page.locator("#dojoNoteCount").innerText(),
    duration: await page.locator("#dojoDuration").innerText(),
    lanes: await page.locator("#dojoLaneHeatmap .dojo-lane-cell").count(),
    sections: await page.locator("#dojoSections .dojo-section").count()
  };
  assert.equal(analysis.lanes, 12);
  assert.ok(analysis.sections > 0);
  await page.locator("#dojoSpeed").selectOption("1.5");
  await page.locator("#dojoMirror").check();
  const settings = await page.evaluate(() => JSON.parse(localStorage.getItem("pjskDojoSettingsV1")));
  assert.equal(settings.speed, "1.5");
  assert.equal(settings.mirror, true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#dojoFile");
  const restoredSettings = await page.evaluate(() => ({
    speed: document.querySelector("#dojoSpeed").value,
    mirror: document.querySelector("#dojoMirror").checked
  }));
  assert.deepEqual(restoredSettings, { speed: "1.5", mirror: true });
  await page.locator("#dojoFile").setInputFiles({
    name: "acceptance-chart.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify([
      { time: 0, lane: 0, type: "tap" },
      { time: 1, lane: 5, type: "hold" },
      { time: 2, lane: 11, type: "tap" }
    ]))
  });
  await page.waitForFunction(() => document.querySelector("#dojoNoteCount")?.textContent.trim() === "3");
  await page.locator("#dojoStart").fill("1");
  await page.locator("#dojoEnd").fill("0.5");
  await page.locator("#dojoApplyRange").click();
  const invalidRange = await page.locator("#dojoStatus").innerText();
  assert.match(invalidRange, /結束時間必須大於開始時間/);
  await page.locator("#dojoSections .dojo-section").first().click();
  await page.locator("#dojoPlay").click();
  await page.waitForFunction(() => document.querySelector("#dojoPlay")?.textContent === "暫停練習");
  await page.locator("#dojoPlay").click();
  await page.locator("#dojoStop").click();
  await page.locator("#dojoMetronomeStart").click();
  await page.waitForFunction(() => document.querySelector("#dojoTap")?.disabled === false);
  await page.waitForFunction(() => window.__beepCount >= 1, null, { timeout: 3000 });
  for (let index = 0; index < 15; index++) {
    await page.locator("#dojoTap").click();
    if (index < 14) await page.waitForTimeout(500);
  }
  await page.waitForFunction(() => window.__beepCount >= 16, null, { timeout: 3000 });
  await page.locator("#dojoTap").click();
  await page.waitForFunction(() => document.querySelector("#dojoTapCount")?.textContent.trim() === "16 / 16");
  const offset = await page.evaluate(() => JSON.parse(localStorage.getItem("pjskApOffsetV1")));
  const beeps = await page.evaluate(() => window.__beepCount);
  assert.ok(beeps >= 16);
  assert.ok(Number.isFinite(offset.medianMs));
  assert.match(await page.locator("#dojoOffsetResult").innerText(), /中位數/);
  await page.locator("#epTarget").fill("50000");
  await page.locator("#epCurrent").fill("20000");
  const epModes = {};
  for (const mode of ["solo", "auto", "multi", "cheerful"]) {
    await page.locator("#epMode").selectOption(mode);
    await page.locator("#epCalculate").click();
    epModes[mode] = await page.locator("#epResult").innerText();
    assert.match(epModes[mode], /單場約/);
  }
  assert.notEqual(epModes.solo, epModes.multi);
  await page.locator("#epBoost").selectOption("10");
  await page.locator("#epLife").fill("0");
  await page.locator("#epMode").selectOption("cheerful");
  await page.locator("#epCalculate").click();
  const ep = await page.locator("#epResult").innerText();
  assert.match(ep, /還差 30,000 EP/);
  await page.locator("#epNextRecovery").fill("2000-01-01T00:00");
  await page.locator("#epNextRecovery").dispatchEvent("change");
  const countdown = await page.locator("#epStaminaCountdown").innerText();
  assert.match(countdown, /已到達設定的自然回復時間/);
  await page.close();
  return { analysis, settings, restoredSettings, invalidRange, offset, beeps, epModes, ep, countdown };
});

await record("language-auto-detection-and-manual-switch", async () => {
  const context = await browser.newContext({ locale: "ja-JP", viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  await page.goto(base + "/#settings", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#interfaceLanguageSelect")?.options.length >= 70);
  await page.waitForFunction(() => document.documentElement.dataset.interfaceLanguage === "ja");
  await page.waitForFunction(() => Boolean(window.google?.translate?.TranslateElement), null, { timeout: 30000 });
  const translateWidget = await page.locator("#google_translate_element").evaluate(element => element.childElementCount);
  assert.ok(translateWidget > 0);
  const automatic = {
    selected: await page.locator("#interfaceLanguageSelect").inputValue(),
    active: await page.locator("html").getAttribute("lang"),
    status: await page.locator("#interfaceLanguageStatus").innerText()
  };
  assert.equal(automatic.selected, "auto");
  assert.match(automatic.status, /日本語/);
  await page.locator('.styled-select[data-styled-select-for="interfaceLanguageSelect"] .styled-select-trigger').click();
  await page.locator('.styled-select[data-styled-select-for="interfaceLanguageSelect"] .styled-select-option').filter({ hasText: "English" }).click();
  await page.waitForFunction(() => document.documentElement.dataset.interfaceLanguage === "en");
  await page.waitForFunction(() => Boolean(window.google?.translate?.TranslateElement), null, { timeout: 30000 });
  const manual = await page.evaluate(() => ({
    preference: localStorage.getItem("pjskInterfaceLanguage"),
    active: document.documentElement.dataset.interfaceLanguage,
    cookie: document.cookie.split("; ").find(item => item.startsWith("googtrans=")) || ""
  }));
  assert.equal(manual.preference, "en");
  assert.equal(manual.active, "en");
  assert.ok(manual.cookie.includes("/zh-TW/en"));
  await context.close();
  return { automatic, manual, translateWidget };
});

await record("mobile-layout-all-pages", async () => {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await page.route(/^https:\/\/raw\.githubusercontent\.com\/Sekai-World\//, route => route.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await page.route("https://sekai-world.github.io/**/musics.json", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{ id: 1, title: "Mobile Acceptance Song", publishedAt: Date.now() - 1000 }])
  }));
  await page.route("https://sekai-world.github.io/**/musicDifficulties.json", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify([{ musicId: 1, musicDifficulty: "expert", playLevel: 30 }])
  }));
  await page.route("https://pjsekai-player-api.a0983439343.workers.dev/api/community/feed*", route => route.fulfill({
    status: 200,
    contentType: "application/json",
    body: JSON.stringify({ posts: [], nextCursor: null })
  }));
  await page.goto(base + "/#home", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.PJSEKAI?.go));
  const routes = await page.evaluate(() => [...new Set([...document.querySelectorAll(".page[data-page]")].map(page => page.dataset.page))]);
  const layouts = [];
  for (const route of routes) {
    await page.evaluate(value => window.PJSEKAI.go(value), route);
    await page.waitForFunction(value => document.querySelector(".page.active")?.dataset.page === value, route);
    await page.waitForTimeout(100);
    const layout = await page.evaluate(() => ({
      page: document.querySelector(".page.active")?.dataset.page,
      viewport: document.documentElement.clientWidth,
      document: document.documentElement.scrollWidth,
      body: document.body.scrollWidth
    }));
    layouts.push(layout);
  }
  const overflow = layouts.filter(item => item.document > item.viewport + 1 || item.body > item.viewport + 1);
  assert.deepEqual(overflow, []);
  await page.close();
  return layouts;
});

await record("community-authenticated-ui-interactions", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "zh-TW" });
  await page.addInitScript(token => {
    sessionStorage.setItem("pjskGoogleIdToken", token);
    sessionStorage.setItem("pjskGoogleIdTokenExpiresAt", String(Date.now() + 3600000));
  }, mockGoogleIdToken);
  let posts = [{
    id: 7,
    nickname: "測試玩家",
    category: "general",
    content: "原有社群動態",
    created_at: new Date().toISOString(),
    comment_count: 0,
    like_count: 0,
    likedByMe: false,
    isMine: false
  }];
  let comments = [];
  const actions = [];
  const requestLog = [];
  const routeLog = [];
  page.on("request", request => {
    if (request.url().includes("pjsekai-player-api.a0983439343.workers.dev")) requestLog.push({ method: request.method(), url: request.url() });
  });
  await page.route("https://accounts.google.com/gsi/client", route => route.fulfill({
    status: 200,
    contentType: "application/javascript",
    body: "window.google={accounts:{id:{initialize(){},prompt(){},disableAutoSelect(){}}}};"
  }));
  await page.route("**/api/account/data", async route => {
    const method = route.request().method();
    if (method === "GET") return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ accountSub: "mock-account", data: {}, updatedAt: "2026-12-05T00:00:00.000Z" })
    });
    if (method === "PUT") return route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ updatedAt: "2026-12-05T00:00:01.000Z" })
    });
    return route.fulfill({ status: 405, contentType: "application/json", body: JSON.stringify({ error: "METHOD_NOT_ALLOWED" }) });
  });
  page.on("dialog", async dialog => {
    if (dialog.type() === "prompt") await dialog.accept("測試檢舉原因");
    else await dialog.accept();
  });
  await page.route("**/api/community/**", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const method = request.method();
    const path = url.pathname;
    routeLog.push({ method, path });
    const json = (body, status = 200) => route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
    if (path === "/api/community/feed" && method === "GET") return json({ posts, nextCursor: null });
    if (path === "/api/community/posts" && method === "POST") {
      actions.push("post");
      const payload = request.postDataJSON();
      posts.unshift({ id: 8, nickname: payload.nickname, category: payload.category, content: payload.content, created_at: new Date().toISOString(), comment_count: 0, like_count: 0, likedByMe: false, isMine: true });
      return json({ created: true, id: 8 }, 201);
    }
    if (path === "/api/community/posts/8/like" && method === "POST") { actions.push("like"); return json({ liked: true }); }
    if (path === "/api/community/posts/8/comments" && method === "GET") return json({ comments });
    if (path === "/api/community/posts/8/comments" && method === "POST") {
      actions.push("comment");
      const payload = request.postDataJSON();
      comments.push({ id: 9, nickname: payload.nickname, content: payload.content, created_at: new Date().toISOString(), isMine: true });
      return json({ created: true, id: 9 }, 201);
    }
    if (path === "/api/community/reports" && method === "POST") { actions.push("report"); return json({ reported: true, hidden: false }, 201); }
    if (path === "/api/community/posts/8" && method === "DELETE") {
      actions.push("delete");
      posts = posts.filter(post => post.id !== 8);
      return json({ deleted: true });
    }
    return json({ error: "UNEXPECTED_TEST_REQUEST", path, method }, 500);
  });
  await page.goto(base + "/#community", { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".community-post");
  await page.waitForTimeout(150);
  assert.equal(await page.locator("#communityPublishButton").isEnabled(), true);
  await page.locator("#communityNickname").fill("測試帳號");
  await page.locator("#communityContent").fill("完整社群操作測試");
  const createResponsePromise = page.waitForResponse(response => new URL(response.url()).pathname === "/api/community/posts" && response.request().method() === "POST");
  await page.locator("#communityPublishButton").click();
  const createResponse = await createResponsePromise.catch(error => { throw new Error(error.message + " " + JSON.stringify({ requestLog, routeLog })); });
  assert.equal(createResponse.status(), 201, await createResponse.text());
  await page.waitForFunction(() => document.querySelector("#communityComposeStatus")?.textContent.includes("動態已發布"));
  await page.waitForSelector('.community-post[data-post-id="8"]');
  const post = page.locator('.community-post[data-post-id="8"]');
  await post.locator(".community-action").filter({ hasText: "讚" }).click();
  await page.waitForFunction(() => document.querySelector('.community-post[data-post-id="8"] .community-action')?.textContent.includes("已讚"));
  await post.locator(".community-action").filter({ hasText: "留言" }).click();
  await post.locator(".community-comment-form textarea").fill("測試留言內容");
  await post.locator(".community-comment-form button[type=submit]").click();
  await page.waitForSelector(".community-comment");
  await post.locator(".community-action").filter({ hasText: "檢舉" }).click();
  await post.locator(".community-action.danger").click();
  await page.waitForFunction(() => !document.querySelector('.community-post[data-post-id="8"]'));
  const status = await page.locator("#communityComposeStatus").innerText();
  assert.deepEqual(actions, ["post", "like", "comment", "report", "delete"]);
  assert.equal(comments.length, 1);
  await page.close();
  return { actions, status, requestLog, routeLog };
});

await browser.close();
const failed = results.filter(item => item.result !== "passed");
process.stdout.write(JSON.stringify({ results, passed: results.length - failed.length, failed: failed.length }, null, 2));
if (failed.length) process.exitCode = 1;
