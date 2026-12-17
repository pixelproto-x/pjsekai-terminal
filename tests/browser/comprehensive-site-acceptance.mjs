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

await record("full-sus-to-svg-renderer", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "zh-TW" });
  await page.goto(base + "/#home", { waitUntil: "domcontentloaded" });
  const rendered = await page.evaluate(async () => {
    const sus = [
      '#TITLE "SUS renderer smoke test"',
      '#ARTIST "Project SEKAI"',
      '#REQUEST "ticks_per_beat 480"',
      '#BPM01: 360',
      '#00008: 01',
      '#00002: 4',
      '#00012: 0012',
      '#00018: 0022',
      '#00112: 0012',
      '#00152: 0012',
      '#00118: 0022',
      '#00158: 0032',
      '#00212: 0052',
      '#00218: 0062',
      '#00312: 0052',
      '#00352: 0032',
      '#00318: 0062',
      '#00358: 0042',
      ''
    ].join('\n');
    const module = await import('https://esm.sh/sekai-sus2img@1.0.0');
    if (typeof module.renderSusToSvg !== 'function') throw new Error('renderSusToSvg export is missing');
    const result = await module.renderSusToSvg({
      sus,
      title: 'SUS renderer smoke test',
      artist: 'Project SEKAI',
      difficulty: 'EXPERT',
      playlevel: '22',
      pixel: 240,
      skin: 'custom01',
      isOfficial: true
    }, { assetOrigin: 'https://raw.githubusercontent.com/watagashi-uni/Uni-PJSK-Viewer-Frontend/a1096b85df8bdae7dee7c9ac4889ad81d78f8ba1/public' });
    return {
      format: result?.format,
      width: result?.width,
      height: result?.height,
      svgLength: result?.svgText?.length || 0,
      svgHead: String(result?.svgText || '').slice(0, 140),
      hasSvgRoot: String(result?.svgText || '').includes('<svg')
    };
  });
  await page.close();
  if (rendered.format !== "svg" || !rendered.hasSvgRoot || rendered.svgLength < 500 ||
      !(rendered.width > 0) || !(rendered.height > 0)) {
    throw new Error("SUS renderer returned invalid output: " + JSON.stringify(rendered));
  }
  return rendered;
});

async function selectStyledOption(page, selector, value) {
  const selectId = selector.replace(/^#/, "");
  const wrapper = page.locator('.styled-select[data-styled-select-for="' + selectId + '"]:visible').first();
  const nativeSelect = wrapper.locator("select").first();
  const optionIndex = await nativeSelect.evaluate((element, wanted) =>
    [...element.options].findIndex(option => option.value === wanted), value);
  if (optionIndex < 0) throw new Error("Missing option " + value + " for " + selector);
  await wrapper.evaluate(root => {
    const trigger = root.querySelector(".styled-select-trigger");
    const trace = [];
    trigger._testTrace = trace;
    for (const type of ["pointerdown", "mousedown", "pointerup", "mouseup"]) {
      trigger.addEventListener(type, event => trace.push({ type, target: event.target.tagName }), true);
    }
    trigger.addEventListener("click", () => trace.push({ type: "target-after", expanded: trigger.getAttribute("aria-expanded") }));
    document.addEventListener("click", event => {
      if (trigger === event.target || trigger.contains(event.target)) trace.push({ type: "document-after", expanded: trigger.getAttribute("aria-expanded") });
    });
  });
  await wrapper.locator(".styled-select-trigger:visible").first().click();
  await page.waitForFunction(id => {
    const root = document.querySelector('.styled-select[data-styled-select-for="' + id + '"]');
    return root?.querySelector(".styled-select-trigger")?.getAttribute("aria-expanded") === "true" &&
      root?.querySelector(".styled-select-menu") && !root.querySelector(".styled-select-menu").hidden;
  }, selectId, { timeout: 5000 }).catch(async error => {
    const inspect = () => wrapper.evaluate(root => {
      const trigger = root.querySelector(".styled-select-trigger");
      const menu = root.querySelector(".styled-select-menu");
      const rect = trigger?.getBoundingClientRect();
      return {
        openClass: root.classList.contains("is-open"),
        expanded: trigger?.getAttribute("aria-expanded"),
        menuHidden: menu?.hidden,
        menuClass: menu?.className,
        triggerDisabled: trigger?.disabled,
        triggerRect: rect ? { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom } : null,
        activeElement: document.activeElement?.outerHTML?.slice(0, 180),
        eventTrace: trigger?._testTrace || []
      };
    }).catch(() => ({ state: "wrapper-unavailable" }));
    const before = await inspect();
    await wrapper.locator(".styled-select-trigger").evaluate(element => element.click()).catch(() => {});
    await page.waitForTimeout(50);
    const afterProgrammaticClick = await inspect();
    throw new Error("Styled select menu did not open for " + selectId + ": " + error.message +
      " before=" + JSON.stringify(before) + " afterProgrammaticClick=" + JSON.stringify(afterProgrammaticClick));
  });
  await wrapper.locator(".styled-select-option:visible").nth(optionIndex).evaluate(option => option.click());
  await page.waitForFunction(({ id, value }) => document.getElementById(id)?.value === value, { id: selectId, value }, { timeout: 5000 }).catch(error => {
    throw new Error("Styled select did not apply " + selectId + "=" + value + ": " + error.message);
  });
}

await record("song-viewer-fetches-and-mounts-regional-sus", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "zh-TW" });
  const chartRequests = [];
  const pageErrors = [];
  const requestFailures = [];
  page.on("pageerror", error => pageErrors.push(error.message));
  page.on("requestfailed", request => requestFailures.push({ url: request.url(), error: request.failure()?.errorText || "" }));
  const sus = [
    '#TITLE "Tell Your World"',
    '#ARTIST "kz"',
    '#REQUEST "ticks_per_beat 480"',
    '#BPM01: 360',
    '#00008: 01',
    '#00002: 4',
    '#00012: 0012',
    '#00018: 0022',
    '#00112: 0012',
    '#00152: 0012',
    '#00118: 0022',
    '#00158: 0032',
    '#00212: 0052',
    '#00218: 0062',
    '#00312: 0052',
    '#00352: 0032',
    '#00318: 0062',
    '#00358: 0042',
    ''
  ].join('\n');
  await page.route("**/api/chart/**", route => {
    const requestUrl = new URL(route.request().url());
    if (requestUrl.hostname !== "pjsekai-player-api.a0983439343.workers.dev") return route.continue();
    chartRequests.push(requestUrl.href);
    return route.fulfill({ status: 200, contentType: "text/plain; charset=utf-8", body: sus });
  });
  await page.goto(base + "/#songs", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => {
    const status = document.querySelector("#songDataStatus")?.textContent || "";
    return status.includes("顯示") || status.includes("載入失敗");
  }, null, { timeout: 30000 });
  await page.locator("#songRegion").evaluate(element => {
    element.value = "jp";
    element.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.locator("#songSearch").fill("Tell Your World");
  const chartButton = page.locator('#songList [data-song-id]').filter({ hasText: "Tell Your World" })
    .locator('[data-action="chart"][data-chart-difficulty="easy"]').first();
  await chartButton.waitFor({ state: "visible", timeout: 30000 });
  await chartButton.click();
  await page.waitForFunction(() => {
    const modal = document.querySelector(".song-chart-modal");
    const content = document.querySelector("#songChartContent");
    const image = content?.querySelector("img");
    return Boolean(modal && !modal.hidden && content && !content.hidden &&
      image && image.naturalWidth > 0 && image.dataset.chartRenderMode === "sus-to-svg-complete-chart");
  }, null, { timeout: 45000 }).catch(async error => {
    const diagnostics = await page.evaluate(() => ({
      modalHidden: document.querySelector(".song-chart-modal")?.hidden ?? null,
      contentHidden: document.querySelector("#songChartContent")?.hidden ?? null,
      loading: document.querySelector("#songChartLoading")?.textContent || "",
      contentText: document.querySelector("#songChartContent")?.textContent?.slice(0, 240) || "",
      images: [...(document.querySelector("#songChartContent")?.querySelectorAll("img") || [])].map(image => ({
        src: image.src.slice(0, 120), width: image.naturalWidth, height: image.naturalHeight,
        mode: image.dataset.chartRenderMode
      }))
    }));
    throw new Error("Chart viewer did not mount the SUS SVG: " + JSON.stringify({
      cause: error.message, diagnostics, chartRequests, pageErrors, requestFailures
    }));
  });
  if (chartRequests.length === 0) throw new Error("Song viewer did not request the regional SUS endpoint");
  const result = await page.evaluate(() => {
    const image = document.querySelector("#songChartContent img");
    return {
      renderMode: image?.dataset.chartRenderMode,
      width: image?.naturalWidth || 0,
      height: image?.naturalHeight || 0,
      source: image?.src?.slice(0, 48) || ""
    };
  });
  await page.close();
  if (!result.width || !result.height || result.renderMode !== "sus-to-svg-complete-chart") {
    throw new Error("Song chart viewer did not mount the rendered SUS SVG: " + JSON.stringify(result));
  }
  return result;
});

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
    await selectStyledOption(page, "#gtRegion", region);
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
  await selectStyledOption(page, "#gtRarity", "rarity_4");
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
  // The local acceptance server runs on 127.0.0.1, while the chart Worker intentionally
  // allows the deployed GitHub Pages origin. Proxy Worker requests from Node using that
  // production Origin, then relax CORS only on the local test response. The separate
  // Practice Engine Validation job checks the real Worker's production CORS header.
  await page.route("https://pjsekai-player-api.a0983439343.workers.dev/**", async route => {
    const request = route.request();
    if (request.method() === "OPTIONS") {
      return route.fulfill({
        status: 204,
        headers: {
          "access-control-allow-origin": "*",
          "access-control-allow-methods": "GET, POST, OPTIONS",
          "access-control-allow-headers": "*"
        }
      });
    }
    try {
      const headers = { ...request.headers(), origin: "https://pixelproto-x.github.io" };
      delete headers.host;
      delete headers["content-length"];
      const upstream = await fetch(request.url(), {
        method: request.method(),
        headers,
        body: ["GET", "HEAD"].includes(request.method()) ? undefined : request.postDataBuffer(),
        signal: AbortSignal.timeout(30000)
      });
      const responseHeaders = {};
      for (const key of ["content-type", "cache-control", "etag"]) {
        const value = upstream.headers.get(key);
        if (value) responseHeaders[key] = value;
      }
      responseHeaders["access-control-allow-origin"] = "*";
      responseHeaders["access-control-allow-methods"] = "GET, POST, OPTIONS";
      responseHeaders["access-control-allow-headers"] = "*";
      return route.fulfill({
        status: upstream.status,
        headers: responseHeaders,
        body: Buffer.from(await upstream.arrayBuffer())
      });
    } catch (error) {
      return route.abort("failed");
    }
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
  await page.waitForFunction(() => document.querySelector("#dojoNoteCount")?.textContent.trim() === "3").catch(error => { throw new Error("chart import: " + error.message); });
  const analysis = {
    notes: await page.locator("#dojoNoteCount").innerText(),
    duration: await page.locator("#dojoDuration").innerText(),
    lanes: await page.locator("#dojoLaneHeatmap .dojo-lane-cell").count(),
    sections: await page.locator("#dojoSections .dojo-section").count()
  };
  assert.equal(analysis.lanes, 12);
  assert.ok(analysis.sections > 0);
  const engine = page.frameLocator("#dojoBrowserEngineFrame");
  await engine.locator("#speed").fill("1.5");
  await engine.locator("#mirror").check();
  const settings = await engine.locator("body").evaluate(() => JSON.parse(localStorage.getItem("pjskDojoSettingsV1") || "null"));
  assert.ok(settings, "practice engine persists settings in its own storage");
  assert.equal(settings.speed, "1.5");
  assert.equal(settings.mirror, true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForSelector("#dojoFile");
  const restoredEngine = page.frameLocator("#dojoBrowserEngineFrame");
  await restoredEngine.locator("#speed").waitFor({ state: "visible", timeout: 30000 });
  const restoredSettings = await restoredEngine.locator("body").evaluate(body => ({
    speed: body.querySelector("#speed").value,
    mirror: body.querySelector("#mirror").checked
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
  await page.waitForFunction(() => document.querySelector("#dojoNoteCount")?.textContent.trim() === "3").catch(error => { throw new Error("chart import after reload: " + error.message); });
  await page.locator("#dojoStart").fill("1");
  await page.locator("#dojoEnd").fill("0.5");
  await page.locator("#dojoApplyRange").click();
  const invalidRange = await page.locator("#dojoRangeStatus").innerText();
  assert.match(invalidRange, /區段 B 必須大於區段 A/);
  await page.locator("#dojoSections .dojo-section").first().click();
  const liveEngine = page.frameLocator("#dojoBrowserEngineFrame");
  await page.waitForFunction(() => {
    const frame = document.querySelector("#dojoBrowserEngineFrame");
    const value = frame?.contentDocument?.querySelector("#status")?.textContent || "";
    return value.startsWith("歌曲資料已載入") || value.includes("歌曲資料載入失敗");
  }, null, { timeout: 90000 });
  const songValues = await liveEngine.locator("#song option").evaluateAll(options =>
    options.map(option => option.value).filter(Boolean)
  );
  let playableSong = false;
  for (const value of songValues) {
    await liveEngine.locator("#song").selectOption(value);
    const choices = await liveEngine.locator("#difficulty option").count();
    const vocals = await liveEngine.locator("#vocal option").count();
    if (choices > 0 && vocals > 0) {
      playableSong = true;
      break;
    }
  }
  assert.ok(playableSong, "embedded practice engine exposes a playable song");
  await liveEngine.locator("#load").click();
  await page.waitForFunction(() => {
    const frame = document.querySelector("#dojoBrowserEngineFrame");
    const value = frame?.contentDocument?.querySelector("#status")?.textContent || "";
    return value.startsWith("準備完成") || value.startsWith("準備失敗：");
  }, null, { timeout: 90000 });
  const enginePreparation = await liveEngine.locator("#status").innerText();
  assert.match(enginePreparation, /準備完成/);
  await liveEngine.locator("#start").click();
  await page.waitForFunction(() => {
    const frame = document.querySelector("#dojoBrowserEngineFrame");
    return frame?.contentDocument?.querySelector("#audio")?.paused === false;
  }, null, { timeout: 10000 });
  await liveEngine.locator("#start").click();
  await page.waitForFunction(() => {
    const frame = document.querySelector("#dojoBrowserEngineFrame");
    return frame?.contentDocument?.querySelector("#audio")?.paused === true;
  }, null, { timeout: 10000 });
  await page.locator("#dojoMetronomeStart").click();
  await page.waitForFunction(() => document.querySelector("#dojoTap")?.disabled === false).catch(error => { throw new Error("metronome enables tap: " + error.message); });
  await page.waitForFunction(() => window.__beepCount >= 1, null, { timeout: 3000 }).catch(error => { throw new Error("first metronome beep: " + error.message); });
  for (let index = 0; index < 15; index++) {
    await page.locator("#dojoTap").click();
    if (index < 14) await page.waitForTimeout(500);
  }
  await page.waitForFunction(() => window.__beepCount >= 16, null, { timeout: 3000 }).catch(error => { throw new Error("metronome tap sounds: " + error.message); });
  await page.locator("#dojoTap").click();
  await page.waitForFunction(() => document.querySelector("#dojoTapCount")?.textContent.trim() === "16 / 16").catch(async error => { const current = await page.locator("#dojoTapCount").textContent().catch(() => "missing"); throw new Error("tap count reaches target: " + error.message + " current=" + current); });
  const offset = await page.evaluate(() => JSON.parse(localStorage.getItem("pjskApOffsetV1")));
  const beeps = await page.evaluate(() => window.__beepCount);
  assert.ok(beeps >= 16);
  assert.ok(Number.isFinite(offset.medianMs));
  assert.match(await page.locator("#dojoOffsetResult").innerText(), /中位數/);
  await page.locator("#epTarget").fill("50000");
  await page.locator("#epCurrent").fill("20000");
  const epModes = {};
  for (const mode of ["solo", "auto", "multi", "cheerful"]) {
    await selectStyledOption(page, "#epMode", mode);
    await page.locator("#epCalculate").click();
    epModes[mode] = await page.locator("#epResult").innerText();
    assert.match(epModes[mode], /單場約/);
  }
  assert.notEqual(epModes.solo, epModes.multi);
  await selectStyledOption(page, "#epBoost", "10");
  await page.locator("#epLife").fill("0");
  await selectStyledOption(page, "#epMode", "cheerful");
  await page.locator("#epCalculate").click();
  const ep = await page.locator("#epResult").innerText();
  assert.match(ep, /還差 30,000 EP/);
  await page.locator("#epNextRecovery").fill("2000-01-01T00:00");
  await page.locator("#epNextRecovery").dispatchEvent("change");
  const countdown = await page.locator("#epStaminaCountdown").innerText();
  assert.match(countdown, /已到達設定的自然回復時間/);
  await page.close();
  return { analysis, settings, restoredSettings, invalidRange, enginePreparation, offset, beeps, epModes, ep, countdown };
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
  await selectStyledOption(page, "#interfaceLanguageSelect", "en");
  await page.waitForFunction(() => document.documentElement.dataset.interfaceLanguage === "en");
  await page.waitForFunction(() => Boolean(window.google?.translate?.TranslateElement), null, { timeout: 30000 });
  const manual = await page.evaluate(() => ({
    preference: localStorage.getItem("pjskInterfaceLanguage"),
    active: document.documentElement.dataset.interfaceLanguage,
    cookie: document.cookie.split("; ").find(item => item.startsWith("googtrans=")) || ""
  }));
  assert.equal(manual.preference, "en");
  assert.equal(manual.active, "en");
  // language.js only ever writes /zh-TW/<language>. Google's own element.js rewrites this cookie once it
  // initializes, sometimes with zh-CN as the source, so the read above races a third-party script.
  // The part that matters for the person is the target language, so the source may be either Chinese variant.
  assert.match(decodeURIComponent(manual.cookie.replace(/^googtrans=/, "")), /^\/zh-(TW|CN)\/en$/, "googtrans cookie mismatch: " + JSON.stringify({
    manual,
    all: (await context.cookies()).filter(item => item.name === "googtrans").map(({ value, domain, path }) => ({ value, domain, path }))
  }));
  await context.close();
  return { automatic, manual, translateWidget };
});

await record("responsive-layout-all-pages-all-orientations", async () => {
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
  const viewports = [
    { name: "phone-portrait", width: 390, height: 844 },
    { name: "phone-landscape", width: 844, height: 390 },
    { name: "tablet-portrait", width: 768, height: 1024 },
    { name: "tablet-landscape", width: 1024, height: 768 }
  ];
  const layouts = [];
  for (const viewport of viewports) {
    await page.setViewportSize({ width: viewport.width, height: viewport.height });
    for (const route of routes) {
      await page.evaluate(value => window.PJSEKAI.go(value), route);
      await page.waitForFunction(value => document.querySelector(".page.active")?.dataset.page === value, route);
      await page.waitForTimeout(100);
      const layout = await page.evaluate(viewportName => {
        const active = document.querySelector(".page.active");
        const viewportWidth = document.documentElement.clientWidth;
        const overflowing = [...(active?.querySelectorAll("*") || [])].map(element => {
          const rect = element.getBoundingClientRect();
          const style = getComputedStyle(element);
          return {
            tag: element.tagName,
            id: element.id,
            className: typeof element.className === "string" ? element.className : "",
            left: Math.round(rect.left * 10) / 10,
            right: Math.round(rect.right * 10) / 10,
            width: Math.round(rect.width * 10) / 10,
            scrollWidth: element.scrollWidth,
            clientWidth: element.clientWidth,
            position: style.position,
            whiteSpace: style.whiteSpace,
            minWidth: style.minWidth
          };
        }).filter(item => item.right > viewportWidth + 1 || item.left < -1 || item.scrollWidth > item.clientWidth + 2)
          .sort((a, b) => b.right - a.right).slice(0, 12);
        return {
          viewportName,
          page: active?.dataset.page,
          viewport: viewportWidth,
          document: document.documentElement.scrollWidth,
          body: document.body.scrollWidth,
          overflowing
        };
      }, viewport.name);
      layouts.push(layout);
    }
  }
  const overflow = layouts.filter(item => item.document > item.viewport + 1 || item.body > item.viewport + 1);
  if (overflow.length) throw new Error("Responsive horizontal overflow: " + JSON.stringify(overflow));
  await page.close();
  return { viewports, pages: routes, checks: layouts.length, layouts };
});

await record("community-remains-hidden-but-retained", async () => {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, locale: "zh-TW" });
  await page.goto(base + "/#home", { waitUntil: "domcontentloaded" });
  const state = await page.evaluate(() => {
    const communityPage = document.querySelector('.page[data-page="community"]');
    const communityTab = document.querySelector('.bottom-bar .tab[data-go="community"]');
    const homeEntry = document.querySelector('.home-explore-community');
    return {
      pageExists: Boolean(communityPage),
      pageHidden: !communityPage || getComputedStyle(communityPage).display === "none",
      tabHidden: !communityTab || getComputedStyle(communityTab).display === "none",
      homeEntryHidden: !homeEntry || getComputedStyle(homeEntry).display === "none",
      hiddenRulePresent: Boolean(document.getElementById("community-hidden-until-needed"))
    };
  });
  assert.equal(state.pageExists, true, "community implementation remains in the document");
  assert.equal(state.pageHidden, true, "community page stays hidden as requested");
  assert.equal(state.tabHidden, true, "community navigation stays hidden");
  assert.equal(state.homeEntryHidden, true, "home community entry stays hidden");
  assert.equal(state.hiddenRulePresent, true, "community visibility rule remains active");
  await page.close();
  return state;
});

await browser.close();
const failed = results.filter(item => item.result !== "passed");
process.stdout.write(JSON.stringify({ results, passed: results.length - failed.length, failed: failed.length }, null, 2));
if (failed.length) process.exitCode = 1;
