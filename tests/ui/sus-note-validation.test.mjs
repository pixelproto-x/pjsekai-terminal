import assert from "node:assert/strict";
import { sanitizeOfficialSusNotes } from "../../src/songs/sus-note-validation.mjs";

assert.equal(
  sanitizeOfficialSusNotes("#00011:010011"),
  "#00011:000011",
  "unknown tap type zero is converted to an empty SUS cell while valid taps remain",
);
assert.equal(
  sanitizeOfficialSusNotes("#000310:010211"),
  "#000310:000011",
  "invalid slide types and zero-width slides are removed without shifting valid notes",
);
assert.equal(
  sanitizeOfficialSusNotes("#00050:710611"),
  "#00050:000011",
  "unsupported directional types are not passed to the renderer as flick notes",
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
  "#00011:1121314151617181",
  "all defined tap note types are retained",
);

console.log("Official SUS note validation tests passed.");
