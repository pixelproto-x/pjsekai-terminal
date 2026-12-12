import { chromium } from "playwright";
import assert from "node:assert/strict";

const base = process.env.PJSK_BASE_URL || "http://127.0.0.1:4173";
const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
  isMobile: true,
  hasTouch: true,
  locale: "zh-TW",
});
const page = await context.newPage();
const pageErrors = [];
page.on("pageerror", error => pageErrors.push(error.message));
const failures = [];
try {
  await page.route("**/musics.json", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ id: 1, title: "Pinch Acceptance", composer: "test", publishedAt: Date.now() - 1000 }]) }));
  await page.route("**/musicDifficulties.json", route =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ musicId: 1, musicDifficulty: "expert", playLevel: 30 }]) }));
  const susFixture = [
    "#TITLE \"Pinch Acceptance\"",
    "#ARTIST \"Test\"",
    "#DIFFICULTY 3",
    "#PLAYLEVEL 30",
    "#BPM01: 120",
    "#00008: 01",
    "#00012: 14",
    "#00014: 24",
    "#00132A: 14",
    "#00154: 34",
    "#00236A: 24",
    "#00216: 54",
    "#00256: 44",
    "#00093B: 12",
    "#00195B: 32",
    "#00297B: 22",
    "#00312: 1121314151617181",
    "#00452: 112131415161",
    "#00512: 14",
    "#00612: 24",
    "#00712: 34",
    "#00812: 44"
  ].join("\n");
  await page.route("**/api/chart/**", route =>
    route.fulfill({ status: 200, contentType: "text/plain", body: susFixture }));
  await page.route("https://raw.githubusercontent.com/StarMoe-org/Moesekai/main/web/public/notes_new/custom01/**", route =>
    route.fulfill({ status: 200, contentType: "image/png", body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR4nGNgYAAAAAMAASsJTYQAAAAASUVORK5CYII=", "base64") }));
  await page.goto(base + "/#songs", { waitUntil: "domcontentloaded" });
  await page.waitForFunction(() => Boolean(window.PJSEKAI?.go), null, { timeout: 30000 });
  await page.evaluate(() => {
    document.querySelectorAll(".page.active").forEach(node => node.classList.remove("active"));
    document.querySelector('.page[data-page="songs"]')?.classList.add("active");
    window.dispatchEvent(new CustomEvent("pjsekai:pagechange", { detail: { page: "songs" } }));
  });
  await page.waitForTimeout(5000);
  const diagnostic = await page.evaluate(() => ({ status: document.querySelector("#songDataStatus")?.textContent, active: document.querySelector(".page.active")?.dataset.page, scripts: [...document.scripts].map(s => s.src).filter(Boolean), region: document.querySelector("#songRegion")?.value }));
  console.log("PAGE DIAGNOSTIC", JSON.stringify({ diagnostic, pageErrors }));
  await page.waitForSelector('#songList [data-action="chart"]', { timeout: 30000 });
  await page.locator('#songList [data-action="chart"]').first().click();
  await page.waitForFunction(() => {
    const image = document.querySelector("#songChartContent .song-chart-raster-stack img");
    const loading = document.querySelector("#songChartLoading");
    const content = document.querySelector("#songChartContent");
    return Boolean(content && !content.hidden && loading?.hidden &&
      image?.complete && image.naturalWidth > 0);
  }, null, { timeout: 30000 });
  const renderDiagnostic = await page.evaluate(() => ({
    loading: { hidden: document.querySelector("#songChartLoading")?.hidden, text: document.querySelector("#songChartLoading")?.textContent },
    visible: !document.querySelector("#songChartContent")?.hidden,
    stack: (() => {
      const node = document.querySelector("#songChartContent .song-chart-raster-stack");
      return node ? { mode: node.dataset.chartRenderMode, width: node.dataset.chartRasterWidth, height: node.dataset.chartRasterHeight, images: node.querySelectorAll("img").length } : null;
    })()
  }));
  console.log("WASM RENDER DIAGNOSTIC", JSON.stringify(renderDiagnostic));
  if (!renderDiagnostic.visible || !renderDiagnostic.loading.hidden || !renderDiagnostic.stack?.images) throw new Error("Real WASM chart renderer did not finish mounting: " + JSON.stringify(renderDiagnostic));
  const chartLayout = await page.evaluate(async () => {
    const stack = document.querySelector("#songChartContent .song-chart-raster-stack");
    const images = [...(stack?.querySelectorAll("img") || [])];
    return {
      mode: stack?.dataset.chartRenderMode,
      width: Number(stack?.dataset.chartRasterWidth),
      height: Number(stack?.dataset.chartRasterHeight),
      images: await Promise.all(images.map(async image => {
        const sourceText = await fetch(image.src).then(response => response.text());
        const doc = new DOMParser().parseFromString(sourceText, "image/svg+xml");
        const panel = doc.documentElement.querySelector("svg");
        return {
          index: Number(image.dataset.chartSegmentIndex),
          top: Number(image.dataset.chartSegmentTop),
          width: image.naturalWidth || image.width,
          height: image.naturalHeight || image.height,
          loading: image.loading,
          source: { width: Number(panel?.getAttribute("width")), viewBox: panel?.getAttribute("viewBox") }
        };
      }))
    };
  });
  assert.equal(chartLayout.mode, "vertical-12-lane-svg-chart-lazy-segments", "all sentence panels must form one vertical twelve-lane chart");
  assert.ok(chartLayout.images.length >= 2, "the real WASM renderer must produce multiple chart sentences");
  assert.ok(chartLayout.images.every(image => image.width >= 300), "each sentence image spans a readable full twelve-lane field on mobile");
  assert.ok(chartLayout.images.every(image => image.source.width >= 300 && image.source.viewBox.startsWith("0 0 ")), "each actual WASM sentence receives an explicit original-coordinate viewBox before its 12 lanes are widened");
  assert.ok(chartLayout.images[0].top > chartLayout.images[1].top, "later sentences are stacked above earlier sentences");
  assert.ok(chartLayout.images.every(image => image.top >= -1 && image.top + image.height <= chartLayout.height + 2), "every sentence image stays inside the chart canvas (allowing SVG pixel rounding): " + JSON.stringify(chartLayout));
  assert.ok(Math.abs(chartLayout.images.at(-1).top) < 0.001, "the uppermost sentence starts at the top of the chart canvas");
  assert.ok(chartLayout.images.every(image => image.loading === "lazy"), "off-screen sentence images are lazy-loaded");
  assert.ok(chartLayout.height > chartLayout.images[0].height, "the complete chart remains vertically scrollable");
  assert.deepEqual(pageErrors, [], "uncaught page errors: " + pageErrors.join("; "));
  const wrap = page.locator("#songChartContentWrap");
  await assert.doesNotReject(() => wrap.waitFor({ state: "visible" }));
  const box = await wrap.boundingBox();
  assert.ok(box && box.width > 100 && box.height > 200, "chart viewport did not become visible");

  const cdp = await context.newCDPSession(page);
  const start = { p1: { x: box.x + 90, y: box.y + 240 }, p2: { x: box.x + 290, y: box.y + 240 } };
  const midpoint = { x: (start.p1.x + start.p2.x) / 2, y: (start.p1.y + start.p2.y) / 2 };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [
    { id: 1, x: start.p1.x, y: start.p1.y, radiusX: 2, radiusY: 2, force: 1 },
    { id: 2, x: start.p2.x, y: start.p2.y, radiusX: 2, radiusY: 2, force: 1 }
  ]});
  const initial = await page.evaluate(() => {
    const wrap = document.querySelector("#songChartContentWrap");
    const node = document.querySelector("#songChartContent .song-chart-raster-stack");
    const r = wrap.getBoundingClientRect();
    const m = new DOMMatrixReadOnly(getComputedStyle(node).transform);
    return { left: r.left, top: r.top, scale: m.a, x: m.e, y: m.f, minScale: 0.08, maxScale: 6 };
  });
  const anchor = { x: (midpoint.x - initial.left - initial.x) / initial.scale, y: (midpoint.y - initial.top - initial.y) / (initial.scale * 1.5) };

  async function move(p1, p2, expectedDistanceRatio, label) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
      { id: 1, x: p1.x, y: p1.y, radiusX: 2, radiusY: 2, force: 1 },
      { id: 2, x: p2.x, y: p2.y, radiusX: 2, radiusY: 2, force: 1 }
    ]});
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const expectedScale = Math.max(initial.minScale, Math.min(initial.maxScale, initial.scale * expectedDistanceRatio));
    const expectedX = mid.x - initial.left - anchor.x * expectedScale;
    const expectedY = mid.y - initial.top - anchor.y * expectedScale * 1.5;
    await page.waitForFunction(expected => {
      const node = document.querySelector("#songChartContent .song-chart-raster-stack");
      const m = new DOMMatrixReadOnly(getComputedStyle(node).transform);
      return Math.abs(m.a - expected.scale) < 0.002 &&
        Math.abs(m.e - expected.x) < 0.2 &&
        Math.abs(m.f - expected.y) < 0.2;
    }, { scale: expectedScale, x: expectedX, y: expectedY }, { timeout: 5000 });
    const current = await page.evaluate(() => {
      const node = document.querySelector("#songChartContent .song-chart-raster-stack");
      const m = new DOMMatrixReadOnly(getComputedStyle(node).transform);
      return { scale: m.a, x: m.e, y: m.f };
    });
    const delta = Math.max(Math.abs(current.scale - expectedScale), Math.abs(current.x - expectedX), Math.abs(current.y - expectedY));
    assert.ok(delta < 2.5, label + " jumped: " + JSON.stringify({ current, expectedScale, expectedX, expectedY, delta }));
    return { label, ...current, maxErrorPx: delta };
  }

  const inward = await move(
    { x: box.x + 130, y: box.y + 250 },
    { x: box.x + 250, y: box.y + 250 },
    0.6,
    "pinch-in"
  );
  const outward = await move(
    { x: box.x + 50, y: box.y + 250 },
    { x: box.x + 330, y: box.y + 250 },
    1.4,
    "pinch-out"
  );
  const inwardAgain = await move(
    { x: box.x + 130, y: box.y + 250 },
    { x: box.x + 250, y: box.y + 250 },
    0.6,
    "reverse-to-pinch-in"
  );
  const minClamp = await move(
    { x: midpoint.x - 10, y: midpoint.y },
    { x: midpoint.x + 10, y: midpoint.y },
    0.1,
    "reach-min-zoom"
  );
  const reverseFromMin = await move(
    { x: midpoint.x - 30, y: midpoint.y },
    { x: midpoint.x + 30, y: midpoint.y },
    0.3,
    "reverse-from-min-zoom"
  );
  const maxClamp = await move(
    { x: midpoint.x - 1800, y: midpoint.y },
    { x: midpoint.x + 1800, y: midpoint.y },
    18,
    "reach-max-zoom"
  );
  const reverseFromMax = await move(
    { x: midpoint.x - 1500, y: midpoint.y },
    { x: midpoint.x + 1500, y: midpoint.y },
    15,
    "reverse-from-max-zoom"
  );
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

  // Stress the renderer with rapid, successive two-finger distance changes.
  const fastStart = { p1: { x: midpoint.x - 80, y: midpoint.y }, p2: { x: midpoint.x + 80, y: midpoint.y } };
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [
    { id: 3, x: fastStart.p1.x, y: fastStart.p1.y, radiusX: 2, radiusY: 2, force: 1 },
    { id: 4, x: fastStart.p2.x, y: fastStart.p2.y, radiusX: 2, radiusY: 2, force: 1 }
  ]});
  let previousScale = await page.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(document.querySelector("#songChartContent .song-chart-raster-stack")).transform).a);
  let largestFrameRatio = 1;
  for (let step = 1; step <= 16; step++) {
    const distance = 160 + step * 90;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
      { id: 3, x: midpoint.x - distance / 2, y: midpoint.y, radiusX: 2, radiusY: 2, force: 1 },
      { id: 4, x: midpoint.x + distance / 2, y: midpoint.y, radiusX: 2, radiusY: 2, force: 1 }
    ]});
    await page.waitForTimeout(16);
    const nextScale = await page.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(document.querySelector("#songChartContent .song-chart-raster-stack")).transform).a);
    const ratio = Math.max(nextScale / previousScale, previousScale / nextScale);
    largestFrameRatio = Math.max(largestFrameRatio, ratio);
    assert.ok(ratio <= 1.225, "fast pinch snapped between frames: ratio=" + ratio);
    previousScale = nextScale;
  }
  await page.waitForFunction(() => {
    const scale = new DOMMatrixReadOnly(getComputedStyle(document.querySelector("#songChartContent .song-chart-raster-stack")).transform).a;
    return Math.abs(scale - 6) < 0.002;
  }, null, { timeout: 5000 });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  assert.deepEqual(pageErrors, [], "uncaught page errors: " + pageErrors.join("; "));
  console.log(JSON.stringify({ initial, inward, outward, inwardAgain, minClamp, reverseFromMin, maxClamp, reverseFromMax, fastPinch: { largestFrameRatio } }, null, 2));
} catch (error) {
  failures.push(error.stack || String(error));
} finally {
  await context.close();
  await browser.close();
}
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
}
