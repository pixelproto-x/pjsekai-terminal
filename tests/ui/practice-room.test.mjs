import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("practice room embeds the native browser engine instead of Sonolus", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const engineHtml = await readFile(new URL("../../practice-engine/index.html", import.meta.url), "utf8");
  const engine = await readFile(new URL("../../practice-engine/game.mjs", import.meta.url), "utf8");
  const css = await readFile(new URL("../../dojo.css", import.meta.url), "utf8");
  assert.ok(html.includes('id="dojoBrowserEngineFrame"'));
  assert.match(html, /src="\.\/practice-engine\/\?embed=1(?:&amp;v=[^"]+)?"/);
  assert.ok(html.includes('allow="autoplay; fullscreen"'));
  assert.ok(engineHtml.includes('id="stage"'));
  assert.ok(engine.includes("ChartSession"));
  assert.ok(engine.includes("convertSekaiSus"));
  assert.ok(engine.includes("handlePointerDown"));
  assert.ok(engine.includes("handlePointerMove"));
  assert.ok(engine.includes("handlePointerUp"));
  assert.ok(!html.includes('id="dojoSonolusFrame"'));
  assert.ok(!html.includes("https://sonolus.com/web/"));
  assert.ok(!css.includes("#dojoCanvas"));
});

test("practice room retains chart analysis, section markers and offset calibration", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  const engineHtml = await readFile(new URL("../../practice-engine/index.html", import.meta.url), "utf8");
  const engine = await readFile(new URL("../../practice-engine/game.mjs", import.meta.url), "utf8");
  for (const id of ["dojoBrowserEngineFrame","dojoFile","dojoNoteCount","dojoDuration","dojoAverageNps","dojoPeakNps","dojoLaneHeatmap","dojoSections","dojoStart","dojoEnd","dojoApplyRange","dojoCopyRange","dojoMetronomeStart","dojoTap","dojoTapProgress"]) {
    assert.ok(html.includes('id="' + id + '"'), id + " exists");
  }
  for (const feature of ["normalizeNotes","analyze","laneCounts","updateRangeStatus","pjskApOffsetV1","scheduleBeat"]) {
    assert.ok(script.includes(feature), feature + " is implemented");
  }
  for (const id of ["mirror","sudden","hidden","loopA","loopB","localAudio","fullscreen"]) {
    assert.ok(engineHtml.includes('id="' + id + '"'), id + " control exists in the native player");
  }
  for (const feature of ["state.loop","state.localAudioFile","requestFullscreen","session.tap","session.trace","session.flick"]) {
    assert.ok(engine.includes(feature), feature + " is implemented by the native player");
  }
  assert.ok(script.includes("localStorage"));
});

test("practice room keeps the event and stamina calculator without paid services", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  for (const id of ["epMode","epRate","epScore","epPower","epBonus","epBoost","epCurrent","epTarget","epLife","epCalculate","epNextRecovery","epStaminaCountdown"]) {
    assert.ok(html.includes('id="' + id + '"'));
  }
  assert.ok(script.includes("Math.floor((score+.075*power*5)/17000)+123"));
  assert.ok(script.includes("hours*2"));
  assert.ok(!/stripe|subscription|billing|paid api/i.test(script));
});
