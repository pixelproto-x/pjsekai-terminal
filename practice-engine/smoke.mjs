import { chromium } from "playwright";

const browser = await chromium.launch({ headless: true, args: ["--autoplay-policy=no-user-gesture-required"] });
const page = await browser.newPage({ viewport: { width: 1365, height: 900 } });
const failures = [], networkFailures = [];
page.on("pageerror", error => failures.push("pageerror: " + error.message));
page.on("requestfailed", request => networkFailures.push(request.url() + " :: " + (request.failure()?.errorText || "request failed")));

try {
  await page.goto("http://127.0.0.1:4173/practice-engine/?test=1", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => document.querySelector("#status")?.textContent.includes("歌曲資料已載入"), null, { timeout: 45000 });
  await page.selectOption("#region", "jp");
  await page.waitForFunction(() => document.querySelector("#status")?.textContent.includes("歌曲資料已載入"), null, { timeout: 45000 });
  await page.fill("#search", "Tell Your World");
  await page.waitForFunction(() => [...document.querySelector("#song").options].some(o => o.value === "1"), null, { timeout: 15000 });
  await page.selectOption("#song", "1");
  await page.waitForFunction(() => document.querySelector("#difficulty").options.length > 0 && document.querySelector("#vocal").options.length > 0);
  const easy = await page.locator("#difficulty option").evaluateAll(options => options.find(o => o.value === "easy")?.value || options[0]?.value);
  await page.selectOption("#difficulty", easy);
  const vocal = await page.locator("#vocal option").first().getAttribute("value");
  if (!vocal) throw new Error("No vocal asset bundle found for Tell Your World");
  await page.selectOption("#vocal", vocal);
  await page.click("#load");
  await page.waitForFunction(() => { const s=document.querySelector("#status")?.textContent||""; return s.includes("準備完成") || s.includes("失敗") || s.includes("HTTP") || s.includes("無法") || s.includes("錯誤"); }, null, { timeout: 45000 });
  const loadStatus = await page.locator("#status").textContent();
  if (!loadStatus?.includes("準備完成")) throw new Error("Song preparation failed: " + loadStatus + "\\nNetwork failures: " + networkFailures.join("\\n"));
  const ready = await page.evaluate(() => ({
    loaded: window.__PJSK_TEST__?.loaded(),
    audioReady: window.__PJSK_TEST__?.audioReady(),
    events: window.__PJSK_TEST__?.events() || [],
    duration: document.querySelector("#audio")?.duration
  }));
  if (!ready.loaded || !ready.audioReady || !(ready.duration > 30) || !ready.events.length) {
    throw new Error("Real chart/audio readiness assertion failed: " + JSON.stringify({ loaded: ready.loaded, audioReady: ready.audioReady, duration: ready.duration, eventCount: ready.events.length }));
  }
  await page.click("#start");
  await page.waitForFunction(() => window.__PJSK_TEST__?.audioTime() > 0.4, null, { timeout: 10000 });
  const note = await page.evaluate(() => {
    const now = window.__PJSK_TEST__.audioTime() + window.__PJSK_TEST__.offset();
    return window.__PJSK_TEST__.events().find(e => e.kind === "single" && !e.done && !e.trace && !e.direction && e.time - now > 1.2);
  });
  if (!note) throw new Error("No upcoming plain tap note found for input smoke test");
  const offset = await page.evaluate(() => window.__PJSK_TEST__.offset());
  const targetAudioTime = note.time - offset;
  const current = await page.evaluate(() => window.__PJSK_TEST__.audioTime());
  await page.waitForTimeout(Math.max(0, (targetAudioTime - current) * 1000));
  const rect = await page.locator("#stage").boundingBox();
  const x = rect.x + ((note.lane + 5.5) / 12) * rect.width;
  const y = rect.y + rect.height * 0.84;
  await page.mouse.click(x, y);
  await page.waitForTimeout(250);
  const after = await page.evaluate(() => ({ counts: window.__PJSK_TEST__.counts(), combo: window.__PJSK_TEST__.combo() }));
  const judged = Object.values(after.counts).reduce((a,b)=>a+b,0);
  if (judged < 1 || after.combo < 1) throw new Error("Real pointer input did not produce a successful judgement: " + JSON.stringify(after));
  if (failures.length) throw new Error(failures.join("\n"));
  console.log(JSON.stringify({ ok:true, song:"Tell Your World", difficulty:easy, audioSeconds:ready.duration, parsedEvents:ready.events.length, inputJudgement:after }, null, 2));
} finally {
  await browser.close();
}
