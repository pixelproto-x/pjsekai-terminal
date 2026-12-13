import assert from "node:assert/strict";
import { sanitizeOfficialSusNotes } from "../../src/songs/sus-note-validation.mjs";

assert.equal(
  sanitizeOfficialSusNotes("  #00011: 01  "),
  "#00011:00",
  "leading and trailing SUS whitespace is normalized before cell offsets are checked",
);
assert.equal(
  sanitizeOfficialSusNotes("#00011:010011"),
  "#00011:000011",
  "unknown tap type zero is converted to an empty SUS cell while valid taps remain",
);
assert.equal(
  sanitizeOfficialSusNotes("#00012:31"),
  "#00012:71",
  "tap code 3 is normalized to a non-rendering slide-skip marker, not a visible flick/tap",
);
assert.equal(
  sanitizeOfficialSusNotes("#00012:41"),
  "#00012:00",
  "skill code 4 on a playable lane is not drawn as a normal tap",
);
assert.equal(
  sanitizeOfficialSusNotes("#00001:41"),
  "#00001:41",
  "skill code 4 on dedicated lane 0 remains available to become a skill event",
);
assert.equal(
  sanitizeOfficialSusNotes("#00052:21"),
  "#00052:00",
  "unpaired down-direction metadata is not rendered as a fake flick",
);
assert.equal(
  sanitizeOfficialSusNotes("#000320:11\n#00052:21"),
  "#000320:11\n#00052:21",
  "down-direction metadata remains when it is attached to a slide point at the same time and lane",
);
assert.equal(
  sanitizeOfficialSusNotes("#000320:11\n#00053:51"),
  "#000320:11\n#00053:00",
  "directional curve metadata on a different lane is removed",
);
assert.equal(
  sanitizeOfficialSusNotes("#000310:010211"),
  "#000310:000011",
  "invalid slide types and zero-width slides are removed without shifting valid notes",
);
assert.equal(
  sanitizeOfficialSusNotes("#000900:010211"),
  "#000900:000011",
  "decorative slide channels only retain valid slide encodings",
);
assert.equal(
  sanitizeOfficialSusNotes("#00011:01,1.25 11,0.8"),
  "#00011:00,1.25 11,0.8",
  "speed modifiers and cell timing are preserved when an invalid cell is cleared",
);
assert.equal(
  sanitizeOfficialSusNotes("#BPM01:120\n#00002:4\n// comment\n"),
  "#BPM01:120\n#00002:4\n// comment\n",
  "BPM, bar-length, comments, and line endings are left unchanged",
);
assert.equal(
  sanitizeOfficialSusNotes("#00011:1121314151617181"),
  "#00011:1121710051617181",
  "tap type 3 is converted to a skip marker and type 4 is removed outside the skill lane",
);

console.log("Official SUS note validation tests passed.");
