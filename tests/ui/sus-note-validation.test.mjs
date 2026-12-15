import assert from "node:assert/strict";
import { sanitizeOfficialSusNotes } from "../../src/songs/sus-note-validation.mjs";

const officialSus = [
  "#TITLE Example",
  "#BPM01:120",
  "#00011:1121314151617181",
  "#00052:21",
  "#000320:11",
  "#00002:4",
  "// keep source comments and spacing",
  "",
].join("\n");

assert.equal(
  sanitizeOfficialSusNotes(officialSus),
  officialSus,
  "official SUS note types, directional data, timing, metadata, and whitespace must remain unchanged",
);
assert.equal(sanitizeOfficialSusNotes(null), "");
assert.equal(sanitizeOfficialSusNotes(undefined), "");
console.log("Official SUS pass-through tests passed.");
