import test from "node:test";
import assert from "node:assert/strict";
import {
  ChartSession,
  convertSekaiSus,
  NoteDirection,
  NoteOperateType,
  NoteSimulateJudgement,
  judgementFactor,
  noteWeight,
  comboBonus,
  projectSekaiSoloScore,
  judge,
  NoteJudgementType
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

test("official SUS skill and FEVER markers become timeline events, not playable notes", () => {
  const sus = header +
    "#00018: 11\n" +
    "#00710: 41\n" +
    "#02310: 41\n" +
    "#0631f: 11\n" +
    "#0751f: 21\n";
  const document = convertSekaiSus(sus);
  const { skills, fever } = document.chart.timeline;
  assert.equal(skills.length, 2);
  assert.ok(skills[0].timeMs < skills[1].timeMs);
  assert.equal(fever.length, 1);
  assert.ok(fever[0].endTimeMs > fever[0].startTimeMs);
  const markerTimes = [
    skills[0].timeMs,
    skills[1].timeMs,
    fever[0].startTimeMs,
    fever[0].endTimeMs
  ];
  assert.equal(
    document.chart.notes.some(note =>
      markerTimes.some(timeMs =>
        Math.abs(note.timeMs - timeMs) < 0.001 &&
        (note.laneX === 0 || note.laneX === 15 / 6)
      )
    ),
    false,
    "extended-lane timeline markers must not become hit notes"
  );
});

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

test("PJSK scoring uses official judgement and note-weight ratios", () => {
  assert.equal(judgementFactor(NoteSimulateJudgement.Perfect), 1);
  assert.equal(judgementFactor(NoteSimulateJudgement.Great), 0.7);
  assert.equal(judgementFactor(NoteSimulateJudgement.Good), 0.5);
  assert.equal(judgementFactor(NoteSimulateJudgement.Bad), 0);
  assert.equal(noteWeight(NoteOperateType.Normal, false), 1);
  assert.equal(noteWeight(NoteOperateType.Normal, true), 2);
  assert.equal(noteWeight(NoteOperateType.Flick, true), 3);
  assert.equal(noteWeight(NoteOperateType.Trace, false), 0.1);
  assert.equal(noteWeight(NoteOperateType.Trace, true), 0.2);
});

test("PJSK combo bonus increases once per 100 completed combos and caps at 10%", () => {
  assert.equal(comboBonus(0), 0);
  assert.equal(comboBonus(99), 0);
  assert.equal(comboBonus(100), 0.01);
  assert.equal(comboBonus(199), 0.01);
  assert.equal(comboBonus(200), 0.02);
  assert.equal(comboBonus(1000), 0.1);
  assert.equal(comboBonus(2000), 0.1);
});

test("GOOD breaks combo while GREAT keeps it", () => {
  const document = convertSekaiSus(header + "#00018: 11\n");
  const note = document.chart.notes.find(item => item.sekai?.kind === "tap");
  assert.ok(note);
  const greatSession = new ChartSession(document.chart, { mode: "play", assistLevel: 0 });
  greatSession.update(0);
  greatSession.tap(noteLane(note), note.timeMs + 70, 20);
  assert.equal(greatSession.snapshot().combo, 1);
  assert.equal(greatSession.snapshot().fullCombo, true);

  const goodSession = new ChartSession(document.chart, { mode: "play", assistLevel: 0 });
  goodSession.update(0);
  goodSession.tap(noteLane(note), note.timeMs + 90, 21);
  assert.equal(goodSession.snapshot().combo, 0);
  assert.equal(goodSession.snapshot().fullCombo, false);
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
  const document = convertSekaiSus(header + "#00018: 11\n#00058: 11\n");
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


test("PJSK v3.0.5+ normal tap and critical tap timing windows", () => {
  assert.equal(judge(NoteJudgementType.Normal, 41).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.Normal, 42).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.Normal, -41).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.Normal, -42).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.Normal, 83).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.Normal, 84).judgement, NoteSimulateJudgement.Good);
  assert.equal(judge(NoteJudgementType.Normal, 108).judgement, NoteSimulateJudgement.Good);
  assert.equal(judge(NoteJudgementType.Normal, 109).judgement, NoteSimulateJudgement.Bad);
  assert.equal(judge(NoteJudgementType.Normal, 125).judgement, NoteSimulateJudgement.Bad);
  assert.equal(judge(NoteJudgementType.Normal, 126).judgement, NoteSimulateJudgement.Miss);

  assert.equal(judge(NoteJudgementType.EasyNormal, 55).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.EasyNormal, 56).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.EasyNormal, 75).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.EasyNormal, 76).judgement, NoteSimulateJudgement.Good);
});

test("PJSK v3.0.5+ flick windows are asymmetric and critical flick has its own PERFECT width", () => {
  assert.equal(judge(NoteJudgementType.Flick, -108).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.Flick, -109).judgement, NoteSimulateJudgement.Good);
  assert.equal(judge(NoteJudgementType.Flick, 125).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.Flick, 126).judgement, NoteSimulateJudgement.Good);
  assert.equal(judge(NoteJudgementType.Flick, 133).judgement, NoteSimulateJudgement.Good);
  assert.equal(judge(NoteJudgementType.Flick, 134).judgement, NoteSimulateJudgement.Bad);
  assert.equal(judge(NoteJudgementType.Flick, 141).judgement, NoteSimulateJudgement.Bad);
  assert.equal(judge(NoteJudgementType.Flick, 142).judgement, NoteSimulateJudgement.Miss);
  assert.equal(judge(NoteJudgementType.Flick, 58, 0, true).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.Flick, 59, 0, true).judgement, NoteSimulateJudgement.Great);
});

test("PJSK v3.0.5+ slide-end and trace windows use their own asymmetric timing", () => {
  assert.equal(judge(NoteJudgementType.SlideEnd, -58).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.SlideEnd, -59).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.SlideEnd, 66).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.SlideEnd, 67).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.SlideEnd, 133).judgement, NoteSimulateJudgement.Great);
  assert.equal(judge(NoteJudgementType.SlideEnd, 134).judgement, NoteSimulateJudgement.Good);
  assert.equal(judge(NoteJudgementType.SlideEnd, 141).judgement, NoteSimulateJudgement.Good);
  assert.equal(judge(NoteJudgementType.SlideEnd, 142).judgement, NoteSimulateJudgement.Miss);
  assert.equal(judge(NoteJudgementType.SlideEndFlick, 66).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.SlideEndFlick, 67).judgement, NoteSimulateJudgement.Great);

  assert.equal(judge(NoteJudgementType.Trace, -83).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.Trace, 83).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.Trace, 84).judgement, NoteSimulateJudgement.Miss);
  assert.equal(judge(NoteJudgementType.SlideEndTrace, -108).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.SlideEndTrace, 133).judgement, NoteSimulateJudgement.Perfect);
  assert.equal(judge(NoteJudgementType.SlideEndTrace, 134).judgement, NoteSimulateJudgement.Miss);
});


test("renderer-reported note events are rejudged by the PJSK session and cannot score twice", () => {
  const document = convertSekaiSus(header + "#00018: 11\n");
  const note = document.chart.notes.find(item => item.sekai?.kind === "tap");
  assert.ok(note);
  const session = new ChartSession(document.chart, { mode: "play", assistLevel: 0 });
  const events = [];
  session.on("judgement", event => events.push(event));

  const perfect = session.applyExternalJudgement(note.id, note.timeMs + 41);
  assert.equal(perfect?.judgement, NoteSimulateJudgement.Perfect);
  assert.equal(perfect?.diffMs, 41);
  assert.equal(perfect?.combo, 1);
  assert.equal(events.length, 1);

  assert.equal(session.applyExternalJudgement(note.id, note.timeMs + 41), null);
  assert.equal(events.length, 1);

  const offsetSession = new ChartSession(document.chart, {
    mode: "play",
    assistLevel: 0,
    judgementOffsetMs: 18
  });
  const late = offsetSession.applyExternalJudgement(note.id, note.timeMs + 20);
  assert.equal(late?.diffMs, 38);
  assert.equal(late?.judgement, NoteSimulateJudgement.Perfect);
});


test("Project SEKAI solo base score uses team power, weighted note total and song level", () => {
  assert.equal(projectSekaiSoloScore(1, 1, 100000, 5), 400000);
  assert.equal(projectSekaiSoloScore(1, 1, 100000, 25), 440000);
  assert.equal(projectSekaiSoloScore(0.7, 1, 100000, 25), 308000);
  assert.equal(projectSekaiSoloScore(1, 0, 100000, 25), 0);
});

test("ChartSession switches from normalized practice score to PJSK solo base score", () => {
  const document = convertSekaiSus(header + "#00018: 11\n");
  const note = document.chart.notes.find(item => item.sekai?.kind === "tap");
  assert.ok(note);
  const session = new ChartSession(document.chart, {
    mode: "play",
    assistLevel: 0,
    totalPower: 100000,
    musicLevel: 25
  });
  const event = session.applyExternalJudgement(note.id, note.timeMs);
  assert.equal(event?.score, 440000);
  const updated = session.setScoringConfig({ totalPower: 200000 });
  assert.equal(updated.score, 880000);
  assert.equal(updated.combo, 1);
});


test("PJSK multiplayer FEVER applies x1.5 only inside the chart fever section", () => {
  const document = convertSekaiSus(header + "#00018: 11\\n");
  document.chart.timeline.fever.push({
    index: 0,
    startTick: 0,
    endTick: 480,
    startTimeMs: 0,
    endTimeMs: 500
  });
  const note = document.chart.notes.find(item => item.sekai?.kind === "tap");
  assert.ok(note);
  const withFever = new ChartSession(document.chart, {
    mode: "play",
    totalPower: 100000,
    musicLevel: 5,
    feverEnabled: true
  });
  const feverEvent = withFever.applyExternalJudgement(note.id, note.timeMs);
  assert.equal(feverEvent?.score, 600000);

  const withoutFever = new ChartSession(document.chart, {
    mode: "play",
    totalPower: 100000,
    musicLevel: 5,
    feverEnabled: false
  });
  const normalEvent = withoutFever.applyExternalJudgement(note.id, note.timeMs);
  assert.equal(normalEvent?.score, 400000);
});
