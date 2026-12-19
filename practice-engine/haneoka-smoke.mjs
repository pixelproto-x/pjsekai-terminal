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
    snapshot: window.__PJSK_TEST__?.haneokaSnapshot()
  }));
  if (!ready.loaded || !ready.ready || ready.snapshot?.phase !== "ready") {
    throw new Error("Haneoka player was not ready: " + JSON.stringify(ready));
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
  await page.waitForTimeout(500);
  const settings = await page.evaluate(() => ({
    speed: document.querySelector("#speed").value,
    mirror: document.querySelector("#mirror").checked,
    suddenDisabled: document.querySelector("#sudden").disabled,
    hiddenDisabled: document.querySelector("#hidden").disabled
  }));
  if (settings.speed !== "8.5" || !settings.mirror ||
      !settings.suddenDisabled || !settings.hiddenDisabled) {
    throw new Error("3D practice controls are inconsistent: " + JSON.stringify(settings));
  }

  if (pageErrors.length || failedRequests.some(item => item.includes("haneoka.org"))) {
    throw new Error("3D practice runtime errors: " + JSON.stringify({
      pageErrors, consoleErrors, failedRequests
    }));
  }
  console.log("Haneoka 3D practice smoke passed", JSON.stringify({ stage, ready, settings }));
} finally {
  await browser.close();
}
