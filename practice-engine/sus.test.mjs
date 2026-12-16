import test from "node:test";
import assert from "node:assert/strict";
import { susToUSC } from "./sus.mjs";

const header = `#TITLE "Practice Engine Test"
#REQUEST "ticks_per_beat 480"
#BPM01: 120
#00002: 4
#00008: 01
`;

test("parses a normal tap note and maps it to the center lane", () => {
  const usc = susToUSC(header + "#00018: 11\n");
  const note = usc.objects.find(x => x.type === "single");
  assert.ok(note);
  assert.equal(note.lane, 0.5);
  assert.equal(note.critical, false);
  assert.equal(note.trace, false);
  assert.equal(note.beat, 0);
});

test("parses critical trace note attributes", () => {
  const usc = susToUSC(header + "#00018: 61\n");
  const note = usc.objects.find(x => x.type === "single");
  assert.ok(note);
  assert.equal(note.trace, true);
  assert.equal(note.critical, true);
});

test("parses directional flick overlay", () => {
  const usc = susToUSC(header + "#00018: 11\n#00058: 11\n");
  const note = usc.objects.find(x => x.type === "single");
  assert.equal(note.direction, "up");
});

test("parses an active slide with start and end connections", () => {
  const sus = header + "#00102: 4\n#00038a: 11\n#00138a: 21\n";
  const usc = susToUSC(sus);
  const slide = usc.objects.find(x => x.type === "slide");
  assert.ok(slide);
  assert.equal(slide.active, true);
  assert.equal(slide.connections[0].type, "start");
  assert.equal(slide.connections.at(-1).type, "end");
  assert.ok(slide.connections.at(-1).beat > slide.connections[0].beat);
});

test("rejects invalid ticks-per-beat metadata", () => {
  assert.throws(() => susToUSC('#REQUEST "ticks_per_beat nope"\n#BPM01: 120\n#00002: 4\n#00008: 01\n'), /ticks_per_beat/);
});
