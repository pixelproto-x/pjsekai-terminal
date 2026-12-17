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
if (!chartProbe.ok || !/#BPM[0-9A-Z]{2}:/i.test(chartProbeText)) {
  throw new Error("Direct Worker chart probe failed: HTTP " + chartProbe.status +
    " · " + chartProbeText.slice(0, 300));
}


const regionalSources = {
  jp: "sekai-master-db-diff",
  tw: "sekai-master-db-tc-diff",
  en: "sekai-master-db-en-diff",
  kr: "sekai-master-db-kr-diff",
  cn: "sekai-master-db-cn-diff"
};
const regionalData = {};
await Promise.all(Object.entries(regionalSources).map(async ([region, source]) => {
  const root = "https://sekai-world.github.io/" + source + "/";
  const read = async name => {
    const response = await fetch(root + name + ".json", { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error(region + " " + name + " HTTP " + response.status);
    return response.json();
  };
  const [songs, difficulties, vocals] = await Promise.all([
    read("musics"), read("musicDifficulties"), read("musicVocals")
  ]);
  regionalData[region] = { songs, difficulties, vocals };
}));
const jpIdByBundle = new Map(
  regionalData.jp.songs.filter(song => song?.assetbundleName)
    .map(song => [String(song.assetbundleName), Number(song.id)])
);
const regionalChecks = [];
for (const region of Object.keys(regionalSources)) {
  const data = regionalData[region];
  let selected = null;
  for (const song of data.songs.filter(item =>
    item && item.assetbundleName && !item.isFullLength &&
    (region === "jp" || jpIdByBundle.has(String(item.assetbundleName)))
  )) {
    const chart = data.difficulties.find(item =>
      Number(item.musicId) === Number(song.id) && item.musicDifficulty === "easy"
    );
    const vocal = data.vocals.find(item =>
      Number(item.musicId) === Number(song.id) && item.assetbundleName
    );
    if (chart && vocal) {
      selected = { song, chart, vocal };
      break;
    }
  }
  if (!selected) throw new Error(region + " has no song with Easy chart and vocal asset");
  const chartUrl = new URL(chartApiPrefix + region + "/" +
    selected.song.id + "/" + selected.chart.musicDifficulty);
  const jpMusicId = jpIdByBundle.get(String(selected.song.assetbundleName));
  if (jpMusicId && region !== "jp") chartUrl.searchParams.set("jpMusicId", String(jpMusicId));
  const chartResponse = await fetch(chartUrl, {
    headers: { Origin: "https://pixelproto-x.github.io" },
    signal: AbortSignal.timeout(30000)
  });
  const sus = await chartResponse.text();
  if (!chartResponse.ok || !/#BPM[0-9A-Z]{2}:/i.test(sus)) {
    throw new Error(region + " chart failed: HTTP " + chartResponse.status + " · " + sus.slice(0, 180));
  }
  let audioFormat = null;
  for (const format of ["mp3", "wav", "flac"]) {
    const audioUrl = "https://storage.sekai.best/sekai-" + region +
      "-assets/music/long/" + selected.vocal.assetbundleName + "/" +
      selected.vocal.assetbundleName + "." + format;
    try {
      const response = await fetch(audioUrl, {
        headers: { Range: "bytes=0-1023" },
        signal: AbortSignal.timeout(15000)
      });
      if (response.ok && response.body) {
        const reader = response.body.getReader();
        const chunk = await reader.read();
        await reader.cancel().catch(() => {});
        if (chunk.value?.byteLength) {
          audioFormat = format;
          break;
        }
      } else {
        await response.body?.cancel().catch(() => {});
      }
    } catch {}
  }
  if (!audioFormat) throw new Error(region + " official audio unavailable: " + selected.vocal.assetbundleName);
  regionalChecks.push({
    region,
    song: selected.song.title,
    audioFormat,
    chartBytes: sus.length
  });
}

const pageErrors = [];
const networkFailures = [];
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
  await page.waitForFunction(() => {
    const status = document.querySelector("#status")?.textContent || "";
    return status.includes("歌曲資料已載入") || status.includes("歌曲資料載入失敗");
  }, null, { timeout: 90000 });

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

  const target = prepared.notes.find(note => note.timeMs > Math.max(2500, -prepared.offset + 1000) && !note.processed);
  if (!target) throw new Error("No upcoming tap note was available for the pointer test");

  await page.click("#start");
  await page.waitForFunction(() => {
    const audio = document.querySelector("#audio");
    return audio && !audio.paused;
  }, null, { timeout: 10000 });

  const mediaTime = Math.max(0, (target.timeMs + prepared.offset - 120) / 1000);
  await page.evaluate(async value => {
    const audio = document.querySelector("#audio");
    audio.currentTime = value;
    await audio.play();
  }, mediaTime);
  await page.waitForFunction(({ timeMs, offset }) => {
    const audio = document.querySelector("#audio");
    return audio.currentTime * 1000 - offset >= timeMs - 70;
  }, { timeMs: target.timeMs, offset: prepared.offset }, { timeout: 10000 });

  const point = await page.locator("#stage").evaluate((canvas, note) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + ((note.pos + note.size / 2) / 24) * rect.width,
      y: rect.top + rect.height * 0.84
    };
  }, target);
  const before = await page.evaluate(() => ({
    counts: window.__PJSK_TEST__.counts(),
    score: window.__PJSK_TEST__.score()
  }));
  const successfulBefore = before.counts.PERFECT + before.counts.GREAT + before.counts.GOOD + before.counts.BAD;
  await page.mouse.move(point.x, point.y);
  await page.mouse.down();
  await page.evaluate(() => document.querySelector("#audio").pause());
  await page.mouse.up();
  await page.waitForFunction(previous => {
    const counts = window.__PJSK_TEST__?.counts();
    return counts && counts.PERFECT + counts.GREAT + counts.GOOD + counts.BAD > previous;
  }, successfulBefore, { timeout: 5000 });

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
    mobileLayout,
    regionalChecks
  }));
} finally {
  await browser.close();
}
