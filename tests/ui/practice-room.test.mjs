import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

test("practice room exposes chart analysis, speed, mirror, section loops and offset calibration", async () => {
  const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  for (const id of ["dojoFile", "dojoCanvas", "dojoSpeed", "dojoMirror", "dojoStart", "dojoEnd", "dojoMetronomeStart", "dojoTap"]) {
    assert.ok(html.includes('id="' + id + '"'));
  }
  for (const feature of ["normalizeNotes", "analyze", "togglePlayback", "lanePosition", "scheduleBeat", "median"]) {
    assert.ok(script.includes(feature));
  }
});

test("practice room keeps calibration local and does not require paid services", async () => {
  const script = await readFile(new URL("../../dojo.js", import.meta.url), "utf8");
  assert.ok(script.includes("pjskApOffsetV1"));
  assert.ok(script.includes("localStorage"));
  assert.ok(!/stripe|subscription|billing|paid api/i.test(script));
});