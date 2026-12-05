import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("practice room exposes chart analysis, speed, mirror, section loops and offset calibration", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  for (const id of ["dojoFile", "dojoCanvas", "dojoSpeed", "dojoMirror", "dojoStart", "dojoEnd", "dojoMetronomeStart", "dojoTap", "dojoLaneHeatmap", "epNextRecovery", "epStaminaCountdown", "epMode", "epRate", "epScore", "epPower", "epBonus", "epBoost", "epCurrent", "epTarget", "epLife", "epCalculate"]) {
    assert.ok(html.includes('id="' + id + '"'));
  }
  for (const feature of ["normalizeNotes", "analyze", "togglePlayback", "lanePosition", "scheduleBeat", "median", "calculateEventPoints", "boostMultipliers", "laneCounts", "updateStaminaCountdown"]) {
    assert.ok(script.includes(feature));
  }
});

test("practice room keeps calibration local and does not require paid services", async () => {
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  assert.ok(script.includes("pjskApOffsetV1"));
  assert.ok(script.includes("localStorage"));
  assert.ok(!/stripe|subscription|billing|paid api/i.test(script));
});
test("event calculator uses the free event point formula and estimates stamina recovery", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  for (const id of ["epSongSeconds", "epInterval", "epStamina", "epResult"]) assert.ok(html.includes('id="' + id + '"'));
  assert.ok(script.includes("Math.floor((score + 0.075 * power * 5) / 17000) + 123"));
  assert.ok(script.includes("Math.floor(score / 20000)"));
  assert.ok(script.includes("hours * 2"));
  assert.ok(script.includes("Math.min(135, Math.max(125, 115 + life / 50))"));
});
