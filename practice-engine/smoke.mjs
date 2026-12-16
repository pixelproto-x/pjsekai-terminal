import { chromium } from "playwright";

const browser = await chromium.launch({
  headless: true,
  args: ["--autoplay-policy=no-user-gesture-required"]
});
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
const pageErrors = [];
const networkFailures = [];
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

  const mediaTime = Math.max(0, (target.timeMs + prepared.offset - 30) / 1000);
  await page.evaluate(async value => {
    const audio = document.querySelector("#audio");
    audio.currentTime = value;
    await audio.play();
  }, mediaTime);
  await page.waitForFunction(({ timeMs, offset }) => {
    const audio = document.querySelector("#audio");
    return audio.currentTime * 1000 - offset >= timeMs - 15;
  }, { timeMs: target.timeMs, offset: prepared.offset }, { timeout: 10000 });

  const point = await page.locator("#stage").evaluate((canvas, note) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: rect.left + ((note.pos + note.size / 2) / 24) * rect.width,
      y: rect.top + rect.height * 0.84
    };
  }, target);
  await page.mouse.click(point.x, point.y);
  await page.waitForFunction(() => {
    const counts = window.__PJSK_TEST__?.counts();
    return counts && (counts.PERFECT + counts.GREAT + counts.GOOD + counts.BAD + counts.MISS) > 0;
  }, null, { timeout: 5000 });

  const result = await page.evaluate(() => ({
    counts: window.__PJSK_TEST__.counts(),
    combo: window.__PJSK_TEST__.combo(),
    score: window.__PJSK_TEST__.score()
  }));
  if (result.combo < 1 || result.score < 1) {
    throw new Error("Pointer input did not produce a successful judgement: " + JSON.stringify(result));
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

  console.log(JSON.stringify({
    status: "passed",
    song: "Tell Your World",
    difficulty: "easy",
    chartNotes: prepared.notes.length,
    input: result
  }));
} finally {
  await browser.close();
}
