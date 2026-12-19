import test from "node:test";
import assert from "node:assert/strict";
import {
  ChartSession,
  convertSekaiSus,
  NoteDirection,
  NoteSimulateJudgement
} from "./engine.bundle.js";

const header = `#TITLE "Cassiopeia adapter test"
#REQUEST "ticks_per_beat 480"
#BPM01: 120
#00002: 4
#00008: 01
`;

function noteLane(note) {
  return note.pos + note.size / 2 - 0.5;
}

test("official SUS adapter converts a tap into a playable chart document", () => {
  const document = convertSekaiSus(header + "#00018: 11\n");
  const note = document.chart.notes.find(item => item.sekai?.kind === "tap");
  assert.ok(note);
  assert.equal(note.judged, true);
  assert.equal(note.visible, true);
  assert.equal(document.chart.bpmChanges[0].bpm, 120);
  assert.equal(document.chart.lines.length, 0);
});

test("Cassiopeia judges a converted tap with its native timing policy", () => {
  const document = convertSekaiSus(header + "#00018: 11\n");
  const note = document.chart.notes.find(item => item.sekai?.kind === "tap");
  const session = new ChartSession(document.chart, { mode: "play", assistLevel: 0 });
  let result = null;
  session.on("judgement", event => { result = event; });
  session.update(0);
  session.tap(noteLane(note), note.timeMs, 7);
  const snapshot = session.update(note.timeMs + 1);
  assert.ok(result);
  assert.equal(result.judgement, NoteSimulateJudgement.Perfect);
  assert.equal(snapshot.combo, 1);
  assert.equal(snapshot.processed, 1);
});

test("directional SUS flicks require flick input, not an ordinary tap", () => {
  const document = convertSekaiSus(header + "#00018: 11\n#00058: 11\n");
  const note = document.chart.notes.find(item => item.sekai?.kind === "flick");
  assert.ok(note);
  const session = new ChartSession(document.chart, { mode: "play", assistLevel: 0 });
  let result = null;
  session.on("judgement", event => { result = event; });
  session.update(0);
  session.tap(noteLane(note), note.timeMs, 8);
  assert.equal(result, null);
  session.flick(noteLane(note), { dx: 0, dy: -1 }, note.timeMs, 8);
  assert.equal(result?.judgement, NoteSimulateJudgement.Perfect);
});

test("directional flicks reject the opposite horizontal swipe", () => {
  const document = convertSekaiSus(header + "#00018: 11\\n#00058: 11\\n");
  const note = document.chart.notes.find(item => item.sekai?.kind === "flick");
  assert.ok(note);
  note.direction = NoteDirection.Left;
  const session = new ChartSession(document.chart, { mode: "play", assistLevel: 0 });
  session.update(0);
  const wrongWay = session.flick(noteLane(note), { dx: 1, dy: 0 }, note.timeMs, 10);
  assert.equal(wrongWay, null, "a rightward swipe must not activate a left-directed flick");
  const correctWay = session.flick(noteLane(note), { dx: -1, dy: 0 }, note.timeMs, 10);
  assert.equal(correctWay?.judgement, NoteSimulateJudgement.Perfect);
});

test("SUS slide channels create a held long line that Cassiopeia can judge", () => {
  const sus = header + "#00102: 4\n#00038a: 11\n#00138a: 21\n";
  const document = convertSekaiSus(sus);
  const line = document.chart.lines.find(item => item.kind === "long");
  assert.ok(line);
  const head = document.chart.notes.find(item => item.id === line.noteIds[0]);
  const tail = document.chart.notes.find(item => item.id === line.noteIds.at(-1));
  assert.ok(head && tail);
  const session = new ChartSession(document.chart, { mode: "play", assistLevel: 0 });
  session.update(head.timeMs - 1);
  const startEvent = session.tap(noteLane(head), head.timeMs, 9);
  assert.ok(startEvent, "slide head should accept a press");
  session.update(head.timeMs + 1);
  const snapshot = session.update(tail.timeMs + 1);
  assert.equal(snapshot.fullCombo, true);
  assert.ok(snapshot.combo >= 2);
});
