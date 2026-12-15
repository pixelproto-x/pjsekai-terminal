import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("practice room embeds Sonolus and removes the custom rhythm-game renderer", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  const css = await readFile(new URL("../../dojo.css", import.meta.url), "utf8");
  assert.ok(html.includes('id="dojoSonolusFrame"'));
  assert.ok(html.includes('src="https://sonolus.com/web/"'));
  assert.ok(html.includes('allow="autoplay; fullscreen"'));
  assert.ok(html.includes("https://sonolus.sevenc7c.com"));
  assert.ok(!html.includes('id="dojoCanvas"'));
  assert.ok(!script.includes("requestAnimationFrame"));
  assert.ok(!script.includes("drawChart("));
  assert.ok(!css.includes("#dojoCanvas"));
});

test("practice room retains chart analysis, A-B markers and local offset calibration", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  for (const id of ["dojoFile","dojoNoteCount","dojoDuration","dojoAverageNps","dojoPeakNps","dojoLaneHeatmap","dojoSections","dojoStart","dojoEnd","dojoApplyRange","dojoCopyRange","dojoMetronomeStart","dojoTap","dojoTapProgress"]) {
    assert.ok(html.includes('id="' + id + '"'));
  }
  for (const feature of ["normalizeNotes","analyze","laneCounts","updateRangeStatus","pjskApOffsetV1","scheduleBeat","calculateEventPoints","boostMultipliers","updateStaminaCountdown"]) {
    assert.ok(script.includes(feature));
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
