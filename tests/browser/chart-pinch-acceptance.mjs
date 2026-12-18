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
  const sus = [
    '#TITLE "Pinch Acceptance"',
    '#ARTIST "test"',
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
  let forceSdvxFallback = false;
  await page.route("**/api/chart/**", route => forceSdvxFallback
    ? route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "fixture: SUS unavailable" }) })
    : route.fulfill({ status: 200, contentType: "text/plain; charset=utf-8", body: sus }));
  await page.route("**/api/chart-svg/**", route =>
    route.fulfill({ status: 404, contentType: "application/json", body: JSON.stringify({ error: "fixture: SVG unavailable" }) }));
  await page.route("https://sdvx.in/prsk/**", route =>
    route.fulfill({
      status: 200,
      contentType: "image/svg+xml",
      body: '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="600" viewBox="0 0 400 600"><rect width="400" height="600" fill="#fff"/></svg>'
    }));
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
    const image = document.querySelector("#songChartContent .song-chart-image");
    const loading = document.querySelector("#songChartLoading");
    const content = document.querySelector("#songChartContent");
    return Boolean(content && !content.hidden && loading?.hidden &&
      image?.complete && image.naturalWidth > 0);
  }, null, { timeout: 30000 });
  const renderDiagnostic = await page.evaluate(() => ({
    loading: { hidden: document.querySelector("#songChartLoading")?.hidden, text: document.querySelector("#songChartLoading")?.textContent },
    visible: !document.querySelector("#songChartContent")?.hidden,
    stack: (() => {
      const node = document.querySelector("#songChartContent .song-chart-image");
      return node ? { mode: node.dataset.chartRenderMode, width: node.dataset.chartWidth, height: node.dataset.chartHeight, images: 1, naturalWidth: node.naturalWidth, naturalHeight: node.naturalHeight } : null;
    })()
  }));
  console.log("SUS SVG RENDER DIAGNOSTIC", JSON.stringify(renderDiagnostic));
  if (!renderDiagnostic.visible || !renderDiagnostic.loading.hidden || !renderDiagnostic.stack?.images || renderDiagnostic.stack.naturalWidth < 300) throw new Error("Moesekai full SVG did not finish mounting: " + JSON.stringify(renderDiagnostic));
  const chartLayout = await page.evaluate(() => {
    const image = document.querySelector("#songChartContent .song-chart-image");
    return image ? {
      mode: image.dataset.chartRenderMode,
      width: Number(image.dataset.chartWidth),
      height: Number(image.dataset.chartHeight),
      naturalWidth: image.naturalWidth,
      naturalHeight: image.naturalHeight,
      complete: image.complete,
      src: image.src
    } : null;
  });
  assert.equal(chartLayout.mode, "sus-to-svg-complete-chart", "the chart is rendered from complete SUS data");
  assert.ok(chartLayout.width > 300 && chartLayout.height > 500, "the complete chart keeps a usable full-height SVG canvas");
  assert.ok(chartLayout.complete && chartLayout.naturalWidth > 300 && chartLayout.naturalHeight > 500, "the complete SVG image is decoded before display");
  assert.ok(chartLayout.src.startsWith("blob:"), "the complete sanitized SVG is mounted as one browser image");
  assert.deepEqual(pageErrors, [], "uncaught page errors: " + pageErrors.join("; "));
  const wrap = page.locator("#songChartContentWrap");
  await assert.doesNotReject(() => wrap.waitFor({ state: "visible" }));
  const box = await wrap.boundingBox();
  assert.ok(box && box.width > 100 && box.height > 200, "chart viewport did not become visible");

  const cdp = await context.newCDPSession(page);
  const start = { p1: { x: box.x + 90, y: box.y + 240 }, p2: { x: box.x + 290, y: box.y + 240 } };
  const midpoint = { x: (start.p1.x + start.p2.x) / 2, y: (start.p1.y + start.p2.y) / 2 };
  await page.evaluate(() => {
    window.__chartPointerEvents = [];
    const wrap = document.querySelector("#songChartContentWrap");
    for (const type of ["pointerdown", "pointermove", "pointerup", "pointercancel"]) {
      wrap.addEventListener(type, event => window.__chartPointerEvents.push({
        type, id: event.pointerId, pointerType: event.pointerType, x: event.clientX, y: event.clientY
      }), true);
    }
  });
  await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [
    { id: 1, x: start.p1.x, y: start.p1.y, radiusX: 2, radiusY: 2, force: 1 },
    { id: 2, x: start.p2.x, y: start.p2.y, radiusX: 2, radiusY: 2, force: 1 }
  ]});
  const initial = await page.evaluate(() => {
    const wrap = document.querySelector("#songChartContentWrap");
    const node = document.querySelector("#songChartContent .song-chart-image");
    const r = wrap.getBoundingClientRect();
    const m = new DOMMatrixReadOnly(getComputedStyle(node).transform);
    return { left: r.left, top: r.top, scale: m.a, x: m.e, y: m.f, minScale: Math.min(0.08, m.a), maxScale: 6 };
  });
  const anchor = { x: (midpoint.x - initial.left - initial.x) / initial.scale, y: (midpoint.y - initial.top - initial.y) / initial.scale };

  async function move(p1, p2, expectedDistanceRatio, label) {
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
      { id: 1, x: p1.x, y: p1.y, radiusX: 2, radiusY: 2, force: 1 },
      { id: 2, x: p2.x, y: p2.y, radiusX: 2, radiusY: 2, force: 1 }
    ]});
    const mid = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
    const expectedScale = Math.max(initial.minScale, Math.min(initial.maxScale, initial.scale * expectedDistanceRatio));
    const expectedX = mid.x - initial.left - anchor.x * expectedScale;
    const expectedY = mid.y - initial.top - anchor.y * expectedScale;
    await page.waitForFunction(expected => {
      const node = document.querySelector("#songChartContent .song-chart-image");
      const m = new DOMMatrixReadOnly(getComputedStyle(node).transform);
      return Math.abs(m.a - expected.scale) < 0.002 &&
        Math.abs(m.e - expected.x) < 2.5 &&
        Math.abs(m.f - expected.y) < 2.5;
    }, { scale: expectedScale, x: expectedX, y: expectedY }, { timeout: 5000 }).catch(async error => {
      const actual = await page.evaluate(() => {
        const node = document.querySelector("#songChartContent .song-chart-image");
        const m = new DOMMatrixReadOnly(getComputedStyle(node).transform);
        return { scale: m.a, x: m.e, y: m.f, events: window.__chartPointerEvents || [] };
      });
      throw new Error("Pinch transform mismatch: " + JSON.stringify({
        label, expected: { scale: expectedScale, x: expectedX, y: expectedY }, actual, cause: error.message
      }));
    });
    const current = await page.evaluate(() => {
      const node = document.querySelector("#songChartContent .song-chart-image");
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
  let previousScale = await page.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(document.querySelector("#songChartContent .song-chart-image")).transform).a);
  let largestFrameRatio = 1;
  for (let step = 1; step <= 16; step++) {
    const distance = 160 + step * 75;
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [
      { id: 3, x: midpoint.x - distance / 2, y: midpoint.y, radiusX: 2, radiusY: 2, force: 1 },
      { id: 4, x: midpoint.x + distance / 2, y: midpoint.y, radiusX: 2, radiusY: 2, force: 1 }
    ]});
    await page.waitForTimeout(16);
    const nextScale = await page.evaluate(() => new DOMMatrixReadOnly(getComputedStyle(document.querySelector("#songChartContent .song-chart-image")).transform).a);
    const ratio = Math.max(nextScale / previousScale, previousScale / nextScale);
    largestFrameRatio = Math.max(largestFrameRatio, ratio);
    assert.ok(ratio <= 1.5, "fast pinch snapped across at most two compositor frames: ratio=" + ratio);
    previousScale = nextScale;
  }
  await page.waitForFunction(() => {
    const scale = new DOMMatrixReadOnly(getComputedStyle(document.querySelector("#songChartContent .song-chart-image")).transform).a;
    return Math.abs(scale - 6) < 0.002;
  }, null, { timeout: 5000 });

  await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });

  // Verify the last-resort sdvx.in image stack and its four-digit asset IDs.
  await page.keyboard.press("Escape");
  await page.waitForFunction(() => document.querySelector(".song-chart-modal")?.hidden === true);
  forceSdvxFallback = true;
  await page.evaluate(() => {
    const region = document.querySelector("#songRegion");
    region.value = "jp";
    region.dispatchEvent(new Event("input", { bubbles: true }));
    region.dispatchEvent(new Event("change", { bubbles: true }));
  });
  await page.waitForSelector('#songList [data-action="chart"]', { timeout: 30000 });
  await page.locator('#songList [data-action="chart"]').first().click();
  await page.waitForFunction(() => {
    const stack = document.querySelector("#songChartContent .song-chart-sdvx-stack");
    const loading = document.querySelector("#songChartLoading");
    return Boolean(stack && loading?.hidden && stack.querySelectorAll("img").length === 3 &&
      [...stack.querySelectorAll("img")].every(image => image.complete && image.naturalWidth === 400 && image.naturalHeight === 600));
  }, null, { timeout: 30000 });
  const sdvxDiagnostic = await page.evaluate(() => {
    const stack = document.querySelector("#songChartContent .song-chart-sdvx-stack");
    return {
      mode: stack?.dataset.chartRenderMode,
      width: Number(stack?.dataset.chartWidth),
      height: Number(stack?.dataset.chartHeight),
      assets: [...(stack?.querySelectorAll("img") || [])].map(image => new URL(image.src).pathname)
    };
  });
  assert.equal(sdvxDiagnostic.mode, "sdvx-in-raster-fallback");
  assert.equal(sdvxDiagnostic.width, 400);
  assert.equal(sdvxDiagnostic.height, 600);
  assert.deepEqual(sdvxDiagnostic.assets, [
    "/prsk/bg/0001bg.webp",
    "/prsk/obj/data0001exp.webp",
    "/prsk/bg/0001bar.webp"
  ], "sdvx.in fallback must request the exact four-digit song ID and selected difficulty");
  assert.deepEqual(pageErrors, [], "uncaught page errors: " + pageErrors.join("; "));

  // Verify the live publishedAt -> sdvx.in ordinal mapping and real image layers,
  // independently of the mocked fallback exercised above.
  const livePage = await context.newPage();
  const liveCatalogueResponse = await livePage.request.get("https://sekai-world.github.io/sekai-master-db-diff/musics.json");
  assert.equal(liveCatalogueResponse.status(), 200, "live JP music catalogue must be reachable");
  const liveMusics = await liveCatalogueResponse.json();
  const orderedLiveMusics = liveMusics.map((music, originalIndex) => ({ music, originalIndex }));
  orderedLiveMusics.sort((a, b) => {
    const left = a.music?.publishedAt;
    const right = b.music?.publishedAt;
    if (typeof left === "number" && typeof right === "number" && left !== right) return left - right;
    return String(left ?? "").localeCompare(String(right ?? "")) || a.originalIndex - b.originalIndex;
  });
  const imageUrls = [
    "https://sdvx.in/prsk/bg/0071bg.webp",
    "https://sdvx.in/prsk/obj/data0071mst.webp",
    "https://sdvx.in/prsk/bg/0071bar.webp"
  ];
  const imageProbes = await Promise.all(imageUrls.map(async url => {
    const plain = await livePage.request.get(url);
    const referred = await livePage.request.get(url, {
      headers: { referer: "https://sdvx.in/prsk/_/viewer.php?diff=mst&id=0071" }
    });
    return {
      url,
      plainStatus: plain.status(),
      plainType: plain.headers()["content-type"],
      referredStatus: referred.status(),
      referredType: referred.headers()["content-type"]
    };
  }));
  const viewerPage = await context.newPage();
  let viewerDiagnostic;
  try {
    const viewerResponse = await viewerPage.goto("https://sdvx.in/prsk/_/viewer.php?diff=mst&id=0071", {
      waitUntil: "domcontentloaded",
      timeout: 30000
    });
    await viewerPage.waitForTimeout(2500);
    viewerDiagnostic = await viewerPage.evaluate(() => ({
      title: document.title,
      body: document.body?.innerText?.slice(0, 300),
      images: [...document.images].map(image => ({
        src: image.currentSrc || image.src,
        complete: image.complete,
        width: image.naturalWidth,
        height: image.naturalHeight
      })),
      resources: performance.getEntriesByType("resource").map(entry => entry.name).filter(name => name.includes("/prsk/obj/") || name.includes("/prsk/bg/"))
    }));
    viewerDiagnostic.status = viewerResponse?.status() ?? null;
  } catch (error) {
    viewerDiagnostic = { error: String(error) };
  }
  const liveSdvx = {
    song: orderedLiveMusics[70]?.music?.title,
    songId: orderedLiveMusics[70]?.music?.id,
    imageProbes,
    viewer: viewerDiagnostic
  };
  assert.equal(liveSdvx.song, "霽れを待つ", "the 71st publishedAt-ordered JP song must match sdvx.in viewer ID 0071");
  assert.ok(liveSdvx.imageProbes.every(probe => probe.plainStatus === 200 && probe.plainType?.includes("image/webp")),
    "sdvx.in direct chart layer URLs must return real WebP images, not HTML error pages");
  const chartLayers = liveSdvx.viewer.images.filter(image =>
    image.src.includes("/prsk/bg/0071bg.webp") ||
    image.src.includes("/prsk/bg/0071bar.webp") ||
    image.src.includes("/prsk/obj/data0071mst.webp"));
  assert.equal(chartLayers.length, 3, "the live viewer must load all three expected WebP chart layers");
  assert.ok(chartLayers.every(image => image.complete && image.width === 4240 && image.height === 1584),
    "all live chart layers must decode at 4240×1584");
  console.log("LIVE SDVX SOURCE CHECK", JSON.stringify(liveSdvx));
  await viewerPage.close();
  await livePage.close();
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
