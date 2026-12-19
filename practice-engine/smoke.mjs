import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"]
});
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
const chartApiPrefix = "https://pjsekai-player-api.a0983439343.workers.dev/api/chart/";
const chartProbeUrl = chartApiPrefix + "jp/1/easy";
const chartProbe = await fetch(chartProbeUrl, {
  headers: { Origin: "https://pixelproto-x.github.io" },
  signal: AbortSignal.timeout(30000)
});
const chartProbeText = await chartProbe.text();
const workerCorsOrigin = chartProbe.headers.get("access-control-allow-origin");
if (!chartProbe.ok || !/#BPM[0-9A-Z]{2}:/i.test(chartProbeText)) {
  throw new Error("Direct Worker chart probe failed: HTTP " + chartProbe.status +
    " · " + chartProbeText.slice(0, 300));
}
if (workerCorsOrigin !== "*" && workerCorsOrigin !== "https://pixelproto-x.github.io") {
  throw new Error("Production GitHub Pages origin is not allowed by chart Worker CORS: " +
    String(workerCorsOrigin));
}


const pageErrors = [];
const consoleErrors = [];
const networkFailures = [];
const audioResponses = [];
page.on("console", message => { if (message.type() === "error") consoleErrors.push(message.text()); });
page.on("response", response => {
  if (response.url().includes("storage.sekai.best/sekai-") &&
      response.url().includes("/music/long/")) {
    audioResponses.push({ url: response.url(), status: response.status() });
  }
});
await page.route(chartApiPrefix + "**", async route => {
  const request = route.request();
  if (request.method() === "OPTIONS") {
    await route.fulfill({
      status: 204,
      headers: {
        "access-control-allow-origin": "*",
        "access-control-allow-methods": "GET, OPTIONS",
        "access-control-allow-headers": "*"
      }
    });
    return;
  }
  const upstream = await fetch(request.url(), {
    headers: { Origin: "https://pixelproto-x.github.io" },
    signal: AbortSignal.timeout(30000)
  });
  const body = await upstream.text();
  await route.fulfill({
    status: upstream.status,
    headers: {
      "access-control-allow-origin": "*",
      "access-control-allow-methods": "GET, OPTIONS",
      "content-type": upstream.headers.get("content-type") || "text/plain; charset=utf-8",
      "cache-control": "no-store"
    },
    body
  });
});

page.on("pageerror", error => pageErrors.push(error.message));
page.on("requestfailed", request => networkFailures.push(
  request.url() + " :: " + (request.failure()?.errorText || "request failed")
));

try {
  await page.goto("http://127.0.0.1:4173/practice-engine/?test=1", {
    waitUntil: "domcontentloaded"
  });
  await page.waitForSelector("#region");
  try {
    await page.waitForFunction(() => {
      const status = document.querySelector("#status")?.textContent || "";
      return status.includes("歌曲資料已載入") || status.includes("歌曲資料載入失敗");
    }, null, { timeout: 30000 });
  } catch (error) {
    const initialStatus = await page.locator("#status").textContent().catch(() => "status element missing");
    throw new Error("Initial catalogue did not settle: " + initialStatus +
      "\\nPage errors: " + pageErrors.join("\\n") +
      "\\nConsole errors: " + consoleErrors.join("\\n") +
      "\\nNetwork failures: " + networkFailures.join("\\n"));
  }

  let status = await page.locator("#status").textContent();
  if (!status?.includes("歌曲資料已載入")) {
    throw new Error("Regional catalogue failed: " + status + "\n" + networkFailures.join("\n"));
  }

  await page.selectOption("#region", "jp");
  await page.waitForFunction(() => {
    const status = document.querySelector("#status")?.textContent || "";
    return status.includes("歌曲資料已載入") || status.includes("歌曲資料載入失敗");
  }, null, { timeout: 90000 });
  status = await page.locator("#status").textContent();
  if (!status?.includes("歌曲資料已載入")) {
    throw new Error("JP catalogue failed: " + status + "\n" + networkFailures.join("\n"));
  }

  await page.fill("#search", "Tell Your World");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("#song option")].some(option =>
      option.textContent.includes("Tell Your World")
    )
  );
  const songValue = await page.locator("#song option").filter({
    hasText: "Tell Your World"
  }).first().getAttribute("value");
  if (!songValue) throw new Error("Tell Your World was not found in the JP catalogue");
  await page.selectOption("#song", songValue);
  await page.waitForFunction(() =>
    [...document.querySelectorAll("#difficulty option")].some(option =>
      option.value === "easy"
    )
  );
  await page.selectOption("#difficulty", "easy");
  const vocal = await page.locator("#vocal option").first().getAttribute("value");
  if (!vocal) throw new Error("No vocal asset bundle found for Tell Your World");
  await page.selectOption("#vocal", vocal);

  await page.click("#load");
  await page.waitForFunction(() => {
    const value = document.querySelector("#status")?.textContent || "";
    return value.includes("準備完成") || value.includes("準備失敗") ||
      value.includes("HTTP") || value.includes("無法") || value.includes("錯誤");
  }, null, { timeout: 120000 });
  status = await page.locator("#status").textContent();
  if (!status?.includes("準備完成")) {
    throw new Error("Song preparation failed: " + status + "\n" + networkFailures.join("\n"));
  }

  // Verify the embedded, ready-made Moesekai MikuMikuWorld-style renderer with a real chart.
  const previewResourceResponses = [];
  page.on("response", response => {
    if (response.url().includes("storage.pjsk.moe") &&
        (response.url().includes("/music/music_score/") ||
         response.url().includes("/music/long/"))) {
      previewResourceResponses.push({ url: response.url(), status: response.status() });
    }
  });
  await page.click("#mmwToggle");
  await page.waitForFunction(() => {
    const frame = document.querySelector("#mmwPreview");
    return frame && frame.src.includes("pjsk.moe/zh-tw/chart-preview/") &&
      !frame.hidden;
  }, null, { timeout: 10000 });
  const previewFrame = await page.waitForEvent("frameattached", {
    predicate: frame => frame.url().includes("pjsk.moe/zh-tw/chart-preview/")
  }).catch(() => page.frames().find(frame =>
    frame.url().includes("pjsk.moe/zh-tw/chart-preview/")
  ));
  const activePreviewFrame = previewFrame || page.frames().find(frame =>
    frame.url().includes("pjsk.moe/zh-tw/chart-preview/")
  );
  if (!activePreviewFrame) {
    throw new Error("Moesekai 3D preview iframe did not load. Check frame embedding/CSP.");
  }
  await activePreviewFrame.waitForFunction(() => {
    const canvas = document.querySelector("canvas");
    return Boolean(canvas && canvas.width > 300 && canvas.height > 150);
  }, null, { timeout: 120000 });
  await page.waitForFunction(() => {
    const frame = document.querySelector("#mmwPreview");
    return frame && frame.contentWindow;
  }, null, { timeout: 10000 });
  await page.waitForTimeout(1500);
  const chartResponse = previewResourceResponses.find(item =>
    item.url.includes("/music/music_score/") && item.status === 200
  );
  const bgmResponse = previewResourceResponses.find(item =>
    item.url.includes("/music/long/") && item.status === 200
  );
  if (!chartResponse || !bgmResponse) {
    throw new Error("Moesekai preview did not fetch its real SUS and BGM assets: " +
      JSON.stringify(previewResourceResponses));
  }
  await page.click("#mmwToggle");
  if (!await page.locator("#stage").isVisible()) {
    throw new Error("Returning from the 3D preview did not restore the playable practice canvas");
  }

  const prepared = await page.evaluate(() => ({
    loaded: window.__PJSK_TEST__?.loaded(),
    audioReady: window.__PJSK_TEST__?.audioReady(),
    notes: window.__PJSK_TEST__?.notes() || [],
    offset: window.__PJSK_TEST__?.offset() || 0
  }));
  if (!prepared.loaded || !prepared.audioReady || !prepared.notes.length) {
    throw new Error("Invalid prepared state: " + JSON.stringify({
      loaded: prepared.loaded,
      audioReady: prepared.audioReady,
      notes: prepared.notes.length
    }));
  }

  const renderStats = await page.evaluate(() => window.__PJSK_TEST__.renderStats());
  if (!renderStats.totalNotes || renderStats.visibleCandidates >= renderStats.totalNotes) {
    throw new Error("Renderer did not cull off-screen notes: " + JSON.stringify(renderStats));
  }

  await page.check("#mirror");
  await page.check("#sudden");
  await page.check("#hidden");
  await page.fill("#speed", "8.5");
  const optionState = await page.evaluate(() => window.__PJSK_TEST__.settings());
  if (!optionState.mirror || !optionState.sudden || !optionState.hidden || optionState.speed !== 8.5) {
    throw new Error("Mirror/Sudden/Hidden/speed controls failed: " + JSON.stringify(optionState));
  }
  const storedSettings = await page.evaluate(() => window.__PJSK_TEST__.storage());
  const storedValue = storedSettings.value ? JSON.parse(storedSettings.value) : null;
  if (!storedValue || storedValue.speed !== "8.5" || storedValue.mirror !== true) {
    throw new Error("Practice settings did not persist: " + JSON.stringify({ storedSettings, storedValue }));
  }
  await page.uncheck("#mirror");
  await page.uncheck("#sudden");
  await page.uncheck("#hidden");
  await page.fill("#loopA", "0.5");
  await page.fill("#loopB", "1.5");
  await page.click("#loopToggle");
  const loopState = await page.evaluate(() => window.__PJSK_TEST__.settings().loop);
  if (!loopState.enabled || loopState.a !== 0.5 || loopState.b !== 1.5) {
    throw new Error("A–B loop controls failed: " + JSON.stringify(loopState));
  }
  await page.click("#start");
  await page.waitForFunction(() => !document.querySelector("#audio")?.paused, null, { timeout: 10000 });
  await page.evaluate(() => { document.querySelector("#audio").currentTime = 1.7; });
  await page.waitForFunction(() => document.querySelector("#audio").currentTime < 1.2, null, { timeout: 5000 });
  await page.evaluate(() => window.__PJSK_TEST__.stop());
  await page.click("#clearLoop");

  if (!await page.locator("#fullscreen").isVisible() || !await page.locator("#localAudio").isVisible()) {
    throw new Error("Fullscreen or local-audio control is missing");
  }
  await page.click("#fullscreen");
  await page.waitForFunction(() => Boolean(document.fullscreenElement), null, { timeout: 5000 });
  await page.click("#fullscreen");
  await page.waitForFunction(() => !document.fullscreenElement, null, { timeout: 5000 });

  const sampleRate = 8000;
  const dataBytes = sampleRate * 2 * 2;
  const wav = Buffer.alloc(44 + dataBytes);
  wav.write("RIFF", 0);
  wav.writeUInt32LE(36 + dataBytes, 4);
  wav.write("WAVE", 8);
  wav.write("fmt ", 12);
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(1, 20);
  wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(sampleRate, 24);
  wav.writeUInt32LE(sampleRate * 2, 28);
  wav.writeUInt16LE(2, 32);
  wav.writeUInt16LE(16, 34);
  wav.write("data", 36);
  wav.writeUInt32LE(dataBytes, 40);
  await page.locator("#localAudio").setInputFiles({
    name: "practice-local.wav",
    mimeType: "audio/wav",
    buffer: wav
  });
  await page.waitForFunction(() => {
    const value = document.querySelector("#status")?.textContent || "";
    return value.includes("本機音源已載入") || value.includes("音源切換失敗");
  }, null, { timeout: 30000 });
  const localAudioState = await page.evaluate(() => ({
    status: document.querySelector("#status")?.textContent || "",
    ready: window.__PJSK_TEST__.audioReady()
  }));
  if (!localAudioState.status.includes("本機音源已載入") || !localAudioState.ready) {
    throw new Error("Local audio did not decode: " + JSON.stringify(localAudioState));
  }
  await page.locator("#localAudio").setInputFiles([]);
  await page.waitForFunction(() =>
    (document.querySelector("#status")?.textContent || "").includes("官方音源已載入"),
    null, { timeout: 120000 }
  );

  const target = prepared.notes.find(note => note.timeMs > Math.max(2500, -prepared.offset + 1000) && !note.processed);
  if (!target) throw new Error("No upcoming tap note was available for the pointer test");

  await page.click("#start");
  await page.waitForFunction(() => {
    const audio = document.querySelector("#audio");
    return audio && !audio.paused;
  }, null, { timeout: 10000 });

  const mediaTime = Math.max(0, (target.timeMs + prepared.offset - 40) / 1000);
  await page.evaluate(async value => {
    const audio = document.querySelector("#audio");
    audio.playbackRate = 0.1;
    audio.currentTime = value;
    if (audio.paused) await audio.play();
  }, mediaTime);
  await page.waitForFunction(({ timeMs, offset }) =>
    document.querySelector("#audio").currentTime * 1000 - offset >= timeMs - 35,
    { timeMs: target.timeMs, offset: prepared.offset }, { timeout: 5000 }
  );

  await page.evaluate(() => {
    const rect = document.querySelector("#stage").getBoundingClientRect();
    const hitLineY = rect.top + rect.height * 0.84;
    const scroller = document.scrollingElement || document.documentElement;
    scroller.scrollTop += hitLineY - window.innerHeight * 0.72;
  });
  const point = await page.locator("#stage").evaluate((canvas, note) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + ((note.pos + note.size / 2) / 24) * rect.width,
      y: rect.top + rect.height * 0.84
    };
  }, target);
  const pointerCheck = await page.evaluate(point => {
    const lane = window.__PJSK_TEST__.laneAt(point.x);
    const timeMs = window.__PJSK_TEST__.chartTime();
    return {
      lane,
      timeMs,
      hasCandidate: window.__PJSK_TEST__.hasCandidate(lane, timeMs),
      target: document.elementFromPoint(point.x, point.y)?.id || document.elementFromPoint(point.x, point.y)?.tagName || null,
      point,
      viewport: { width: innerWidth, height: innerHeight },
      settings: window.__PJSK_TEST__.settings()
    };
  }, point);
  if (!pointerCheck.hasCandidate || pointerCheck.target !== "stage") {
    throw new Error("Pointer did not target a live note: " + JSON.stringify({ target, pointerCheck }));
  }
  const before = await page.evaluate(() => ({
    counts: window.__PJSK_TEST__.counts(),
    score: window.__PJSK_TEST__.score()
  }));
  const successfulBefore = before.counts.PERFECT + before.counts.GREAT + before.counts.GOOD + before.counts.BAD;
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForFunction(previous => {
    const counts = window.__PJSK_TEST__?.counts();
    return counts && counts.PERFECT + counts.GREAT + counts.GOOD + counts.BAD > previous;
  }, successfulBefore, { timeout: 5000 }).catch(async error => {
    const debug = await page.evaluate(() => ({
      counts: window.__PJSK_TEST__?.counts(),
      lastPointer: window.__PJSK_TEST__?.lastPointer(),
      chartTime: window.__PJSK_TEST__?.chartTime(),
      audioTime: window.__PJSK_TEST__?.audioTime(),
      settings: window.__PJSK_TEST__?.settings()
    }));
    throw new Error("Pointer judgement did not register: " + error.message + " " + JSON.stringify(debug));
  });

  const result = await page.evaluate(() => ({
    counts: window.__PJSK_TEST__.counts(),
    combo: window.__PJSK_TEST__.combo(),
    score: window.__PJSK_TEST__.score()
  }));
  const successfulAfter = result.counts.PERFECT + result.counts.GREAT + result.counts.GOOD + result.counts.BAD;
  if (successfulAfter <= successfulBefore || result.score <= before.score) {
    throw new Error("Pointer input did not produce a successful judgement: " + JSON.stringify({ before, result }));
  }
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 5 });
  const touchPoints = await page.locator("#stage").evaluate(canvas => {
    const rect = canvas.getBoundingClientRect();
    return [
      { x: rect.left + rect.width * 0.25, y: rect.top + rect.height * 0.8, id: 11 },
      { x: rect.left + rect.width * 0.75, y: rect.top + rect.height * 0.8, id: 12 }
    ];
  });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints });
  await page.waitForFunction(() => window.__PJSK_TEST__?.pointerCount() === 2, null, { timeout: 3000 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  await page.waitForFunction(() => window.__PJSK_TEST__?.pointerCount() === 0, null, { timeout: 3000 });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await cdp.detach();

  const loopResetBefore = await page.evaluate(() => ({
    counts: window.__PJSK_TEST__.counts(),
    score: window.__PJSK_TEST__.score(),
    combo: window.__PJSK_TEST__.combo()
  }));
  if (loopResetBefore.score <= 0 ||
      !Object.values(loopResetBefore.counts).some(value => value > 0)) {
    throw new Error("Loop-reset test requires a real successful judgement first: " +
      JSON.stringify(loopResetBefore));
  }
  await page.evaluate(() => window.__PJSK_TEST__.loopPass());
  const loopResetAfter = await page.evaluate(() => ({
    counts: window.__PJSK_TEST__.counts(),
    score: window.__PJSK_TEST__.score(),
    combo: window.__PJSK_TEST__.combo(),
    pointers: window.__PJSK_TEST__.pointerCount()
  }));
  if (Object.values(loopResetAfter.counts).some(value => value !== 0) ||
      loopResetAfter.score !== 0 || loopResetAfter.combo !== 0 || loopResetAfter.pointers !== 0) {
    throw new Error("A–B loop pass did not reset gameplay and HUD statistics together: " +
      JSON.stringify({ before: loopResetBefore, after: loopResetAfter }));
  }
  await page.fill("#loopA", "0.5");
  await page.fill("#loopB", "1.5");
  await page.click("#loopToggle");
  await page.evaluate(() => window.__PJSK_TEST__.stop());

  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() =>
    (document.querySelector("#status")?.textContent || "").startsWith("歌曲資料已載入"),
    null, { timeout: 90000 }
  );
  const restoredSettings = await page.evaluate(() => ({
    speed: document.querySelector("#speed").value,
    mirror: document.querySelector("#mirror").checked,
    sudden: document.querySelector("#sudden").checked,
    hidden: document.querySelector("#hidden").checked,
    loopA: document.querySelector("#loopA").value,
    loopB: document.querySelector("#loopB").value,
    loopEnabled: window.__PJSK_TEST__.settings().loop.enabled
  }));
  if (restoredSettings.speed !== "8.5" ||
      restoredSettings.loopA !== "0.5" ||
      restoredSettings.loopB !== "1.5" ||
      !restoredSettings.loopEnabled) {
    throw new Error("Practice settings did not restore after reload: " + JSON.stringify(restoredSettings));
  }

  const regionalChecks = [];
  for (const region of ["tw", "en", "kr", "cn", "jp"]) {
    await page.selectOption("#region", region);
    await page.waitForFunction(() => {
      const value = document.querySelector("#status")?.textContent || "";
      return value.startsWith("歌曲資料已載入") || value.includes("歌曲資料載入失敗");
    }, null, { timeout: 90000 });
    const catalogueStatus = await page.locator("#status").textContent();
    if (!catalogueStatus?.startsWith("歌曲資料已載入")) {
      throw new Error(region + " catalogue failed: " + catalogueStatus);
    }
    const songValues = await page.locator("#song option").evaluateAll(options =>
      options.map(option => option.value)
    );
    let selectedSong = false;
    for (const value of songValues) {
      await page.selectOption("#song", value);
      const choices = await page.evaluate(() => ({
        difficulty: document.querySelectorAll("#difficulty option").length,
        vocal: document.querySelectorAll("#vocal option").length
      }));
      if (choices.difficulty && choices.vocal) {
        selectedSong = true;
        break;
      }
    }
    if (!selectedSong) throw new Error(region + " has no playable song with chart and vocal data");
    await page.click("#load");
    await page.waitForFunction(() => {
      const value = document.querySelector("#status")?.textContent || "";
      return value.startsWith("準備完成") || value.startsWith("準備失敗：");
    }, null, { timeout: 90000 });
    const result = await page.locator("#status").textContent();
    if (!result?.startsWith("準備完成")) {
      const diagnostics = await page.evaluate(() => ({
        selected: window.__PJSK_TEST__?.selected(),
        audio: window.__PJSK_TEST__?.audioDiagnostics()
      }));
      throw new Error(region + " chart/audio preparation failed: " + result +
        "\nSelected: " + JSON.stringify(diagnostics.selected) +
        "\nAudio attempts: " + JSON.stringify(diagnostics.audio) +
        "\nAudio responses: " + JSON.stringify(audioResponses) +
        "\nNetwork failures: " + networkFailures.join("\n"));
    }
    regionalChecks.push({
      region,
      loaded: await page.locator("#loadedTitle").textContent(),
      status: result
    });
  }

  if (pageErrors.length) throw new Error("Browser errors: " + pageErrors.join("\n"));
  const mainPage = await browser.newPage({ viewport: { width: 1365, height: 900 } });
  await mainPage.goto("http://127.0.0.1:4173/index.html#dojo", { waitUntil: "domcontentloaded" });
  await mainPage.waitForSelector("#dojoBrowserEngineFrame", { timeout: 30000 });
  const engineSrc = await mainPage.locator("#dojoBrowserEngineFrame").getAttribute("src");
  if (!engineSrc?.includes("./practice-engine/?embed=1")) {
    throw new Error("Dojo does not embed the local browser engine: " + engineSrc);
  }
  const engineFrame = mainPage.frameLocator("#dojoBrowserEngineFrame");
  await engineFrame.locator("#stage").waitFor({ state: "visible", timeout: 30000 });
  const embeddedClass = await engineFrame.locator("html").getAttribute("class");
  if (!embeddedClass?.includes("embedded")) {
    throw new Error("The embedded player did not enter compact embed mode");
  }
  await mainPage.close();

  const mobilePage = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true
  });
  await mobilePage.goto("http://127.0.0.1:4173/index.html#dojo", { waitUntil: "domcontentloaded" });
  await mobilePage.waitForSelector("#dojoBrowserEngineFrame", { timeout: 30000 });
  const mobileFrame = mobilePage.frameLocator("#dojoBrowserEngineFrame");
  await mobileFrame.locator("#stage").waitFor({ state: "visible", timeout: 30000 });
  const mobileLayout = await mobileFrame.locator("body").evaluate(body => ({
    viewportWidth: document.documentElement.clientWidth,
    documentWidth: document.documentElement.scrollWidth,
    canvasWidth: body.querySelector("#stage").getBoundingClientRect().width,
    setupWidth: body.querySelector(".setup").getBoundingClientRect().width
  }));
  if (mobileLayout.documentWidth > mobileLayout.viewportWidth + 2 ||
      mobileLayout.canvasWidth > mobileLayout.viewportWidth + 2 ||
      mobileLayout.canvasWidth < 300) {
    throw new Error("Mobile practice layout overflow: " + JSON.stringify(mobileLayout));
  }
  await mobilePage.close();

  console.log(JSON.stringify({
    status: "passed",
    song: "Tell Your World",
    difficulty: "easy",
    chartNotes: prepared.notes.length,
    input: result,
    multiTouch: true,
    loopReset: loopResetAfter,
    mobileLayout,
    regionalChecks
  }));
} finally {
  await browser.close();
}
