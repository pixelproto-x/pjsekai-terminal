import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required", "--use-gl=angle", "--use-angle=swiftshader"]
});
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
const pageErrors = [];
const consoleErrors = [];
const failedRequests = [];
page.on("pageerror", error => pageErrors.push(error.message));
page.on("console", message => {
  if (message.type() === "error") consoleErrors.push(message.text());
});
page.on("requestfailed", request => failedRequests.push(
  request.url() + " :: " + (request.failure()?.errorText || "request failed")
));
const chartApiPrefix = "https://pjsekai-player-api.a0983439343.workers.dev/api/chart/";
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

try {
  await page.goto("http://127.0.0.1:4173/practice-engine/?test=1", {
    waitUntil: "domcontentloaded"
  });
  await page.waitForFunction(() => {
    const value = document.querySelector("#status")?.textContent || "";
    return value.includes("歌曲資料已載入") || value.includes("歌曲資料載入失敗");
  }, null, { timeout: 45000 });
  let status = await page.locator("#status").textContent();
  if (!status?.includes("歌曲資料已載入")) throw new Error("Initial catalogue failed: " + status);

  await page.selectOption("#region", "jp");
  await page.waitForFunction(() =>
    (document.querySelector("#status")?.textContent || "").includes("歌曲資料已載入"),
  null, { timeout: 90000 });
  await page.fill("#search", "Tell Your World");
  await page.waitForFunction(() =>
    [...document.querySelectorAll("#song option")].some(option =>
      option.textContent.includes("Tell Your World")
    )
  );
  const songValue = await page.locator("#song option").filter({
    hasText: "Tell Your World"
  }).first().getAttribute("value");
  if (!songValue) throw new Error("Tell Your World is missing from the JP catalogue");
  await page.selectOption("#song", songValue);
  await page.selectOption("#difficulty", "easy");
  const vocal = await page.locator("#vocal option").first().getAttribute("value");
  if (!vocal) throw new Error("No audio bundle found for Tell Your World");
  await page.selectOption("#vocal", vocal);
  await page.click("#load");

  await page.waitForFunction(() => {
    const value = document.querySelector("#status")?.textContent || "";
    return value.includes("3D 實戰舞台已載入") || value.includes("準備失敗") ||
      value.includes("3D 引擎錯誤");
  }, null, { timeout: 150000 });
  status = await page.locator("#status").textContent();
  if (!status?.includes("3D 實戰舞台已載入")) {
    throw new Error("Haneoka 3D stage failed to load: " + status +
      "\nPage errors: " + pageErrors.join("\n") +
      "\nConsole errors: " + consoleErrors.join("\n") +
      "\nFailed requests: " + failedRequests.join("\n"));
  }

  const stage = await page.locator("#haneokaStage").evaluate(element => ({
    visible: !element.hidden,
    canvas: (() => {
      const canvas = element.querySelector("canvas");
      if (!canvas) return null;
      return {
        width: canvas.width,
        height: canvas.height,
        webgl: Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"))
      };
    })()
  }));
  if (!stage.visible || !stage.canvas || stage.canvas.width < 200 ||
      stage.canvas.height < 150 || !stage.canvas.webgl) {
    throw new Error("3D renderer did not create a visible WebGL stage: " + JSON.stringify(stage));
  }

  const ready = await page.evaluate(() => ({
    loaded: window.__PJSK_TEST__?.loaded(),
    ready: window.__PJSK_TEST__?.haneokaReady(),
    snapshot: window.__PJSK_TEST__?.haneokaSnapshot(),
    settings: window.__PJSK_TEST__?.settings(),
    timeline: window.__PJSK_TEST__?.timeline()
  }));
  if (!ready.loaded || !ready.ready || ready.snapshot?.phase !== "ready") {
    throw new Error("Haneoka player was not ready: " + JSON.stringify(ready));
  }
  if (!Array.isArray(ready.timeline?.skills) || ready.timeline.skills.length === 0) {
    throw new Error("The real JP chart did not produce PJSK skill timeline events: " +
      JSON.stringify(ready.timeline));
  }
  if (ready.settings?.musicVolume !== 80 ||
      ready.settings?.noteSoundEnabled !== true ||
      ready.settings?.noteSoundVolume !== 70 ||
      ready.settings?.effects !== true ||
      ready.settings?.haneokaOptionsApplied?.volume !== 0.8 ||
      ready.settings?.haneokaOptionsApplied?.noteSoundEnabled !== true ||
      ready.settings?.haneokaOptionsApplied?.noteSoundVolume !== 0.7 ||
      ready.settings?.haneokaOptionsApplied?.settings?.effects !== true) {
    throw new Error("Haneoka default audio/effects options are incorrect: " + JSON.stringify(ready.settings));
  }

  await page.click("#start");
  await page.waitForFunction(() =>
    window.__PJSK_TEST__?.haneokaSnapshot()?.playing === true,
  null, { timeout: 15000 });
  await page.waitForFunction(() =>
    (window.__PJSK_TEST__?.haneokaSnapshot()?.time || 0) > 0.25,
  null, { timeout: 10000 });
  await page.click("#start");
  await page.waitForFunction(() =>
    window.__PJSK_TEST__?.haneokaSnapshot()?.playing === false,
  null, { timeout: 10000 });

  await page.fill("#speed", "8.5");
  await page.check("#mirror");
  await page.locator("#musicVolume").evaluate(element => {
    element.value = "65";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.uncheck("#noteSoundEnabled");
  await page.locator("#noteSoundVolume").evaluate(element => {
    element.value = "35";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await page.uncheck("#effects");
  await page.locator("#judgementOffset").fill("18");
  await page.locator("#judgementOffset").dispatchEvent("change");
  await page.locator("#totalPower").fill("100000");
  await page.locator("#totalPower").dispatchEvent("change");
  await page.check("#feverEnabled");
  await page.waitForFunction(() => {
    const applied = window.__PJSK_TEST__?.settings()?.haneokaOptionsApplied;
    return applied?.volume === 0.65 &&
      applied?.noteSoundEnabled === false &&
      applied?.noteSoundVolume === 0.35 &&
      applied?.settings?.effects === false &&
      applied?.settings?.judgementOffsetMs === undefined &&
      applied?.settings?.showFastSlow === false &&
      applied?.settings?.showPerfectFastSlow === false &&
      applied?.settings?.showJudgeOffsetMs === false;
  }, null, { timeout: 15000 });
  const settings = await page.evaluate(() => ({
    speed: document.querySelector("#speed").value,
    mirror: document.querySelector("#mirror").checked,
    musicVolume: document.querySelector("#musicVolume").value,
    noteSoundEnabled: document.querySelector("#noteSoundEnabled").checked,
    noteSoundVolume: document.querySelector("#noteSoundVolume").value,
    effects: document.querySelector("#effects").checked,
    judgementOffset: document.querySelector("#judgementOffset").value,
    totalPower: window.__PJSK_TEST__?.settings()?.totalPower,
    feverEnabled: window.__PJSK_TEST__?.settings()?.feverEnabled,
    applied: window.__PJSK_TEST__?.settings()?.haneokaOptionsApplied,
    suddenDisabled: document.querySelector("#sudden").disabled,
    hiddenDisabled: document.querySelector("#hidden").disabled
  }));
  if (settings.speed !== "8.5" || !settings.mirror ||
      settings.musicVolume !== "65" || settings.noteSoundEnabled ||
      settings.noteSoundVolume !== "35" || settings.effects ||
      settings.judgementOffset !== "18" || settings.totalPower !== 100000 || !settings.feverEnabled ||
      settings.applied?.volume !== 0.65 ||
      settings.applied?.noteSoundEnabled !== false ||
      settings.applied?.noteSoundVolume !== 0.35 ||
      settings.applied?.settings?.effects !== false ||
      settings.applied?.settings?.judgementOffsetMs !== undefined ||
      settings.applied?.settings?.showFastSlow !== false ||
      settings.applied?.settings?.showPerfectFastSlow !== false ||
      settings.applied?.settings?.showJudgeOffsetMs !== false ||
      !settings.suddenDisabled || !settings.hiddenDisabled) {
    throw new Error("3D practice controls are inconsistent: " + JSON.stringify(settings));
  }

  const directInput = await page.evaluate(async () => {
    const api = window.__PJSK_TEST__;
    const now = api.chartTime();
    const note = api.notes().find(item => item.timeMs > now + 5000 && !item.processed);
    if (!note) return { error: "No future tap note available for direct-input test" };
    const stage = document.querySelector("#haneokaStage");
    const rect = stage.getBoundingClientRect();
    const mirror = api.settings().mirror;
    const noteLane = note.pos + note.size / 2 - 0.5;
    const visibleLane = mirror ? 23 - noteLane : noteLane;
    const point = {
      x: rect.left + (visibleLane / 23) * rect.width,
      y: rect.top + rect.height * 0.5
    };
    const mappedLane = api.laneAtStage(point.x, point.y);
    await api.setHaneokaRate(0.25);
    const mediaTimeSec = api.seekToChartTime(note.timeMs - 500);
    return {
      note,
      point,
      mappedLane,
      expectedLane: noteLane,
      mirror,
      direct: api.directPjskInput(),
      mediaTimeSec,
      initialCounts: api.counts(),
      initialScore: api.score()
    };
  });
  if (directInput.error || !directInput.direct ||
      Math.abs(directInput.mappedLane - directInput.expectedLane) > 0.05 ||
      !Number.isFinite(directInput.mediaTimeSec)) {
    throw new Error("3D stage did not map raw input into the PJSK lane: " + JSON.stringify(directInput));
  }

  await page.waitForFunction(({ timeMs }) =>
    Math.abs(window.__PJSK_TEST__?.chartTime() - (timeMs - 500)) < 30,
  { timeMs: directInput.note.timeMs }, { timeout: 10000 });
  await page.click("#start");
  await page.waitForFunction(() =>
    window.__PJSK_TEST__?.haneokaSnapshot()?.playing === true &&
    window.__PJSK_TEST__?.running() === true,
  null, { timeout: 10000 });
  await page.waitForFunction(({ timeMs }) =>
    window.__PJSK_TEST__?.chartTime() >= timeMs - 80,
  { timeMs: directInput.note.timeMs }, { timeout: 10000 });
  await page.mouse.move(directInput.point.x, directInput.point.y);
  await page.mouse.down();
  await page.mouse.up();
  await page.waitForFunction(previous => {
    const counts = window.__PJSK_TEST__?.counts();
    return counts && counts.PERFECT + counts.GREAT + counts.GOOD + counts.BAD > previous;
  }, directInput.initialCounts.PERFECT + directInput.initialCounts.GREAT +
      directInput.initialCounts.GOOD + directInput.initialCounts.BAD,
  { timeout: 5000 }).catch(async error => {
    const debug = await page.evaluate(() => ({
      running: window.__PJSK_TEST__?.running(),
      counts: window.__PJSK_TEST__?.counts(),
      lastPointer: window.__PJSK_TEST__?.lastPointer(),
      localEvent: window.__PJSK_TEST__?.lastLocalJudgement(),
      rendererEvent: window.__PJSK_TEST__?.lastHaneokaJudgement(),
      chartTime: window.__PJSK_TEST__?.chartTime(),
      stage: (() => {
        const rect = document.querySelector("#haneokaStage").getBoundingClientRect();
        return { left: rect.left, top: rect.top, width: rect.width, height: rect.height };
      })()
    }));
    throw new Error("Raw stage pointer input did not register in the PJSK core: " +
      error.message + " " + JSON.stringify(debug));
  });

  const directResult = await page.evaluate(() => ({
    counts: window.__PJSK_TEST__.counts(),
    score: window.__PJSK_TEST__.score(),
    combo: window.__PJSK_TEST__.combo(),
    localEvent: window.__PJSK_TEST__.lastLocalJudgement(),
    lastPointer: window.__PJSK_TEST__.lastPointer(),
    rendererEvent: window.__PJSK_TEST__.lastHaneokaJudgement()
  }));
  if (!directResult.localEvent || directResult.localEvent.noteId !== directInput.note.id ||
      directResult.score <= directInput.initialScore ||
      directResult.combo !== 1 ||
      directResult.lastPointer?.noteId !== directInput.note.id) {
    throw new Error("Direct PJSK stage input did not produce the expected local judgement: " +
      JSON.stringify({ directInput, directResult }));
  }

  const timingLabels = await page.evaluate(() => ({
    fast: window.__PJSK_TEST__?.formatJudgementTiming(-14),
    late: window.__PJSK_TEST__?.formatJudgementTiming(12),
    exact: window.__PJSK_TEST__?.formatJudgementTiming(0)
  }));
  if (timingLabels.fast !== "FAST 14ms" ||
      timingLabels.late !== "LATE 12ms" ||
      timingLabels.exact !== "EXACT") {
    throw new Error("FAST/LATE timing feedback is incorrect: " + JSON.stringify(timingLabels));
  }

  const persisted = await page.evaluate(() => {
    const value = window.__PJSK_TEST__?.storage()?.value;
    return value ? JSON.parse(value) : null;
  });
  if (persisted?.musicVolume !== 65 ||
      persisted?.noteSoundEnabled !== false ||
      persisted?.noteSoundVolume !== 35 ||
      persisted?.effects !== false ||
      persisted?.judgementOffsetMs !== 18 ||
      persisted?.totalPower !== 100000 ||
      persisted?.feverEnabled !== true) {
    throw new Error("Audio/effects settings were not persisted: " + JSON.stringify(persisted));
  }

  if (pageErrors.length || failedRequests.some(item => item.includes("haneoka.org"))) {
    throw new Error("3D practice runtime errors: " + JSON.stringify({
      pageErrors, consoleErrors, failedRequests
    }));
  }
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(() =>
    (document.querySelector("#status")?.textContent || "").includes("歌曲資料已載入"),
  null, { timeout: 45000 });
  const restored = await page.evaluate(() => ({
    musicVolume: document.querySelector("#musicVolume").value,
    noteSoundEnabled: document.querySelector("#noteSoundEnabled").checked,
    noteSoundVolume: document.querySelector("#noteSoundVolume").value,
    effects: document.querySelector("#effects").checked,
    judgementOffset: document.querySelector("#judgementOffset").value,
    totalPower: document.querySelector("#totalPower").value,
    feverEnabled: document.querySelector("#feverEnabled").checked
  }));
  if (restored.musicVolume !== "65" || restored.noteSoundEnabled ||
      restored.noteSoundVolume !== "35" || restored.effects ||
      restored.judgementOffset !== "18" || restored.totalPower !== "100000" ||
      !restored.feverEnabled) {
    throw new Error("Audio/effects settings did not restore after reload: " + JSON.stringify(restored));
  }
  console.log("Haneoka 3D practice smoke passed", JSON.stringify({ stage, ready, settings, persisted, restored }));
} finally {
  await browser.close();
}
