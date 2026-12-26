// practice-engine/vendor/cassiopeia/core/enums.ts
var NoteOperateType = /* @__PURE__ */ ((NoteOperateType2) => {
  NoteOperateType2[NoteOperateType2["None"] = 0] = "None";
  NoteOperateType2[NoteOperateType2["Normal"] = 1] = "Normal";
  NoteOperateType2[NoteOperateType2["SlideBegin"] = 20] = "SlideBegin";
  NoteOperateType2[NoteOperateType2["SlideConnection"] = 21] = "SlideConnection";
  NoteOperateType2[NoteOperateType2["SlideEnd"] = 22] = "SlideEnd";
  NoteOperateType2[NoteOperateType2["Flick"] = 40] = "Flick";
  NoteOperateType2[NoteOperateType2["SlideBeginFlick"] = 41] = "SlideBeginFlick";
  NoteOperateType2[NoteOperateType2["SlideEndFlick"] = 42] = "SlideEndFlick";
  NoteOperateType2[NoteOperateType2["Trace"] = 60] = "Trace";
  NoteOperateType2[NoteOperateType2["SlideBeginTrace"] = 61] = "SlideBeginTrace";
  NoteOperateType2[NoteOperateType2["SlideEndTrace"] = 62] = "SlideEndTrace";
  NoteOperateType2[NoteOperateType2["SlideConnectionTrace"] = 63] = "SlideConnectionTrace";
  NoteOperateType2[NoteOperateType2["HiddenSlideBegin"] = 80] = "HiddenSlideBegin";
  NoteOperateType2[NoteOperateType2["HiddenSlideEnd"] = 82] = "HiddenSlideEnd";
  NoteOperateType2[NoteOperateType2["GuideBegin"] = 100] = "GuideBegin";
  NoteOperateType2[NoteOperateType2["GuideBeginNormal"] = 101] = "GuideBeginNormal";
  NoteOperateType2[NoteOperateType2["GuideBeginFlick"] = 102] = "GuideBeginFlick";
  NoteOperateType2[NoteOperateType2["GuideEnd"] = 103] = "GuideEnd";
  NoteOperateType2[NoteOperateType2["GuideBeginTrace"] = 104] = "GuideBeginTrace";
  NoteOperateType2[NoteOperateType2["GuideEndTrace"] = 105] = "GuideEndTrace";
  NoteOperateType2[NoteOperateType2["Combo"] = 120] = "Combo";
  NoteOperateType2[NoteOperateType2["ComboSkip"] = 121] = "ComboSkip";
  NoteOperateType2[NoteOperateType2["Hidden"] = 122] = "Hidden";
  NoteOperateType2[NoteOperateType2["InvalidHidden"] = 123] = "InvalidHidden";
  return NoteOperateType2;
})(NoteOperateType || {});
var JudgementAreaOffsetType = /* @__PURE__ */ ((JudgementAreaOffsetType2) => {
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["Default"] = 0] = "Default";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["Slide"] = 1] = "Slide";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["SlideBegin"] = 2] = "SlideBegin";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["SlideEnd"] = 3] = "SlideEnd";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["Flick"] = 4] = "Flick";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["Trace"] = 5] = "Trace";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["SlideMin"] = 6] = "SlideMin";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["SlideMax"] = 7] = "SlideMax";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["EasyDefault"] = 8] = "EasyDefault";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["EasySlideBegin"] = 9] = "EasySlideBegin";
  JudgementAreaOffsetType2[JudgementAreaOffsetType2["EnumMax"] = 10] = "EnumMax";
  return JudgementAreaOffsetType2;
})(JudgementAreaOffsetType || {});
var NoteJudgementType = /* @__PURE__ */ ((NoteJudgementType3) => {
  NoteJudgementType3[NoteJudgementType3["None"] = 0] = "None";
  NoteJudgementType3[NoteJudgementType3["Normal"] = 1] = "Normal";
  NoteJudgementType3[NoteJudgementType3["EasyNormal"] = 2] = "EasyNormal";
  NoteJudgementType3[NoteJudgementType3["Flick"] = 5] = "Flick";
  NoteJudgementType3[NoteJudgementType3["SlideBegin"] = 10] = "SlideBegin";
  NoteJudgementType3[NoteJudgementType3["SlideEnd"] = 11] = "SlideEnd";
  NoteJudgementType3[NoteJudgementType3["SlideEndFlick"] = 12] = "SlideEndFlick";
  NoteJudgementType3[NoteJudgementType3["SlideBeginEasy"] = 15] = "SlideBeginEasy";
  NoteJudgementType3[NoteJudgementType3["Trace"] = 21] = "Trace";
  NoteJudgementType3[NoteJudgementType3["SlideEndTrace"] = 22] = "SlideEndTrace";
  return NoteJudgementType3;
})(NoteJudgementType || {});
var NoteDirection = /* @__PURE__ */ ((NoteDirection2) => {
  NoteDirection2[NoteDirection2["Normal"] = 0] = "Normal";
  NoteDirection2[NoteDirection2["Left"] = 1] = "Left";
  NoteDirection2[NoteDirection2["Right"] = 2] = "Right";
  return NoteDirection2;
})(NoteDirection || {});
var NoteSimulateJudgement = /* @__PURE__ */ ((NoteSimulateJudgement2) => {
  NoteSimulateJudgement2[NoteSimulateJudgement2["None"] = -1] = "None";
  NoteSimulateJudgement2[NoteSimulateJudgement2["Wait"] = 0] = "Wait";
  NoteSimulateJudgement2[NoteSimulateJudgement2["Miss"] = 1] = "Miss";
  NoteSimulateJudgement2[NoteSimulateJudgement2["Bad"] = 2] = "Bad";
  NoteSimulateJudgement2[NoteSimulateJudgement2["Good"] = 3] = "Good";
  NoteSimulateJudgement2[NoteSimulateJudgement2["Great"] = 4] = "Great";
  NoteSimulateJudgement2[NoteSimulateJudgement2["Perfect"] = 5] = "Perfect";
  NoteSimulateJudgement2[NoteSimulateJudgement2["Just"] = 6] = "Just";
  NoteSimulateJudgement2[NoteSimulateJudgement2["Pass"] = 7] = "Pass";
  return NoteSimulateJudgement2;
})(NoteSimulateJudgement || {});

// practice-engine/vendor/cassiopeia/core/scoring.ts
var TEN_PERCENT_TYPES = /* @__PURE__ */ new Set([
  21 /* SlideConnection */,
  60 /* Trace */,
  61 /* SlideBeginTrace */,
  62 /* SlideEndTrace */,
  63 /* SlideConnectionTrace */,
  104 /* GuideBeginTrace */,
  105 /* GuideEndTrace */,
  120 /* Combo */
]);
var FLICK_TYPES = /* @__PURE__ */ new Set([
  40 /* Flick */,
  41 /* SlideBeginFlick */,
  42 /* SlideEndFlick */,
  102 /* GuideBeginFlick */
]);
function perfectCeilingAtNoteTimes(notes) {
  let total = 0, count = 0, prior = 0, time = Number.NaN, groupWeightTenths = 0;
  for (const note of notes) {
    if (note.timeMs !== time) {
      total += groupWeightTenths * (1 + comboBonus(prior)) / 10;
      time = note.timeMs;
      prior = count;
      groupWeightTenths = 0;
    }
    groupWeightTenths += Math.round(noteWeight(note.operateType, note.critical) * 10);
    count++;
  }
  return total + groupWeightTenths * (1 + comboBonus(prior)) / 10;
}
var LIFE_BASE = 1e3;
function judgementFactor(judgement) {
  if (judgement === 6 /* Just */ || judgement === 5 /* Perfect */) return 1;
  if (judgement === 4 /* Great */) return 0.7;
  if (judgement === 3 /* Good */) return 0.5;
  return 0;
}
function noteWeight(type, critical = false) {
  if (TEN_PERCENT_TYPES.has(type)) return critical ? 0.2 : 0.1;
  if (!critical) return 1;
  return FLICK_TYPES.has(type) ? 3 : 2;
}
function comboBonus(previousCombo) {
  return Math.min(Math.max(0, Math.floor(previousCombo / 100)), 10) * 0.01;
}
function contribution(judgement, type, previousCombo, critical = false) {
  return judgementFactor(judgement) * noteWeight(type, critical) * (1 + comboBonus(previousCombo));
}
function perfectCeiling(notes) {
  return notes.reduce((sum, value, index) => {
    const note = typeof value === "number" ? { operateType: value, critical: false } : value;
    return sum + noteWeight(note.operateType, note.critical) * (1 + comboBonus(index));
  }, 0);
}
function normalizeScore(contributionSum, ceiling, life) {
  if (ceiling <= 0) return 0;
  void life;
  return Math.round(1e6 * contributionSum / ceiling);
}
function projectSekaiSoloScore(contributionSum, weightedNoteTotal, totalPower, musicLevel) {
  if (![contributionSum, weightedNoteTotal, totalPower, musicLevel].every(Number.isFinite))
    throw new TypeError("PJSK score inputs must be finite.");
  if (contributionSum < 0 || weightedNoteTotal < 0 || totalPower < 0 || musicLevel < 1 || musicLevel > 50)
    throw new RangeError("PJSK score inputs are outside their supported range.");
  if (weightedNoteTotal === 0 || totalPower === 0) return 0;
  const levelMultiplier = 1 + 5e-3 * (musicLevel - 5);
  return Math.floor(totalPower * 4 * levelMultiplier * contributionSum / weightedNoteTotal);
}
function lifeDamage(judgement, type, critical = false) {
  if (judgement === 2 /* Bad */) return 50;
  if (judgement === 1 /* Miss */) {
    return type !== void 0 && TEN_PERCENT_TYPES.has(type) && !critical ? 40 : 80;
  }
  return 0;
}
function incrementsCombo(judgement) {
  return judgement >= 4 /* Great */ && judgement <= 6 /* Just */;
}
function breaksCombo(judgement) {
  return judgement === 3 /* Good */ || judgement === 2 /* Bad */ || judgement === 1 /* Miss */;
}

// practice-engine/vendor/cassiopeia/core/assist.ts
var DEFAULT_ASSIST_LEVEL = 0;
var MIN_ASSIST_LEVEL = 0;
var MAX_ASSIST_LEVEL = 5;
var SLIDE_OFFSET_MIN_NOTE_WIDTH = 4;
var SLIDE_OFFSET_MAX_NOTE_WIDTH = 5;
var N = NoteJudgementType;
var J = NoteSimulateJudgement;
var A = JudgementAreaOffsetType;
function window(priority, judgement, before, after) {
  return Object.freeze({ priority, judgement, before, after });
}
function windows(...entries) {
  return Object.freeze(entries);
}
function normalWindows(perfect, great, good, bad) {
  return windows(
    window(2, J.Perfect, perfect, perfect),
    window(3, J.Great, great, great),
    window(4, J.Good, good, good),
    window(5, J.Bad, bad, bad),
    window(6, J.Miss, bad, bad)
  );
}
function flickWindows(perfect, greatBefore, greatAfter, goodBefore, goodAfter, badBefore, badAfter) {
  return windows(
    window(2, J.Perfect, perfect, perfect),
    window(3, J.Great, greatBefore, greatAfter),
    window(4, J.Good, goodBefore, goodAfter),
    window(5, J.Bad, badBefore, badAfter),
    window(6, J.Miss, badBefore, badAfter)
  );
}
function slideEndWindows(perfectBefore, perfectAfter, greatBefore, greatAfter, goodBefore, goodAfter) {
  return windows(
    window(2, J.Perfect, perfectBefore, perfectAfter),
    window(3, J.Great, greatBefore, greatAfter),
    window(4, J.Good, goodBefore, goodAfter),
    window(6, J.Miss, goodBefore, goodAfter)
  );
}
function easyWindows(perfect, great, good, bad) {
  return normalWindows(perfect, great, good, bad);
}
function traceWindows(perfectBefore, perfectAfter) {
  return windows(
    window(2, J.Perfect, perfectBefore, perfectAfter),
    window(6, J.Miss, perfectBefore, perfectAfter)
  );
}
function timingTable(normal, flick, slideEndFlick, slideEnd, easy, trace, slideBegin = normal, slideEndTrace = trace) {
  return Object.freeze({
    [N.Normal]: normal,
    [N.EasyNormal]: easy,
    [N.Flick]: flick,
    [N.SlideBegin]: slideBegin,
    [N.SlideEnd]: slideEnd,
    [N.SlideEndFlick]: slideEndFlick,
    [N.SlideBeginEasy]: easy,
    [N.Trace]: trace,
    [N.SlideEndTrace]: slideEndTrace
  });
}
var NORMAL_0 = normalWindows(41.6667, 83.3333, 108.3333, 125);
var NORMAL_1 = normalWindows(46.6667, 88.3333, 113.3333, 130);
var NORMAL_2 = normalWindows(51.6667, 93.3333, 118.3333, 135);
var NORMAL_3 = normalWindows(56.6667, 98.3333, 123.3333, 140);
var NORMAL_4 = normalWindows(61.6667, 103.3333, 128.3333, 145);
var NORMAL_5 = normalWindows(66.6667, 108.3333, 133.3333, 150);
var FLICK_0 = flickWindows(41.6667, 108.3333, 125, 116.6667, 133.3333, 125, 141.6667);
var FLICK_1 = flickWindows(46.6667, 113.3333, 130, 121.6667, 138.3333, 130, 146.6667);
var FLICK_2 = flickWindows(51.6667, 118.3333, 135, 126.6667, 143.3333, 135, 151.6667);
var FLICK_3 = flickWindows(56.6667, 123.3333, 140, 131.6667, 148.3333, 140, 156.6667);
var FLICK_4 = flickWindows(61.6667, 128.3333, 145, 136.6667, 153.3333, 145, 161.6667);
var FLICK_5 = flickWindows(66.6667, 133.3333, 150, 141.6667, 158.3333, 150, 166.6667);
var SLIDE_END_0 = slideEndWindows(58.3333, 66.6667, 108.3333, 133.3333, 125, 141.6667);
var SLIDE_END_1 = slideEndWindows(63.3333, 71.6667, 113.3333, 138.3333, 130, 146.6667);
var SLIDE_END_2 = slideEndWindows(68.3333, 76.6667, 118.3333, 143.3333, 135, 151.6667);
var SLIDE_END_3 = slideEndWindows(73.3333, 81.6667, 123.3333, 148.3333, 140, 156.6667);
var SLIDE_END_4 = slideEndWindows(78.3333, 86.6667, 128.3333, 153.3333, 145, 161.6667);
var SLIDE_END_5 = slideEndWindows(83.3333, 91.6667, 133.3333, 158.3333, 150, 166.6667);
var EASY_0 = easyWindows(55, 75, 108.3333, 125);
var EASY_1 = easyWindows(60, 80, 113.3333, 130);
var EASY_2 = easyWindows(65, 85, 118.3333, 135);
var EASY_3 = easyWindows(70, 90, 123.3333, 140);
var EASY_4 = easyWindows(75, 95, 128.3333, 145);
var EASY_5 = easyWindows(80, 100, 133.3333, 150);
var TRACE_0 = traceWindows(83.3333, 83.3333);
var TRACE_1 = traceWindows(88.3333, 88.3333);
var TRACE_2 = traceWindows(93.3333, 93.3333);
var TRACE_3 = traceWindows(98.3333, 98.3333);
var TRACE_4 = traceWindows(103.3333, 103.3333);
var TRACE_5 = traceWindows(108.3333, 108.3333);
var SLIDE_END_TRACE_0 = traceWindows(108.3333, 133.3333);
var SLIDE_END_TRACE_1 = traceWindows(113.3333, 138.3333);
var SLIDE_END_TRACE_2 = traceWindows(118.3333, 143.3333);
var SLIDE_END_TRACE_3 = traceWindows(123.3333, 148.3333);
var SLIDE_END_TRACE_4 = traceWindows(128.3333, 153.3333);
var SLIDE_END_TRACE_5 = traceWindows(133.3333, 158.3333);
var SLIDE_END_FLICK_0 = SLIDE_END_0;
var SLIDE_END_FLICK_1 = SLIDE_END_1;
var SLIDE_END_FLICK_2 = SLIDE_END_2;
var SLIDE_END_FLICK_3 = SLIDE_END_3;
var SLIDE_END_FLICK_4 = SLIDE_END_4;
var SLIDE_END_FLICK_5 = SLIDE_END_5;
var CRITICAL_FLICK_0 = flickWindows(58.3333, 108.3333, 125, 116.6667, 133.3333, 125, 141.6667);
var CRITICAL_FLICK_1 = flickWindows(63.3333, 113.3333, 130, 121.6667, 138.3333, 130, 146.6667);
var CRITICAL_FLICK_2 = flickWindows(68.3333, 118.3333, 135, 126.6667, 143.3333, 135, 151.6667);
var CRITICAL_FLICK_3 = flickWindows(73.3333, 123.3333, 140, 131.6667, 148.3333, 140, 156.6667);
var CRITICAL_FLICK_4 = flickWindows(78.3333, 128.3333, 145, 136.6667, 153.3333, 145, 161.6667);
var CRITICAL_FLICK_5 = flickWindows(83.3333, 133.3333, 150, 141.6667, 158.3333, 150, 166.6667);
var ASSIST_TIMING_TABLES = Object.freeze([
  timingTable(NORMAL_0, FLICK_0, SLIDE_END_FLICK_0, SLIDE_END_0, EASY_0, TRACE_0, NORMAL_0, SLIDE_END_TRACE_0),
  timingTable(NORMAL_1, FLICK_1, SLIDE_END_FLICK_1, SLIDE_END_1, EASY_1, TRACE_1, NORMAL_1, SLIDE_END_TRACE_1),
  timingTable(NORMAL_2, FLICK_2, SLIDE_END_FLICK_2, SLIDE_END_2, EASY_2, TRACE_2, NORMAL_2, SLIDE_END_TRACE_2),
  timingTable(NORMAL_3, FLICK_3, SLIDE_END_FLICK_3, SLIDE_END_3, EASY_3, TRACE_3, NORMAL_3, SLIDE_END_TRACE_3),
  timingTable(NORMAL_4, FLICK_4, SLIDE_END_FLICK_4, SLIDE_END_4, EASY_4, TRACE_4, NORMAL_4, SLIDE_END_TRACE_4),
  timingTable(NORMAL_5, FLICK_5, SLIDE_END_FLICK_5, SLIDE_END_5, EASY_5, TRACE_5, NORMAL_5, SLIDE_END_TRACE_5)
]);
var CRITICAL_FLICK_TABLES = Object.freeze([
  CRITICAL_FLICK_0,
  CRITICAL_FLICK_1,
  CRITICAL_FLICK_2,
  CRITICAL_FLICK_3,
  CRITICAL_FLICK_4,
  CRITICAL_FLICK_5
]);
function offset(x, y = 9999) {
  return Object.freeze({ x: Math.fround(x), y: Math.fround(y) });
}
function areaOffsetTable(defaultX, slideBeginX, slideEndX, traceX) {
  const defaultOffset = offset(defaultX);
  const slideBeginOffset = offset(slideBeginX);
  const slideEndOffset = offset(slideEndX);
  const traceOffset = offset(traceX);
  return Object.freeze({
    [A.Default]: defaultOffset,
    [A.SlideBegin]: slideBeginOffset,
    [A.SlideEnd]: slideEndOffset,
    [A.Flick]: slideEndOffset,
    [A.Trace]: traceOffset,
    [A.SlideMin]: slideBeginOffset,
    [A.SlideMax]: defaultOffset,
    [A.EasyDefault]: traceOffset,
    [A.EasySlideBegin]: traceOffset
  });
}
var ASSIST_AREA_OFFSET_TABLES = Object.freeze([
  areaOffsetTable(1, 2, 3, 2.8),
  areaOffsetTable(1.1, 2.1, 3.1, 2.85),
  areaOffsetTable(1.2, 2.2, 3.2, 2.9),
  areaOffsetTable(1.3, 2.3, 3.3, 2.95),
  areaOffsetTable(1.4, 2.4, 3.4, 3),
  areaOffsetTable(1.5, 2.5, 3.5, 3.1)
]);
function requireInteger(value, name) {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new TypeError(`${name} must be a finite integer.`);
  }
}
function requireAssistLevel(level = DEFAULT_ASSIST_LEVEL) {
  requireInteger(level, "Assist level");
  if (level < MIN_ASSIST_LEVEL || level > MAX_ASSIST_LEVEL) {
    throw new RangeError(`Assist level must be between ${MIN_ASSIST_LEVEL} and ${MAX_ASSIST_LEVEL}.`);
  }
  return level;
}
function getAssistTimingTable(level = DEFAULT_ASSIST_LEVEL) {
  return ASSIST_TIMING_TABLES[requireAssistLevel(level)];
}
function getAssistJudgementWindows(judgementType2, level = DEFAULT_ASSIST_LEVEL, critical = false) {
  const validLevel = requireAssistLevel(level);
  if (critical && judgementType2 === N.Flick) return CRITICAL_FLICK_TABLES[validLevel];
  const result = getAssistTimingTable(validLevel)[judgementType2];
  if (!result) throw new RangeError(`Unsupported judgement type: ${judgementType2}.`);
  return result;
}
function getAssistAreaOffsetTable(level = DEFAULT_ASSIST_LEVEL) {
  return ASSIST_AREA_OFFSET_TABLES[requireAssistLevel(level)];
}
function getAssistJudgementAreaOffset(offsetType, noteWidth, level = DEFAULT_ASSIST_LEVEL) {
  if (!Number.isFinite(noteWidth)) throw new TypeError("Note width must be finite.");
  const table = getAssistAreaOffsetTable(level);
  if (offsetType !== A.Slide) {
    const stored = table[offsetType];
    if (!stored) throw new RangeError(`Unsupported judgement area offset type: ${offsetType}.`);
    return stored;
  }
  const minimum = table[A.SlideMin];
  const maximum = table[A.SlideMax];
  const width = Math.fround(noteWidth);
  const span = Math.fround(SLIDE_OFFSET_MAX_NOTE_WIDTH - SLIDE_OFFSET_MIN_NOTE_WIDTH);
  const unclamped = span === 0 ? 0 : Math.fround(Math.fround(width - SLIDE_OFFSET_MIN_NOTE_WIDTH) / span);
  const factor = Math.max(0, Math.min(1, unclamped));
  const delta = Math.fround(maximum.x - minimum.x);
  const x = Math.fround(minimum.x + Math.fround(delta * factor));
  return { x, y: minimum.y };
}

// practice-engine/vendor/cassiopeia/core/judgement.ts
var J2 = NoteSimulateJudgement;
var JUDGE_WINDOWS = getAssistTimingTable(DEFAULT_ASSIST_LEVEL);
var MAXIMUM_EARLY_WINDOW = Math.max(
  0,
  ...Object.values(JUDGE_WINDOWS).flatMap((windows2) => (windows2 ?? []).map((item) => item.before))
);
function judge(noteType, diffMs, assistLevel = DEFAULT_ASSIST_LEVEL, critical = false) {
  const windows2 = getAssistJudgementWindows(noteType, assistLevel, critical);
  if (!windows2?.length) return { judgement: J2.Miss, timing: 4 /* OutOfTime */ };
  for (const item of windows2) {
    if (diffMs < -item.before) continue;
    if (diffMs <= item.after) {
      const timing = Math.abs(diffMs) <= 1 ? 0 /* None */ : diffMs > 1 ? 2 /* Late */ : 1 /* Fast */;
      const judgement = item.judgement === J2.Just ? J2.Perfect : item.judgement;
      return { judgement, timing };
    }
  }
  return { judgement: J2.Miss, timing: 4 /* OutOfTime */ };
}
function maximumLateWindow(noteType, assistLevel = DEFAULT_ASSIST_LEVEL) {
  return Math.max(0, ...(getAssistTimingTable(assistLevel)[noteType] ?? []).map((item) => item.after));
}
function maximumEarlyWindow(noteType, assistLevel = DEFAULT_ASSIST_LEVEL) {
  return Math.max(0, ...(getAssistTimingTable(assistLevel)[noteType] ?? []).map((item) => item.before));
}

// practice-engine/vendor/cassiopeia/core/automatic.ts
function resolveAutomaticJudgement(policy, type, observedTimeMs) {
  const time = Math.floor(observedTimeMs) * 1e3;
  return policy.rules.find(
    (rule) => rule.startMicros <= time && time < rule.endMicros && rule.judgementTypes.includes(type)
  )?.judgement ?? 5 /* Perfect */;
}

// practice-engine/vendor/cassiopeia/core/SessionTimeline.ts
var SessionTimeline = class {
  constructor(timeline, handlers) {
    this.timeline = timeline;
    this.handlers = handlers;
    this.executedSkills = new Uint8Array(timeline.skills.length);
    this.skillTimelineIsMonotonic = timeline.skills.every(
      (row, i, rows) => i === 0 || rows[i - 1].timeMs <= row.timeMs
    );
  }
  lastSkill = null;
  callChange = null;
  feverState = 1 /* Wait */;
  feverSection = null;
  executedSkills;
  skillTimelineIsMonotonic;
  activeFeverSections = [];
  skillCursor = 0;
  feverStartCursor = 0;
  callChangeCursor = 0;
  emit(kind, event) {
    this.handlers[kind](event);
  }
  reset(timeMs) {
    this.lastSkill = null;
    this.callChange = null;
    this.feverState = 1 /* Wait */;
    this.feverSection = null;
    this.executedSkills.fill(0);
    this.activeFeverSections.length = 0;
    this.skillCursor = this.feverStartCursor = this.callChangeCursor = 0;
    if (timeMs > 0) this.rebuild(timeMs);
  }
  advance(timeMs) {
    if (this.skillTimelineIsMonotonic) {
      while (this.skillCursor < this.timeline.skills.length) {
        const event = this.timeline.skills[this.skillCursor];
        if (event.timeMs > timeMs) break;
        this.executedSkills[this.skillCursor] = 1;
        this.skillCursor++;
        this.lastSkill = event;
        this.emit("skill", event);
      }
    } else {
      for (let index = 0; index < this.timeline.skills.length; index++) {
        if (this.executedSkills[index]) continue;
        const event = this.timeline.skills[index];
        if (event.timeMs > timeMs) continue;
        this.executedSkills[index] = 1;
        this.lastSkill = event;
        this.emit("skill", event);
      }
    }
    let retainedFeverCount = 0;
    for (const index of this.activeFeverSections) {
      const section = this.timeline.fever[index];
      if (section.endTimeMs <= timeMs)
        this.applyFeverTransition(section, 3 /* End */);
      else this.activeFeverSections[retainedFeverCount++] = index;
    }
    this.activeFeverSections.length = retainedFeverCount;
    while (this.feverStartCursor < this.timeline.fever.length) {
      const section = this.timeline.fever[this.feverStartCursor];
      if (section.startTimeMs > timeMs) break;
      this.feverStartCursor++;
      this.activeFeverSections.push(section.index);
      this.applyFeverTransition(section, 2 /* Fever */);
    }
    while (this.callChangeCursor < this.timeline.callChanges.length) {
      const event = this.timeline.callChanges[this.callChangeCursor];
      if (event.timeMs > timeMs) break;
      this.callChangeCursor++;
      this.callChange = event;
      this.emit("callChange", event);
    }
  }
  applyFeverTransition(section, state) {
    this.feverState = state;
    this.feverSection = section;
    this.emit("fever", {
      section,
      state,
      timeMs: state === 2 /* Fever */ ? section.startTimeMs : section.endTimeMs
    });
  }
  rebuild(timeMs) {
    if (this.skillTimelineIsMonotonic) {
      while (this.skillCursor < this.timeline.skills.length) {
        const event = this.timeline.skills[this.skillCursor];
        if (event.timeMs > timeMs) break;
        this.executedSkills[this.skillCursor] = 1;
        this.skillCursor++;
        this.lastSkill = event;
      }
    } else {
      for (let index = 0; index < this.timeline.skills.length; index++) {
        const event = this.timeline.skills[index];
        if (event.timeMs > timeMs) continue;
        this.executedSkills[index] = 1;
        this.lastSkill = event;
      }
    }
    let latestFeverTime = Number.NEGATIVE_INFINITY;
    let latestFeverOrder = -1;
    while (this.feverStartCursor < this.timeline.fever.length) {
      const section = this.timeline.fever[this.feverStartCursor];
      if (section.startTimeMs > timeMs) break;
      this.feverStartCursor++;
      if (section.endTimeMs <= timeMs) {
        if (section.endTimeMs > latestFeverTime || section.endTimeMs === latestFeverTime && section.index * 2 + 1 >= latestFeverOrder) {
          latestFeverTime = section.endTimeMs;
          latestFeverOrder = section.index * 2 + 1;
          this.feverState = 3 /* End */;
          this.feverSection = section;
        }
      } else {
        this.activeFeverSections.push(section.index);
      }
      if (section.startTimeMs > latestFeverTime || section.startTimeMs === latestFeverTime && section.index * 2 >= latestFeverOrder) {
        latestFeverTime = section.startTimeMs;
        latestFeverOrder = section.index * 2;
        this.feverState = 2 /* Fever */;
        this.feverSection = section;
      }
    }
    while (this.callChangeCursor < this.timeline.callChanges.length) {
      const event = this.timeline.callChanges[this.callChangeCursor];
      if (event.timeMs > timeMs) break;
      this.callChangeCursor++;
      this.callChange = event;
    }
  }
};

// practice-engine/vendor/cassiopeia/core/geometry.ts
var LANE_COUNT = 24;
function isTargetLane(note, lane, judgementOffsetX) {
  const extra = judgementOffsetX * (LANE_COUNT / 24);
  return note.pos - extra - 0.5 <= lane && lane <= note.pos + note.size + extra - 0.5;
}

// practice-engine/vendor/cassiopeia/core/session.ts
var DEFAULT_POINTER = Symbol("default-pointer");
var EMPTY_LINE_IDS = Object.freeze([]);
var MAX_ACTIVE_POINTERS = 16;
function integerTimeMs(value) {
  return Number.isFinite(value) ? Math.floor(value) : 0;
}
function saturatingIncrement(value) {
  return value >= Number.MAX_SAFE_INTEGER ? Number.MAX_SAFE_INTEGER : value + 1;
}
var MAXIMUM_EARLY_BY_LEVEL_AND_TYPE = [];
var MAXIMUM_LATE_BY_LEVEL_AND_TYPE = [];
function maximumEarlyWindow2(type, assistLevel) {
  const cache = MAXIMUM_EARLY_BY_LEVEL_AND_TYPE[assistLevel] ??= [];
  return cache[type] ??= maximumEarlyWindow(type, assistLevel);
}
function maximumLateWindow2(type, assistLevel) {
  const cache = MAXIMUM_LATE_BY_LEVEL_AND_TYPE[assistLevel] ??= [];
  return cache[type] ??= maximumLateWindow(type, assistLevel);
}
function nativeJudgementAreaOffsetX(type, noteLaneWidth, assistLevel = DEFAULT_ASSIST_LEVEL) {
  if (type === 10 /* EnumMax */)
    return getAssistJudgementAreaOffset(0 /* Default */, noteLaneWidth, assistLevel).x;
  return getAssistJudgementAreaOffset(type, noteLaneWidth, assistLevel).x;
}
function isFlick(note) {
  return note.operateType === 40 /* Flick */ || note.operateType === 41 /* SlideBeginFlick */ || note.operateType === 42 /* SlideEndFlick */ || note.operateType === 102 /* GuideBeginFlick */;
}
function flickDirectionMatches(note, vector) {
  if (note.direction === 0 /* Normal */) return true;
  const dx = Number.isFinite(vector.dx) ? vector.dx : 0;
  const dy = Number.isFinite(vector.dy) ? vector.dy : 0;
  if (Math.hypot(dx, dy) === 0) return false;
  const angle = Math.atan2(-dy, dx);
  const targetAngle = note.direction === 1 /* Left */ ? Math.PI / 2 + 1 : Math.PI / 2 - 1;
  const difference = Math.abs(
    ((angle - targetAngle + Math.PI) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2) - Math.PI
  );
  return difference <= Math.PI / 2;
}
function isRelease(note) {
  return note.operateType === 22 /* SlideEnd */;
}
function isTrace(note) {
  return note.judgementType === 21 /* Trace */ || note.judgementType === 22 /* SlideEndTrace */;
}
function isTap(note) {
  return !isFlick(note) && !isRelease(note);
}
function acceptsAnyInput(_note) {
  return true;
}
function isLineEnd(note) {
  return note.operateType === 22 /* SlideEnd */ || note.operateType === 42 /* SlideEndFlick */ || note.operateType === 62 /* SlideEndTrace */;
}
var ChartSession = class {
  constructor(chart, options = {}) {
    this.chart = chart;
    this.mode = options.mode ?? "watch";
    this.scoringComboPolicy = options.scoringComboPolicy ?? "sequential";
    this.requireScoringMode();
    if (options.autoJudgement && options.automaticPolicy) throw new TypeError("Choose callback or automatic result data");
    this.autoJudgement = options.autoJudgement ?? (options.automaticPolicy ? (note, context) => resolveAutomaticJudgement(options.automaticPolicy, note.judgementType, context.observedTimeMs) : void 0);
    this.assistLevel = requireAssistLevel(options.assistLevel ?? DEFAULT_ASSIST_LEVEL);
    this.judgementOffsetMs = integerTimeMs(options.judgementOffsetMs ?? 0);
    this.noteById = new Map(chart.notes.map((note) => [note.id, note]));
    this.playableNotes = chart.notes.filter((note) => note.judged);
    this.totalPower = Number(options.totalPower ?? 0);
    this.musicLevel = Number(options.musicLevel ?? 5);
    this.feverEnabled = options.feverEnabled === true;
    if (!Number.isFinite(this.totalPower) || this.totalPower < 0 || this.totalPower > 1e6)
      throw new RangeError("Total power must be between 0 and 1,000,000.");
    if (!Number.isFinite(this.musicLevel) || this.musicLevel < 1 || this.musicLevel > 50)
      throw new RangeError("Music level must be between 1 and 50.");
    const longLines = chart.lines.filter((line) => line.kind === "long");
    const memberships = /* @__PURE__ */ new Map();
    const starts = /* @__PURE__ */ new Map();
    const ends = /* @__PURE__ */ new Map();
    const include = (index, noteId, lineId) => {
      if (noteId === void 0) return;
      const lineIds = index.get(noteId);
      if (lineIds) lineIds.push(lineId);
      else index.set(noteId, [lineId]);
    };
    for (const line of longLines) {
      for (const noteId of line.noteIds) include(memberships, noteId, line.id);
      include(starts, line.noteIds[0], line.id);
      include(ends, line.noteIds.at(-1), line.id);
    }
    this.longLineIdsByNoteId = memberships;
    this.longLineStartIdsByNoteId = starts;
    this.longLineEndIdsByNoteId = ends;
    const noteById = new Map(chart.notes.map((note) => [note.id, note]));
    const longLineSpans = longLines.map((line) => {
      const notes = line.noteIds.map((id) => noteById.get(id)).filter((note) => note !== void 0);
      return {
        id: line.id,
        startTimeMs: notes.reduce((minimum, note) => Math.min(minimum, note.timeMs), Number.POSITIVE_INFINITY),
        endTimeMs: notes.reduce((maximum, note) => Math.max(maximum, note.timeMs), Number.NEGATIVE_INFINITY)
      };
    }).filter((line) => Number.isFinite(line.startTimeMs) && line.endTimeMs > line.startTimeMs);
    this.longLineSpanById = new Map(longLineSpans.map((line) => [line.id, line]));
    const sortedSpans = longLineSpans.map(({ startTimeMs, endTimeMs }) => ({ startTimeMs, endTimeMs })).sort((left, right) => left.startTimeMs - right.startTimeMs || left.endTimeMs - right.endTimeMs);
    const mergedSpans = [];
    for (const span of sortedSpans) {
      const previous = mergedSpans[mergedSpans.length - 1];
      if (previous && span.startTimeMs <= previous.endTimeMs)
        previous.endTimeMs = Math.max(previous.endTimeMs, span.endTimeMs);
      else mergedSpans.push(span);
    }
    this.watchLongLineSpans = mergedSpans;
    this.maximumEarlyMs = this.playableNotes.reduce(
      (maximum, note) => Math.max(maximum, maximumEarlyWindow2(note.judgementType, this.assistLevel)),
      0
    );
    this.maximumLateMs = this.playableNotes.reduce(
      (maximum, note) => Math.max(maximum, maximumLateWindow2(note.judgementType, this.assistLevel)),
      0
    );
    this.weightedNoteTotal = this.playableNotes.reduce(
      (sum, note) => sum + noteWeight(note.operateType, note.critical),
      0
    );
    this.ceiling = this.scoringComboPolicy === "strict-prior-note-time" ? perfectCeilingAtNoteTimes(this.playableNotes) : perfectCeiling(this.playableNotes);
    this.presentationTimeline = new SessionTimeline(chart.timeline, { skill: (event) => this.emit("skill", event), fever: (event) => this.emit("fever", event), callChange: (event) => this.emit("callChange", event) });
    this.reusableSnapshot = {
      timeMs: 0,
      durationMs: chart.durationMs,
      activeLongLine: false,
      combo: 0,
      fullCombo: true,
      allPerfect: true,
      perfectCombo: false,
      maxCombo: 0,
      score: 0,
      life: LIFE_BASE,
      processed: 0,
      total: this.playableNotes.length,
      lastJudgement: null,
      lastSkill: null,
      callChange: null,
      feverState: 1 /* Wait */,
      feverSection: null,
      noteState: this.noteState,
      lineState: this.lineState
    };
  }
  mode;
  listeners = /* @__PURE__ */ new Map();
  processed = /* @__PURE__ */ new Set();
  /** Notes that crossed the late boundary on the preceding simulator update. */
  pendingLastTiming = /* @__PURE__ */ new Map();
  noteState = Object.freeze({
    isProcessed: (noteId) => this.processed.has(noteId)
  });
  lineState = Object.freeze({
    isActive: (lineId) => this.isLongLineActive(lineId)
  });
  playableNotes;
  noteById;
  longLineIdsByNoteId;
  longLineStartIdsByNoteId;
  longLineEndIdsByNoteId;
  watchLongLineSpans;
  longLineSpanById;
  maximumEarlyMs;
  maximumLateMs;
  pointerLines = /* @__PURE__ */ new Map();
  linePointers = /* @__PURE__ */ new Map();
  /** Current lane for active native fingers; entries are cleared on lift/cancel. */
  activePointers = /* @__PURE__ */ new Map();
  presentationTimeline;
  ceiling;
  weightedNoteTotal;
  totalPower;
  musicLevel;
  feverEnabled;
  officialContributionSum = 0;
  scoringComboPolicy;
  scoringGroupTime = Number.NaN;
  scoringGroupCombo = 0;
  reusableSnapshot;
  judgementOffsetMs;
  contributionSum = 0;
  score = 0;
  combo = 0;
  allPerfect = true;
  fullCombo = true;
  maxCombo = 0;
  life = LIFE_BASE;
  lastJudgement = null;
  watchVisualState;
  timeMs = 0;
  /** First note which has not already been consumed; keeps rAF updates O(new notes). */
  updateCursor = 0;
  assistLevel;
  autoJudgement;
  on(type, listener) {
    const set = this.listeners.get(type) ?? /* @__PURE__ */ new Set();
    set.add(listener);
    this.listeners.set(type, set);
    return () => set.delete(listener);
  }
  setOffset(milliseconds) {
    this.judgementOffsetMs = integerTimeMs(milliseconds);
  }
  setScoringConfig(options) {
    if (options.totalPower !== void 0) {
      const value = Number(options.totalPower);
      if (!Number.isFinite(value) || value < 0 || value > 1e6)
        throw new RangeError("Total power must be between 0 and 1,000,000.");
      this.totalPower = value;
    }
    if (options.musicLevel !== void 0) {
      const value = Number(options.musicLevel);
      if (!Number.isFinite(value) || value < 1 || value > 50)
        throw new RangeError("Music level must be between 1 and 50.");
      this.musicLevel = value;
    }
    if (options.feverEnabled !== void 0) this.feverEnabled = options.feverEnabled === true;
    this.score = this.calculateScore();
    return this.snapshot();
  }
  calculateScore() {
    return this.totalPower > 0 ? projectSekaiSoloScore(this.officialContributionSum, this.weightedNoteTotal, this.totalPower, this.musicLevel) : normalizeScore(this.contributionSum, this.ceiling, this.life);
  }
  /**
   * Re-evaluate a renderer-reported note event with this session's source-game
   * timing policy. The renderer supplies the note ID and raw input timestamp;
   * lane/gesture acceptance remains the renderer host's responsibility.
   */
  applyExternalJudgement(noteId, inputTimeMs) {
    if (this.mode !== "play" || !Number.isSafeInteger(noteId) || !Number.isFinite(inputTimeMs)) return null;
    const note = this.noteById.get(noteId);
    if (!note || !note.judged || this.processed.has(noteId)) return null;
    const judgedAtMs = integerTimeMs(inputTimeMs);
    const diffMs = judgedAtMs + this.judgementOffsetMs - note.timeMs;
    const result = judge(note.judgementType, diffMs, this.assistLevel, note.critical);
    return this.apply(note, result.judgement, result.timing, diffMs, judgedAtMs);
  }
  setMode(mode) {
    this.requireScoringMode(mode);
    if (this.mode === mode) return;
    this.mode = mode;
    this.reset(this.timeMs);
  }
  update(timeMs) {
    this.advance(timeMs);
    const snapshot = this.snapshot();
    this.emit("update", snapshot);
    return snapshot;
  }
  /**
   * Snapshot-reusing rAF variant. The returned object is overwritten by the
   * next reusable update and therefore must not be retained as history.
   */
  updateReusable(timeMs) {
    this.advance(timeMs);
    const snapshot = this.writeSnapshot(this.reusableSnapshot);
    this.emit("update", snapshot);
    return snapshot;
  }
  /**
   * Settles the score after media playback stops. Exact-duration notes remain
   * eligible until this exclusive terminal update, and play mode preserves the
   * two-update last-timing transition before every note becomes processed.
   */
  finish(timeMs = this.chart.durationMs) {
    const terminalTimeMs = saturatingIncrement(integerTimeMs(timeMs));
    if (this.mode === "watch") {
      this.advance(Math.max(this.timeMs, terminalTimeMs));
    } else if (this.mode === "play") {
      const lastNoteTimeMs = this.playableNotes.at(-1)?.timeMs ?? terminalTimeMs;
      const updateCeilingMs = Math.min(Number.MAX_SAFE_INTEGER, Math.max(terminalTimeMs, lastNoteTimeMs + 2e3));
      const settleTimeMs = Math.max(this.timeMs, updateCeilingMs);
      this.advance(settleTimeMs);
      if (this.pendingLastTiming.size > 0) this.advance(settleTimeMs);
    } else {
      this.advance(Math.max(this.timeMs, terminalTimeMs));
    }
    const snapshot = this.snapshot();
    this.emit("update", snapshot);
    return snapshot;
  }
  advance(timeMs) {
    this.requireScoringMode();
    const nextTimeMs = integerTimeMs(timeMs);
    if (nextTimeMs > this.timeMs && this.watchVisualState?.sampledTimeMs !== void 0) {
      this.watchVisualState = { ...this.watchVisualState, sampledTimeMs: void 0 };
    }
    if (nextTimeMs + 5 < this.timeMs) this.reset(nextTimeMs);
    this.timeMs = nextTimeMs;
    this.advanceTimeline();
    this.advanceUpdateCursor();
    if (this.mode === "watch") {
      while (this.updateCursor < this.playableNotes.length) {
        const note = this.playableNotes[this.updateCursor];
        if (note.timeMs >= this.timeMs) break;
        if (this.processed.has(note.id)) this.updateCursor++;
        else this.apply(note, this.automaticJudgement(note, this.timeMs), 3 /* Auto */, 0, this.timeMs);
      }
    } else if (this.mode === "play") {
      for (const [noteId, note] of this.pendingLastTiming) {
        this.pendingLastTiming.delete(noteId);
        if (!this.processed.has(noteId)) {
          this.apply(note, 1 /* Miss */, 5 /* LastTiming */, 2147483647, this.timeMs);
        }
      }
      const adjustedTimeMs = this.timeMs + this.judgementOffsetMs;
      const heldPointers = this.readyHeldPointers();
      this.advanceHeldSlideEnds(adjustedTimeMs, heldPointers);
      this.advanceHeldTicks(adjustedTimeMs, heldPointers);
      for (let index = this.updateCursor; index < this.playableNotes.length; index++) {
        const note = this.playableNotes[index];
        if (note.timeMs >= adjustedTimeMs) break;
        if (this.processed.has(note.id) || this.pendingLastTiming.has(note.id)) continue;
        if (note.timeMs + maximumLateWindow2(note.judgementType, this.assistLevel) >= adjustedTimeMs) continue;
        this.pendingLastTiming.set(note.id, note);
      }
    }
  }
  tap(lane, timeMs = this.timeMs, pointerId) {
    this.rememberPointer(this.pointerToken(pointerId), lane, true);
    return this.consume(lane, timeMs, isTap, pointerId);
  }
  release(lane, timeMs = this.timeMs, pointerId) {
    const pointer = this.pointerToken(pointerId);
    this.activePointers.delete(pointer);
    this.unbindPointer(pointer);
    return this.consume(lane, timeMs, (note) => isRelease(note) || isTrace(note), pointerId, true);
  }
  flick(lane, vector, timeMs = this.timeMs, pointerId) {
    this.rememberPointer(this.pointerToken(pointerId), lane);
    return this.consume(
      lane,
      timeMs,
      (note) => isFlick(note) && flickDirectionMatches(note, vector),
      pointerId
    );
  }
  trace(lane, timeMs = this.timeMs, pointerId) {
    this.rememberPointer(this.pointerToken(pointerId), lane);
    return this.consume(lane, timeMs, isTrace, pointerId);
  }
  /**
   * Reports whether this pointer is currently over any consumable note,
   * regardless of gesture. LiveLaneFingerState suppresses InVain feedback for
   * a claimed input before a later trace/flick phase performs the judgement;
   * this read-only query lets the browser input adapter preserve that order.
   */
  hasInputCandidate(lane, inputTimeMs = this.timeMs, pointerId) {
    if (this.mode !== "play") return false;
    if (!Number.isFinite(lane) || lane < 0 || lane > LANE_COUNT - 1) return false;
    const adjustedTime = integerTimeMs(inputTimeMs) + this.judgementOffsetMs;
    const pointer = this.pointerToken(pointerId);
    let low = 0;
    let high = this.playableNotes.length;
    const earliestCandidateTime = adjustedTime - this.maximumLateMs;
    while (low < high) {
      const middle = low + high >>> 1;
      if (this.playableNotes[middle].timeMs < earliestCandidateTime) low = middle + 1;
      else high = middle;
    }
    for (let index = low; index < this.playableNotes.length; index++) {
      const note = this.playableNotes[index];
      const diff = adjustedTime - note.timeMs;
      if (diff < -this.maximumEarlyMs) break;
      if (this.candidateDistance(note, diff, lane, pointer, acceptsAnyInput) >= 0) return true;
    }
    return false;
  }
  cancel(pointerId) {
    const pointer = this.pointerToken(pointerId);
    this.activePointers.delete(pointer);
    this.unbindPointer(pointer);
  }
  requireScoringMode(mode = this.mode) {
    if (mode === "play" && this.scoringComboPolicy === "strict-prior-note-time")
      throw new RangeError("strict-prior scoring requires canonical history; Play is not enabled");
  }
  reset(timeMs = 0, visualReplay) {
    this.requireScoringMode();
    const nextTimeMs = integerTimeMs(timeMs);
    const visualState = this.mode === "watch" && visualReplay ? this.rebuildWatchVisualState(nextTimeMs, visualReplay) : void 0;
    this.processed.clear();
    this.pendingLastTiming.clear();
    this.contributionSum = 0;
    this.officialContributionSum = 0;
    this.scoringGroupTime = Number.NaN;
    this.scoringGroupCombo = 0;
    this.score = 0;
    this.combo = 0;
    this.allPerfect = true;
    this.fullCombo = true;
    this.maxCombo = 0;
    this.life = LIFE_BASE;
    this.lastJudgement = null;
    this.watchVisualState = visualState;
    this.timeMs = nextTimeMs;
    this.updateCursor = 0;
    this.pointerLines.clear();
    this.linePointers.clear();
    this.activePointers.clear();
    this.presentationTimeline.reset(nextTimeMs);
    if (this.mode === "watch" && nextTimeMs > 0) {
      while (this.updateCursor < this.playableNotes.length) {
        const note = this.playableNotes[this.updateCursor];
        if (note.timeMs >= this.timeMs) break;
        const event = this.apply(note, this.automaticJudgement(note, this.historicalWatchTime(note, visualReplay), true), 3 /* Auto */, 0, this.timeMs, false);
        const visualLast = this.watchVisualState?.lastJudgement;
        if (visualLast?.note.id === note.id) {
          this.watchVisualState = {
            ...this.watchVisualState,
            lastJudgement: { ...visualLast, scoreDelta: event.scoreDelta }
          };
        }
      }
    } else if (this.mode === "play" && nextTimeMs > 0) {
      const adjustedTime = this.timeMs + this.judgementOffsetMs;
      for (const note of this.playableNotes) {
        if (note.timeMs + maximumLateWindow2(note.judgementType, this.assistLevel) >= adjustedTime) break;
        this.processed.add(note.id);
      }
      const skippedLongLines = /* @__PURE__ */ new Set();
      for (const note of this.playableNotes) {
        if (this.processed.has(note.id)) {
          for (const lineId of this.longLineStartIds(note)) skippedLongLines.add(lineId);
        }
      }
      for (const note of this.playableNotes) {
        if (this.longLineIdsFor(note).some((lineId) => skippedLongLines.has(lineId))) this.processed.add(note.id);
      }
      this.advanceUpdateCursor();
    }
    const snapshot = this.snapshot();
    this.emit("reset", snapshot);
    return snapshot;
  }
  snapshot() {
    return this.writeSnapshot({ ...this.reusableSnapshot });
  }
  rebuildWatchVisualState(timeMs, replay) {
    if (typeof replay.sourceKey !== "string" || !replay.sourceKey.trim() || replay.clockMode !== "fresh-reference" && replay.clockMode !== "canonical-rebuild" || !Number.isFinite(replay.originSeconds) || !Number.isFinite(replay.stepSeconds) || replay.stepSeconds <= 0 || !Number.isFinite(replay.inputOffsetMs) || !Array.isArray(replay.tickTimesMs)) {
      throw new TypeError("Watch visual replay requires an explicit source clock contract");
    }
    let previous = -Infinity;
    let seconds = replay.originSeconds;
    let sampledTimeMs;
    for (const tick of replay.tickTimesMs) {
      const nextSeconds = seconds + replay.stepSeconds;
      if (!Number.isSafeInteger(tick) || tick < previous || nextSeconds <= seconds || tick !== Math.trunc(nextSeconds * 1e3)) {
        throw new TypeError("Watch visual replay ticks must match the declared repeated source clock");
      }
      seconds = nextSeconds;
      previous = tick;
      if (tick <= timeMs) sampledTimeMs = tick;
    }
    if (Math.trunc((seconds + replay.stepSeconds) * 1e3) <= timeMs) {
      throw new TypeError("Watch visual replay ticks do not cover the seek target");
    }
    let cursor = 0, combo = 0;
    let lastJudgement = null;
    for (const note of this.playableNotes) {
      const eligibleAt = note.timeMs + replay.inputOffsetMs;
      while (cursor < replay.tickTimesMs.length && replay.tickTimesMs[cursor] < eligibleAt) cursor++;
      const tick = replay.tickTimesMs[cursor];
      if (tick === void 0 || tick > timeMs) break;
      combo++;
      lastJudgement = {
        note,
        judgement: this.automaticJudgement(note, tick, true),
        timing: 3 /* Auto */,
        diffMs: 0,
        judgedAtMs: tick,
        combo
      };
    }
    return {
      sourceKey: replay.sourceKey,
      clockMode: replay.clockMode,
      sampledTimeMs,
      combo,
      fullCombo: true,
      perfectCombo: combo > 0,
      lastJudgement
    };
  }
  historicalWatchTime(note, replay) {
    if (replay) {
      const time = note.timeMs + replay.inputOffsetMs;
      let low = 0, high = replay.tickTimesMs.length;
      while (low < high) {
        const middle = low + high >>> 1;
        if (replay.tickTimesMs[middle] < time) low = middle + 1;
        else high = middle;
      }
      const tick = replay.tickTimesMs[low];
      if (tick !== void 0) return tick;
    }
    return Math.floor(note.timeMs) + 1;
  }
  automaticJudgement(note, observedTimeMs, historical = false) {
    if (!this.autoJudgement) return 5 /* Perfect */;
    let feverState = this.presentationTimeline.feverState, feverSection = this.presentationTimeline.feverSection;
    if (historical) {
      feverState = 1 /* Wait */;
      feverSection = null;
      for (const section of this.chart.timeline.fever) {
        if (section.startTimeMs > observedTimeMs) break;
        feverSection = section;
        feverState = observedTimeMs < section.endTimeMs ? 2 /* Fever */ : 3 /* End */;
      }
    }
    return this.autoJudgement(note, { observedTimeMs, feverState, feverSection });
  }
  writeSnapshot(target) {
    target.timeMs = this.timeMs;
    target.durationMs = this.chart.durationMs;
    target.activeLongLine = this.hasActiveLongLine();
    target.combo = this.combo;
    target.fullCombo = this.fullCombo;
    target.allPerfect = this.allPerfect;
    target.perfectCombo = this.combo > 0 && this.allPerfect;
    target.maxCombo = this.maxCombo;
    target.score = this.score;
    target.life = this.life;
    target.processed = this.processed.size;
    target.total = this.playableNotes.length;
    target.lastJudgement = this.lastJudgement;
    target.watchVisualState = this.watchVisualState;
    target.lastSkill = this.presentationTimeline.lastSkill;
    target.callChange = this.presentationTimeline.callChange;
    target.feverState = this.presentationTimeline.feverState;
    target.feverSection = this.presentationTimeline.feverSection;
    target.noteState = this.noteState;
    target.lineState = this.lineState;
    return target;
  }
  consume(lane, inputTimeMs, predicate, pointerId, releaseInput = false) {
    if (this.mode !== "play") return null;
    if (!Number.isFinite(lane) || lane < 0 || lane > LANE_COUNT - 1) return null;
    const judgedAtMs = integerTimeMs(inputTimeMs);
    const adjustedTime = judgedAtMs + this.judgementOffsetMs;
    const pointer = this.pointerToken(pointerId);
    let low = 0;
    let high = this.playableNotes.length;
    const earliestCandidateTime = adjustedTime - this.maximumLateMs;
    while (low < high) {
      const middle = low + high >>> 1;
      if (this.playableNotes[middle].timeMs < earliestCandidateTime) low = middle + 1;
      else high = middle;
    }
    let candidate;
    let candidateDistance = Number.POSITIVE_INFINITY;
    for (let index = low; index < this.playableNotes.length; index++) {
      const note = this.playableNotes[index];
      const diff = adjustedTime - note.timeMs;
      if (diff < -this.maximumEarlyMs) {
        break;
      }
      if (isTrace(note) && !releaseInput && diff < 0) continue;
      const distance = this.candidateDistance(note, diff, lane, pointer, predicate);
      if (distance < 0) continue;
      if (distance < candidateDistance) {
        candidate = note;
        candidateDistance = distance;
      }
    }
    if (!candidate) return null;
    const tracePress = isTrace(candidate) && !releaseInput;
    const diffMs = tracePress ? 0 : adjustedTime - candidate.timeMs;
    const result = judge(candidate.judgementType, diffMs, this.assistLevel, candidate.critical);
    const startLineId = this.availableStartLine(candidate, pointer);
    if (!releaseInput && startLineId !== null && result.judgement !== 1 /* Miss */) {
      this.bindPointer(pointer, startLineId);
    }
    return this.apply(candidate, result.judgement, result.timing, diffMs, tracePress ? candidate.timeMs : judgedAtMs);
  }
  /** Capture maintained Press once for every held-note phase in this update. */
  readyHeldPointers() {
    const ready = [];
    for (const entry of this.activePointers) {
      if (entry[1].fresh) entry[1].fresh = false;
      else ready.push(entry);
    }
    return ready;
  }
  /**
   * Trace ticks judge at their own note time while any held (non-fresh)
   * pointer stays inside the tick's extended lanes (IsJudgementTraceNote
   * accepts maintained Press in Just/After), so a stationary hold follows
   * a slide without emitting a movement event per tick.
   */
  advanceHeldTicks(adjustedTimeMs, heldPointers) {
    for (const [pointer, state] of heldPointers) {
      if (state.fresh || this.activePointers.get(pointer) !== state) continue;
      let candidate;
      let candidateDistance = Number.POSITIVE_INFINITY;
      for (const note of this.playableNotes) {
        if (!isTrace(note) || this.processed.has(note.id) || this.pendingLastTiming.has(note.id)) continue;
        const diff = adjustedTimeMs - note.timeMs;
        if (diff < 0) continue;
        if (this.candidateDistance(note, diff, state.lane, pointer, isTrace) < 0) continue;
        const distance = Math.abs(diff);
        if (distance < candidateDistance) {
          candidate = note;
          candidateDistance = distance;
        }
      }
      if (!candidate) continue;
      const result = judge(candidate.judgementType, 0, this.assistLevel, candidate.critical);
      this.apply(candidate, result.judgement, result.timing, 0, candidate.timeMs);
    }
  }
  advanceHeldSlideEnds(adjustedTimeMs, heldPointers) {
    for (const [pointer, state] of heldPointers) {
      if (state.fresh || this.activePointers.get(pointer) !== state) continue;
      let candidate;
      let candidateDistance = Number.POSITIVE_INFINITY;
      for (const note of this.playableNotes) {
        if (!isRelease(note) || this.processed.has(note.id) || this.pendingLastTiming.has(note.id)) continue;
        const diff = adjustedTimeMs - note.timeMs;
        if (diff < 0) continue;
        if (this.candidateDistance(note, diff, state.lane, pointer, isRelease) < 0) continue;
        const distance = Math.abs(diff);
        if (distance < candidateDistance) {
          candidate = note;
          candidateDistance = distance;
        }
      }
      if (!candidate) continue;
      const result = judge(candidate.judgementType, 0, this.assistLevel, candidate.critical);
      this.apply(candidate, result.judgement, result.timing, 0, candidate.timeMs);
    }
  }
  candidateDistance(note, diff, lane, pointer, predicate) {
    if (!Number.isFinite(lane) || lane < 0 || lane > LANE_COUNT - 1) return -1;
    if (this.processed.has(note.id) || this.pendingLastTiming.has(note.id) || !predicate(note)) return -1;
    if (diff < -maximumEarlyWindow2(note.judgementType, this.assistLevel) || diff > maximumLateWindow2(note.judgementType, this.assistLevel))
      return -1;
    if (!isTargetLane(note, lane, nativeJudgementAreaOffsetX(note.judgementAreaOffsetType, note.size, this.assistLevel)))
      return -1;
    if (!isTrace(note) && !isLineEnd(note) && !this.isAvailableToPointer(note, pointer)) return -1;
    return Math.abs(diff);
  }
  apply(note, judgement, timing, diffMs, judgedAtMs = note.timeMs + diffMs, notify = true) {
    this.requireScoringMode();
    if (this.scoringComboPolicy === "strict-prior-note-time" && note.timeMs !== this.scoringGroupTime) {
      this.scoringGroupTime = note.timeMs;
      this.scoringGroupCombo = this.combo;
    }
    const previousScore = this.score;
    const previousCombo = this.combo;
    this.pendingLastTiming.delete(note.id);
    this.processed.add(note.id);
    this.advanceUpdateCursor();
    if (isLineEnd(note)) this.unbindEndingLines(note);
    if (incrementsCombo(judgement)) {
      this.allPerfect = this.allPerfect && (judgement === 5 /* Perfect */ || judgement === 6 /* Just */);
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
    } else if (breaksCombo(judgement)) {
      this.combo = 0;
      this.allPerfect = false;
      this.fullCombo = false;
    }
    this.life = Math.max(0, this.life - lifeDamage(judgement, note.operateType, note.critical));
    const noteContribution = contribution(
      judgement,
      note.operateType,
      this.scoringComboPolicy === "strict-prior-note-time" ? this.scoringGroupCombo : previousCombo,
      note.critical
    );
    this.contributionSum += noteContribution;
    const feverMultiplier = this.feverEnabled && this.chart.timeline.fever.some(
      (section) => note.timeMs >= section.startTimeMs && note.timeMs < section.endTimeMs
    ) ? 1.5 : 1;
    this.officialContributionSum += noteContribution * feverMultiplier;
    const score = this.calculateScore();
    this.score = score;
    const event = {
      note,
      judgement,
      timing,
      diffMs,
      judgedAtMs,
      combo: this.combo,
      maxCombo: this.maxCombo,
      score,
      scoreDelta: Math.max(0, score - previousScore),
      life: this.life
    };
    this.lastJudgement = event;
    if (notify) this.watchVisualState = void 0;
    if (notify) this.emit("judgement", event);
    return event;
  }
  pointerToken(pointerId) {
    return pointerId ?? DEFAULT_POINTER;
  }
  rememberPointer(pointer, lane, pressed = false) {
    const state = this.activePointers.get(pointer);
    if (state) {
      state.lane = lane;
      state.fresh ||= pressed;
    } else if (this.activePointers.size < MAX_ACTIVE_POINTERS) {
      this.activePointers.set(pointer, { lane, fresh: true });
    }
  }
  advanceUpdateCursor() {
    while (this.updateCursor < this.playableNotes.length && this.processed.has(this.playableNotes[this.updateCursor].id)) {
      this.updateCursor++;
    }
  }
  /**
   * Advances compatibility events without allocating on rAF. Fever handling
   * emits at most one transition per section and update, so a frame that jumps
   * over both bounds emits Fever now and End on the following update.
   */
  advanceTimeline() {
    this.presentationTimeline.advance(this.timeMs);
  }
  longLineIdsFor(note) {
    return this.longLineIdsByNoteId.get(note.id) ?? EMPTY_LINE_IDS;
  }
  longLineStartIds(note) {
    return this.longLineStartIdsByNoteId.get(note.id) ?? EMPTY_LINE_IDS;
  }
  longLineEndIds(note) {
    return this.longLineEndIdsByNoteId.get(note.id) ?? EMPTY_LINE_IDS;
  }
  isLongLineActive(lineId) {
    if (this.mode !== "watch" && this.mode !== "play") return false;
    const span = this.longLineSpanById.get(lineId);
    return Boolean(
      span && span.startTimeMs <= this.timeMs && this.timeMs < span.endTimeMs && (this.mode === "watch" || this.linePointers.has(lineId))
    );
  }
  /** LiveSoundPlayer.UpdateLongLineSe. */
  hasActiveLongLine() {
    if (this.mode === "watch") {
      let low = 0;
      let high = this.watchLongLineSpans.length;
      while (low < high) {
        const middle = low + high >>> 1;
        if (this.watchLongLineSpans[middle].startTimeMs <= this.timeMs) low = middle + 1;
        else high = middle;
      }
      const span = this.watchLongLineSpans[low - 1];
      return Boolean(span && this.timeMs < span.endTimeMs);
    }
    if (this.mode === "play") {
      for (const lineId of this.linePointers.keys()) {
        const span = this.longLineSpanById.get(lineId);
        if (span && span.startTimeMs <= this.timeMs && this.timeMs < span.endTimeMs) return true;
      }
    }
    return false;
  }
  isAvailableToPointer(note, pointer) {
    const lineIds = this.longLineIdsFor(note);
    if (lineIds.length === 0) return true;
    if (this.longLineStartIds(note).length > 0) return this.availableStartLine(note, pointer) !== null;
    const lineId = this.pointerLines.get(pointer);
    return lineId !== void 0 && lineIds.includes(lineId) && this.linePointers.get(lineId) === pointer;
  }
  availableStartLine(note, pointer) {
    const startIds = this.longLineStartIds(note);
    const currentLine = this.pointerLines.get(pointer);
    if (currentLine !== void 0 && startIds.includes(currentLine) && this.linePointers.get(currentLine) === pointer) {
      return currentLine;
    }
    for (const lineId of startIds) {
      const currentPointer = this.linePointers.get(lineId);
      if (currentLine === void 0 && (currentPointer === void 0 || currentPointer === pointer)) return lineId;
    }
    return null;
  }
  unbindEndingLines(note) {
    for (const lineId of this.longLineEndIds(note)) this.unbindLine(lineId);
  }
  bindPointer(pointer, lineId) {
    this.unbindPointer(pointer);
    this.unbindLine(lineId);
    this.pointerLines.set(pointer, lineId);
    this.linePointers.set(lineId, pointer);
  }
  unbindPointer(pointer) {
    const lineId = this.pointerLines.get(pointer);
    if (lineId === void 0) return;
    this.pointerLines.delete(pointer);
    if (this.linePointers.get(lineId) === pointer) this.linePointers.delete(lineId);
  }
  unbindLine(lineId) {
    const pointer = this.linePointers.get(lineId);
    if (pointer === void 0) return;
    this.linePointers.delete(lineId);
    if (this.pointerLines.get(pointer) === lineId) this.pointerLines.delete(pointer);
  }
  emit(type, event) {
    const listeners = this.listeners.get(type);
    if (!listeners) return;
    for (const listener of listeners) listener(event);
  }
};

// practice-engine/vendor/cassiopeia/core/timing.ts
var PPQ = 480;
var VisualTimeMap = class {
  segments;
  constructor(changes = []) {
    const normalized = changes.filter(
      (change) => Number.isFinite(change.timeMs) && change.timeMs >= 0 && Number.isFinite(change.scale) && change.scale > 0
    ).sort((left, right) => left.timeMs - right.timeMs);
    const segments = [{ timeMs: 0, scaledTimeMs: 0, scale: 1 }];
    for (const change of normalized) {
      const previous = segments[segments.length - 1];
      if (change.timeMs === previous.timeMs) {
        previous.scale = change.scale;
        continue;
      }
      segments.push({
        timeMs: change.timeMs,
        scaledTimeMs: previous.scaledTimeMs + (change.timeMs - previous.timeMs) * previous.scale,
        scale: change.scale
      });
    }
    this.segments = segments;
  }
  toScaledTimeMs(timeMs) {
    if (!Number.isFinite(timeMs)) return 0;
    if (timeMs < 0) return timeMs;
    let low = 0;
    let high = this.segments.length;
    while (low < high) {
      const middle = low + high >>> 1;
      if (this.segments[middle].timeMs <= timeMs) low = middle + 1;
      else high = middle;
    }
    const segment = this.segments[Math.max(0, low - 1)];
    return segment.scaledTimeMs + (timeMs - segment.timeMs) * segment.scale;
  }
  toTimeMs(scaledTimeMs) {
    if (!Number.isFinite(scaledTimeMs)) return 0;
    if (scaledTimeMs < 0) return scaledTimeMs;
    let low = 0;
    let high = this.segments.length;
    while (low < high) {
      const middle = low + high >>> 1;
      if (this.segments[middle].scaledTimeMs <= scaledTimeMs) low = middle + 1;
      else high = middle;
    }
    const segment = this.segments[Math.max(0, low - 1)];
    return segment.timeMs + (scaledTimeMs - segment.scaledTimeMs) / segment.scale;
  }
};

// practice-engine/vendor/sekai/vendor/analyze.js
var analyze = (sus) => {
  const { lines, measureChanges, meta } = parse(sus);
  const offset2 = -+(meta.get("WAVEOFFSET") || "0");
  if (Number.isNaN(offset2)) throw new Error("Unexpected offset");
  const ticksPerBeat = getTicksPerBeat(meta);
  if (!ticksPerBeat) throw new Error("Missing or unexpected ticks per beat");
  const barLengths = getBarLengths(lines, measureChanges);
  const toTick = getToTick(barLengths, ticksPerBeat);
  const bpms = /* @__PURE__ */ new Map();
  const bpmChanges = [];
  const timeScaleChanges = [];
  const tapNotes = [];
  const directionalNotes = [];
  const streams = /* @__PURE__ */ new Map();
  for (const [index, line] of lines.entries()) {
    const [header, data] = line;
    const measureOffset = measureChanges.find(([changeIndex]) => changeIndex <= index)?.[1] ?? 0;
    if (header.length === 5 && header.startsWith("TIL")) {
      timeScaleChanges.push(...toTimeScaleChanges(line, toTick));
      continue;
    }
    if (header.length === 5 && header.startsWith("BPM")) {
      bpms.set(header.substring(3), +data);
      continue;
    }
    if (header.length === 5 && header.endsWith("08")) {
      bpmChanges.push(...toBpmChanges(line, measureOffset, bpms, toTick));
      continue;
    }
    if (header.length === 5 && header[3] === "1") {
      tapNotes.push(...toNotes(line, measureOffset, toTick));
      continue;
    }
    if (header.length === 6 && (header[3] === "3" || header[3] === "9")) {
      const key = `${header[5]}-${header[3]}`;
      const stream = streams.get(key);
      if (stream) {
        stream.notes.push(...toNotes(line, measureOffset, toTick));
      } else {
        streams.set(key, {
          type: +header[3],
          notes: toNotes(line, measureOffset, toTick)
        });
      }
      continue;
    }
    if (header.length === 5 && header[3] === "5") {
      directionalNotes.push(...toNotes(line, measureOffset, toTick));
      continue;
    }
  }
  const slides = [...streams.values()].flatMap(toSlides);
  return {
    offset: offset2,
    ticksPerBeat,
    timeScaleChanges,
    bpmChanges,
    tapNotes,
    directionalNotes,
    slides
  };
};
var parse = (sus) => {
  const lines = [];
  const measureChanges = [];
  const meta = /* @__PURE__ */ new Map();
  for (const line of sus.split("\n").map((line2) => line2.trim()).filter((line2) => line2.startsWith("#"))) {
    const isLine = line.includes(":");
    const index = line.indexOf(isLine ? ":" : " ");
    if (index === -1) continue;
    const left = line.substring(1, index).trim();
    const right = line.substring(index + 1).trim();
    if (isLine) {
      lines.push([left, right]);
    } else if (left === "MEASUREBS") {
      measureChanges.unshift([lines.length, +right]);
    } else {
      meta.set(left, right);
    }
  }
  return {
    lines,
    measureChanges,
    meta
  };
};
var getTicksPerBeat = (meta) => {
  const request = meta.get("REQUEST");
  if (!request) return;
  if (!request.startsWith('"ticks_per_beat ') || !request.endsWith('"')) return;
  return +request.slice(16, -1);
};
var getBarLengths = (lines, measureChanges) => {
  const barLengths = [];
  for (const [index, line] of lines.entries()) {
    const [header, data] = line;
    if (header.length !== 5) continue;
    if (!header.endsWith("02")) continue;
    const measure = +header.substring(0, 3) + (measureChanges.find(([changeIndex]) => changeIndex <= index)?.[1] ?? 0);
    if (Number.isNaN(measure)) continue;
    barLengths.push({ measure, length: +data });
  }
  return barLengths;
};
var getToTick = (barLengths, ticksPerBeat) => {
  let ticks = 0;
  const bars = barLengths.sort((a, b) => a.measure - b.measure).map(({ measure, length }, i, values) => {
    if (i) {
      const prev = values[i - 1];
      ticks += (measure - prev.measure) * prev.length * ticksPerBeat;
    }
    return { measure, ticksPerMeasure: length * ticksPerBeat, ticks };
  }).reverse();
  return (measure, p, q) => {
    const bar = bars.find((bar2) => measure >= bar2.measure);
    if (!bar) throw new Error("Unexpected missing bar");
    return bar.ticks + (measure - bar.measure) * bar.ticksPerMeasure + p * bar.ticksPerMeasure / q;
  };
};
var toBpmChanges = (line, measureOffset, bpms, toTick) => toRaws(line, measureOffset, toTick).map(({ tick, value }) => ({
  tick,
  bpm: bpms.get(value) ?? 0
}));
var toTimeScaleChanges = ([, data], toTick) => {
  if (!data.startsWith('"') || !data.endsWith('"'))
    throw new Error("Unexpected time scale changes");
  return data.slice(1, -1).split(",").map((segment) => segment.trim()).filter((segment) => !!segment).map((segment) => {
    const [l, rest] = segment.split("'");
    const [m, r] = rest.split(":");
    const measure = +l;
    const tick = +m;
    const timeScale = +r;
    if (Number.isNaN(measure) || Number.isNaN(tick) || Number.isNaN(timeScale))
      throw new Error("Unexpected time scale change");
    return {
      tick: toTick(measure, 0, 1) + tick,
      timeScale
    };
  }).sort((a, b) => a.tick - b.tick);
};
var toNotes = (line, measureOffset, toTick) => {
  const [header] = line;
  const lane = parseInt(header[4], 36);
  return toRaws(line, measureOffset, toTick).map(({ tick, value }) => {
    const width = parseInt(value[1], 36);
    return {
      tick,
      lane,
      width,
      type: parseInt(value[0], 36)
    };
  });
};
var toSlides = (stream) => {
  const slides = [];
  let notes;
  for (const note of stream.notes.sort((a, b) => a.tick - b.tick)) {
    if (!notes) {
      notes = [];
      slides.push({
        type: stream.type,
        notes
      });
    }
    notes.push(note);
    if (note.type === 2) {
      notes = void 0;
    }
  }
  return slides;
};
var toRaws = ([header, data], measureOffset, toTick) => {
  const measure = +header.substring(0, 3) + measureOffset;
  return (data.match(/.{2}/g) ?? []).map(
    (value, i, values) => value !== "00" && {
      tick: toTick(measure, i, values.length),
      value
    }
  ).filter((object) => !!object);
};

// practice-engine/vendor/sekai/vendor/convert.js
var susToUSC = (sus) => {
  const score = analyze(sus);
  const flickMods = /* @__PURE__ */ new Map();
  const traceMods = /* @__PURE__ */ new Set();
  const criticalMods = /* @__PURE__ */ new Set();
  const tickRemoveMods = /* @__PURE__ */ new Set();
  const slideStartEndRemoveMods = /* @__PURE__ */ new Set();
  const easeMods = /* @__PURE__ */ new Map();
  const preventSingles = /* @__PURE__ */ new Set();
  const dedupeSingles = /* @__PURE__ */ new Set();
  const dedupeSlides = /* @__PURE__ */ new Map();
  for (const slide of score.slides) {
    if (slide.type !== 3) continue;
    for (const note of slide.notes) {
      const key = getKey(note);
      switch (note.type) {
        case 1:
        case 2:
        case 3:
        case 5:
          preventSingles.add(key);
          break;
      }
    }
  }
  for (const note of score.directionalNotes) {
    const key = getKey(note);
    switch (note.type) {
      case 1:
        flickMods.set(key, "up");
        break;
      case 3:
        flickMods.set(key, "left");
        break;
      case 4:
        flickMods.set(key, "right");
        break;
      case 2:
        easeMods.set(key, "in");
        break;
      case 5:
      case 6:
        easeMods.set(key, "out");
        break;
    }
  }
  for (const note of score.tapNotes) {
    const key = getKey(note);
    switch (note.type) {
      case 2:
        criticalMods.add(key);
        break;
      case 5:
        traceMods.add(key);
        break;
      case 6:
        traceMods.add(key);
        criticalMods.add(key);
        break;
      case 3:
        tickRemoveMods.add(key);
        break;
      case 7:
        slideStartEndRemoveMods.add(key);
        break;
      case 8:
        criticalMods.add(key);
        slideStartEndRemoveMods.add(key);
        break;
    }
  }
  const objects = [];
  for (const timeScaleChange of score.timeScaleChanges) {
    objects.push({
      type: "timeScale",
      beat: timeScaleChange.tick / score.ticksPerBeat,
      timeScale: timeScaleChange.timeScale
    });
  }
  for (const bpmChange of score.bpmChanges) {
    objects.push({
      type: "bpm",
      beat: bpmChange.tick / score.ticksPerBeat,
      bpm: bpmChange.bpm
    });
  }
  for (const note of score.tapNotes) {
    if (note.lane <= 1 || note.lane >= 14) continue;
    if (note.type !== 1 && note.type !== 2 && note.type !== 5 && note.type !== 6) continue;
    const key = getKey(note);
    if (preventSingles.has(key)) continue;
    if (dedupeSingles.has(key)) continue;
    dedupeSingles.add(key);
    const object = {
      type: "single",
      beat: note.tick / score.ticksPerBeat,
      lane: note.lane - 8 + note.width / 2,
      size: note.width / 2,
      trace: note.type === 5 || note.type === 6,
      critical: note.type === 2 || note.type === 6
    };
    const flickMod = flickMods.get(key);
    if (flickMod) object.direction = flickMod;
    objects.push(object);
  }
  for (const slide of score.slides) {
    const startNote = slide.notes.find(({ type }) => type === 1 || type === 2);
    if (!startNote) continue;
    const object = {
      type: "slide",
      active: slide.type === 3,
      critical: criticalMods.has(getKey(startNote)),
      connections: []
    };
    for (const note of slide.notes) {
      const key2 = getKey(note);
      const beat = note.tick / score.ticksPerBeat;
      const lane = note.lane - 8 + note.width / 2;
      const size = note.width / 2;
      const trace = traceMods.has(key2);
      const critical = object.critical || criticalMods.has(key2);
      const ease = easeMods.get(key2) ?? "linear";
      switch (note.type) {
        case 1: {
          if (!object.active || slideStartEndRemoveMods.has(key2)) {
            const connection = {
              type: "ignore",
              beat,
              lane,
              size,
              ease
            };
            object.connections.push(connection);
          } else {
            const connection = {
              type: "start",
              beat,
              lane,
              size,
              trace,
              critical,
              ease: easeMods.get(key2) ?? "linear"
            };
            object.connections.push(connection);
          }
          break;
        }
        case 2: {
          if (!object.active || slideStartEndRemoveMods.has(key2)) {
            const connection = {
              type: "ignore",
              beat,
              lane,
              size,
              ease
            };
            object.connections.push(connection);
          } else {
            const connection = {
              type: "end",
              beat,
              lane,
              size,
              trace,
              critical
            };
            const flickMod = flickMods.get(key2);
            if (flickMod) connection.direction = flickMod;
            object.connections.push(connection);
          }
          break;
        }
        case 3: {
          if (tickRemoveMods.has(key2)) {
            const connection = {
              type: "attach",
              beat,
              critical
            };
            object.connections.push(connection);
          } else {
            const connection = {
              type: "tick",
              beat,
              lane,
              size,
              trace,
              critical,
              ease
            };
            object.connections.push(connection);
          }
          break;
        }
        case 5: {
          if (tickRemoveMods.has(key2)) break;
          const connection = {
            type: "ignore",
            beat,
            lane,
            size,
            ease
          };
          object.connections.push(connection);
          break;
        }
      }
    }
    objects.push(object);
    if (!object.active) continue;
    const key = getKey(startNote);
    const dupe = dedupeSlides.get(key);
    if (dupe) objects.splice(objects.indexOf(dupe), 1);
    dedupeSlides.set(key, object);
  }
  return {
    offset: score.offset,
    objects
  };
};
var getKey = (note) => `${note.lane}-${note.tick}`;

// practice-engine/vendor/sekai/types.ts
var SekaiFormatError = class extends Error {
  constructor(issues) {
    super(issues.map((issue) => `Line ${issue.line}: ${issue.message}`).join("\n"));
    this.issues = issues;
    this.name = "SekaiFormatError";
  }
};

// practice-engine/vendor/sekai/convert.ts
var numeric = (text) => Number(text);
var positive = (text) => Number.isFinite(numeric(text)) && numeric(text) > 0;
var unquote = (text) => text.replace(/^"|"$/gu, "");
var LINE_EASE = { linear: 0 /* Linear */, in: 2 /* EaseOut */, out: 1 /* EaseIn */ };
var UNJUDGED = /* @__PURE__ */ new Set([122 /* Hidden */, 100 /* GuideBegin */, 103 /* GuideEnd */]);
var UNDRAWN = /* @__PURE__ */ new Set([...UNJUDGED, 120 /* Combo */]);
function sekaiOperation(kind, active, value) {
  switch (kind) {
    case "tap":
      return 1 /* Normal */;
    case "flick":
      return 40 /* Flick */;
    case "trace":
      return 60 /* Trace */;
    case "slide-start":
      if (!active) return 100 /* GuideBegin */;
      return value.trace ? 61 /* SlideBeginTrace */ : 20 /* SlideBegin */;
    case "slide-end":
      if (!active) return 103 /* GuideEnd */;
      if (value.direction) return 42 /* SlideEndFlick */;
      return value.trace ? 62 /* SlideEndTrace */ : 22 /* SlideEnd */;
    case "slide-tick":
    case "attach":
      if (!active) return 122 /* Hidden */;
      return value.trace ? 63 /* SlideConnectionTrace */ : 21 /* SlideConnection */;
    default:
      return active && value.type === "hidden" ? 120 /* Combo */ : 122 /* Hidden */;
  }
}
function judgementType(operation, critical) {
  switch (operation) {
    case 1 /* Normal */:
      return critical ? 2 /* EasyNormal */ : 1 /* Normal */;
    case 20 /* SlideBegin */:
      return critical ? 15 /* SlideBeginEasy */ : 10 /* SlideBegin */;
    case 22 /* SlideEnd */:
      return 11 /* SlideEnd */;
    case 62 /* SlideEndTrace */:
      return 22 /* SlideEndTrace */;
    case 40 /* Flick */:
      return 5 /* Flick */;
    case 42 /* SlideEndFlick */:
      return 12 /* SlideEndFlick */;
    case 60 /* Trace */:
    case 61 /* SlideBeginTrace */:
    case 21 /* SlideConnection */:
    case 63 /* SlideConnectionTrace */:
    case 120 /* Combo */:
      return 21 /* Trace */;
    default:
      return 0 /* None */;
  }
}
function judgementArea(operation, critical) {
  switch (operation) {
    case 1 /* Normal */:
      return critical ? 8 /* EasyDefault */ : 0 /* Default */;
    case 20 /* SlideBegin */:
      return critical ? 9 /* EasySlideBegin */ : 2 /* SlideBegin */;
    case 21 /* SlideConnection */:
    case 120 /* Combo */:
      return 1 /* Slide */;
    case 22 /* SlideEnd */:
      return 3 /* SlideEnd */;
    case 40 /* Flick */:
    case 42 /* SlideEndFlick */:
      return 4 /* Flick */;
    case 60 /* Trace */:
    case 61 /* SlideBeginTrace */:
    case 62 /* SlideEndTrace */:
    case 63 /* SlideConnectionTrace */:
      return 5 /* Trace */;
    default:
      return 0 /* Default */;
  }
}
function inspectSekaiSus(source) {
  const issues = [];
  const rows = [];
  const metadata = {};
  const streams = /* @__PURE__ */ new Map();
  let measureOffset = 0;
  const issue = (row, code, message) => issues.push({ line: row.line, raw: row.raw, code, message });
  for (const [index, raw] of source.split(/\r\n|\r|\n/u).entries()) {
    const text = raw.trim();
    if (!text.startsWith("#")) continue;
    const match = /^#([a-z0-9]+)(?::\s*(.*)|\s+(.*))?$/iu.exec(text);
    if (!match) {
      issues.push({ line: index + 1, raw, code: "invalid", message: "Malformed SUS directive" });
      continue;
    }
    const header = match[1].toUpperCase();
    const data = (match[2] ?? match[3] ?? "").trim();
    const row = { header, data, line: index + 1, raw, measureOffset };
    rows.push(row);
    if (match[2] === void 0) {
      metadata[header] = unquote(data);
      if (header === "MEASUREBS") {
        measureOffset = numeric(data);
        if (!Number.isSafeInteger(measureOffset) || measureOffset < 0)
          issue(row, "invalid", "MEASUREBS must be a nonnegative integer");
      }
      if (header === "WAVEOFFSET" && !Number.isFinite(numeric(data)))
        issue(row, "invalid", "WAVEOFFSET must be finite");
      if (header === "REQUEST" && (!/^"ticks_per_beat [1-9]\d*"$/u.test(data) || !Number.isSafeInteger(Number(unquote(data).slice(15)))))
        issue(row, "unsupported", `Unsupported REQUEST: ${data}`);
      if (header === "NOSPEED") issue(row, "unsupported", "NOSPEED control requires a separate scroll policy");
      continue;
    }
    if (/^BPM[0-9A-Z]{2}$/u.test(header) || /^\d{3}02$/u.test(header)) {
      if (!positive(data)) issue(row, "invalid", "BPM and measure length must be positive and finite");
      continue;
    }
    if (/^TIL[0-9A-Z]{2}$/u.test(header)) {
      if (!/^".*"$/u.test(data)) issue(row, "invalid", "TIL must be quoted");
      for (const item of unquote(data).split(",").map((item2) => item2.trim()).filter(Boolean)) {
        const itemMatch = /^(\d+)'(\d+):(.+)$/u.exec(item);
        if (!itemMatch || !positive(itemMatch[3])) issue(row, "unsupported", `Unsupported scroll change: ${item}`);
      }
      continue;
    }
    if (header === "VOLUME" && unquote(data) === "") continue;
    const channel = /^(\d{3})(08|1[0-9A-Z]|5[0-9A-Z]|[39][0-9A-Z]{2})$/u.exec(header);
    if (!channel) {
      issue(row, "unsupported", `Unsupported SUS channel: ${header}`);
      continue;
    }
    if (Number(channel[1]) + row.measureOffset < 0 || data.length % 2 || !/^[0-9A-Z]*$/iu.test(data)) {
      issue(row, "invalid", "Channel data must contain base36 pairs");
      continue;
    }
    for (let i = 0; i < data.length; i += 2) {
      const pair = data.slice(i, i + 2).toUpperCase();
      if (pair === "00" || channel[2] === "08") continue;
      const type = parseInt(pair[0], 36);
      const lane = parseInt(header[4], 36);
      const width = parseInt(pair[1], 36);
      const family = header[3];
      const supported = family === "1" ? [1, 2, 3, 5, 6, 7, 8] : family === "5" ? [1, 2, 3, 4, 5, 6] : [1, 2, 3, 5];
      if (family === "1" && (lane <= 1 || lane >= 14) && [1, 2, 4].includes(type)) continue;
      if (!supported.includes(type)) issue(row, "unsupported", `Unsupported note type ${type} in ${header}`);
      if (lane < 2 || lane >= 14 || width <= 0 || lane + width > 14)
        issue(row, "invalid", `Note outside the 12 playable lanes: ${header}:${pair}`);
      if (family === "3" || family === "9") {
        const key = `${family}-${header[5]}`;
        const stream = streams.get(key) ?? [];
        stream.push({ row, position: Number(header.slice(0, 3)) + row.measureOffset + i / data.length, type });
        streams.set(key, stream);
      }
    }
  }
  for (const stream of streams.values()) {
    let open;
    for (const point of stream.sort((a, b) => a.position - b.position)) {
      if (point.type === 1) {
        if (open) issue(point.row, "invalid", "Slide starts before the previous slide ends");
        open = point.row;
      } else if (!open) issue(point.row, "invalid", "Slide node has no start");
      if (point.type === 2) open = void 0;
    }
    if (open) issue(open, "invalid", "Slide has no end");
  }
  if (!metadata.REQUEST) issues.push({ line: 0, raw: "", code: "invalid", message: "Missing ticks_per_beat REQUEST" });
  const bpmIds = new Set(rows.filter((row) => /^BPM../u.test(row.header)).map((row) => row.header.slice(3)));
  for (const row of rows.filter((row2) => /^\d{3}08$/u.test(row2.header))) {
    for (let i = 0; i < row.data.length; i += 2) {
      const id = row.data.slice(i, i + 2).toUpperCase();
      if (id !== "00" && !bpmIds.has(id)) issue(row, "invalid", `Undefined BPM reference ${id}`);
    }
  }
  return { issues, rows, metadata };
}
function convertSekaiSus(sourceSus, options = {}) {
  if (sourceSus.length > 8 * 1024 * 1024) throw new RangeError("SUS exceeds 8 Mi characters");
  const inspected = inspectSekaiSus(sourceSus);
  if (inspected.issues.length) throw new SekaiFormatError(inspected.issues);
  const { rows, metadata } = inspected;
  const speedIds = rows.filter((row) => /^TIL../u.test(row.header));
  const selectedSpeed = metadata.HISPEED?.toUpperCase() ?? speedIds[0]?.header.slice(3);
  if (selectedSpeed && !speedIds.some((row) => row.header.slice(3) === selectedSpeed))
    throw new SekaiFormatError([{ line: 0, raw: "", code: "invalid", message: `Undefined HISPEED ${selectedSpeed}` }]);
  const normalized = rows.filter((row) => !/^TIL../u.test(row.header) || row.header.slice(3) === selectedSpeed).map(
    (row) => `#${row.header}${/^\d|^(BPM|TIL|VOLUME)/u.test(row.header) ? ": " : " "}${/^\d{3}(08|[1359])/u.test(row.header) ? row.data.toUpperCase() : row.data}`
  ).join("\n");
  const usc = susToUSC(normalized);
  const bpmObjects = usc.objects.filter((object) => object.type === "bpm").sort((a, b) => a.beat - b.beat);
  if (!bpmObjects.length || bpmObjects[0].beat !== 0)
    throw new SekaiFormatError([
      { line: 0, raw: "", code: "invalid", message: "A BPM event at beat zero is required" }
    ]);
  const bpmChanges = bpmObjects.map((object) => ({
    tick: object.beat * PPQ,
    beat: object.beat,
    timeMs: 0,
    bpm: object.bpm
  }));
  for (let i = 1; i < bpmChanges.length; i++) {
    const previous = bpmChanges[i - 1];
    bpmChanges[i].timeMs = previous.timeMs + (bpmChanges[i].beat - previous.beat) * 6e4 / previous.bpm;
  }
  const toTime = (beat) => {
    let low = 0, high = bpmChanges.length;
    while (low < high) {
      const mid = low + high >>> 1;
      if (bpmChanges[mid].beat <= beat) low = mid + 1;
      else high = mid;
    }
    const segment = bpmChanges[Math.max(0, low - 1)];
    return segment.timeMs + (beat - segment.beat) * 6e4 / segment.bpm;
  };
  const timeScaleChanges = usc.objects.filter((object) => object.type === "timeScale").map((object) => ({ timeMs: toTime(object.beat), scale: object.timeScale })).sort((a, b) => a.timeMs - b.timeMs);
  const visualMap = new VisualTimeMap(timeScaleChanges);
  const bars = rows.filter((row) => /^\d{3}02$/u.test(row.header)).map((row) => ({ measure: Number(row.header.slice(0, 3)) + row.measureOffset, length: Number(row.data), beat: 0 })).sort((a, b) => a.measure - b.measure);
  if (!bars.length || bars[0].measure !== 0)
    throw new SekaiFormatError([
      { line: 0, raw: "", code: "invalid", message: "A measure length at measure zero is required" }
    ]);
  for (let i = 1; i < bars.length; i++)
    bars[i].beat = bars[i - 1].beat + (bars[i].measure - bars[i - 1].measure) * bars[i - 1].length;
  const measureStartBeat = (measure) => {
    let low = 0;
    let high = bars.length;
    while (low < high) {
      const mid = low + high >>> 1;
      if (bars[mid].measure <= measure) low = mid + 1;
      else high = mid;
    }
    const bar = bars[Math.max(0, low - 1)];
    return bar.beat + (measure - bar.measure) * bar.length;
  };
  const markerNotes = [];
  for (const row of rows) {
    if (!/^\d{3}1[0-9A-Z]$/u.test(row.header) || !row.data.length) continue;
    const lane = parseInt(row.header[4], 36);
    if (lane !== 0 && lane !== 15) continue;
    const measure = Number(row.header.slice(0, 3)) + row.measureOffset;
    const bar = bars.findLast((item) => item.measure <= measure);
    if (!bar) continue;
    const divisions = row.data.length / 2;
    for (let i = 0; i < row.data.length; i += 2) {
      const type = parseInt(row.data[i], 36);
      const size = parseInt(row.data[i + 1], 36);
      const supportedMarker = lane === 0 ? type === 4 : type === 1 || type === 2;
      if (!supportedMarker || size !== 1) continue;
      const beat = measureStartBeat(measure) + i / 2 / divisions * bar.length;
      markerNotes.push({ beat, lane, size, type });
    }
  }
  const markerKey = (beat, lane, size) => `${Math.round(beat * 1e9)}:${lane}:${size}`;
  const markerNoteKeys = new Set(markerNotes.map((item) => markerKey(item.beat, item.lane, item.size)));
  const skillMarkers = markerNotes.filter((item) => item.lane === 0 && item.type === 4).sort((a, b) => a.beat - b.beat);
  const feverMarkers = markerNotes.filter((item) => item.lane === 15 && (item.type === 1 || item.type === 2)).sort((a, b) => a.beat - b.beat);
  const skills = skillMarkers.map((item, index) => ({
    index,
    tick: item.beat * PPQ,
    timeMs: toTime(item.beat)
  }));
  const fever = [];
  let feverStart = null;
  for (const marker of feverMarkers) {
    if (marker.type === 1) {
      feverStart = marker;
    } else if (marker.type === 2 && feverStart && marker.beat > feverStart.beat) {
      fever.push({
        index: fever.length,
        startTick: feverStart.beat * PPQ,
        endTick: marker.beat * PPQ,
        startTimeMs: toTime(feverStart.beat),
        endTimeMs: toTime(marker.beat)
      });
      feverStart = null;
    }
  }
  const notes = [];
  const lines = [];
  const add = (value, kind, active, objectIndex, connectionIndex) => {
    const critical = value.critical ?? false;
    const operation = sekaiOperation(kind, active, value);
    const pos = (value.lane - value.size + 6) * 2;
    const size = value.size * 4;
    const note = {
      id: notes.length,
      tick: value.beat * PPQ,
      beat: value.beat,
      timeMs: toTime(value.beat),
      pos,
      size,
      laneX: value.lane / 6,
      width: value.size / 3,
      operateType: operation,
      judgementType: judgementType(operation, critical),
      judgementAreaOffsetType: judgementArea(operation, critical),
      direction: value.direction === "left" ? 1 /* Left */ : value.direction === "right" ? 2 /* Right */ : 0 /* Normal */,
      critical,
      judged: !UNJUDGED.has(operation),
      visible: !UNDRAWN.has(operation),
      lineIds: [],
      slideAlong: kind === "attach" || operation === 120 /* Combo */,
      indexInLine: connectionIndex ?? null,
      easeL: connectionIndex === void 0 ? null : LINE_EASE[value.ease ?? "linear"],
      easeR: connectionIndex === void 0 ? null : LINE_EASE[value.ease ?? "linear"],
      sekai: {
        kind,
        active,
        trace: value.trace ?? false,
        ease: value.ease ?? "linear",
        objectIndex,
        ...value.direction ? { direction: value.direction } : {},
        ...connectionIndex === void 0 ? {} : { connectionIndex }
      }
    };
    notes.push(note);
    return note;
  };
  for (const [objectIndex, object] of usc.objects.entries()) {
    if (object.type === "single" && markerNoteKeys.has(markerKey(object.beat, object.lane, object.size))) continue;
    if (object.type === "single")
      add(object, object.direction ? "flick" : object.trace ? "trace" : "tap", true, objectIndex);
    if (object.type !== "slide") continue;
    validateSlide(object, objectIndex);
    const path = object.connections.filter((connection) => "lane" in connection);
    const line = {
      id: lines.length,
      kind: object.active ? "long" : "guide",
      critical: object.critical,
      noteIds: [],
      sekai: {
        active: object.active,
        kind: !object.active ? "guide" : path.every((point) => point.lane === path[0].lane && point.size === path[0].size) ? "hold" : "slide"
      }
    };
    for (const [connectionIndex, connection] of object.connections.entries()) {
      const kind = connection.type === "start" ? "slide-start" : connection.type === "end" ? "slide-end" : connection.type === "tick" ? "slide-tick" : connection.type === "attach" ? "attach" : "hidden";
      let position = "lane" in connection ? connection : void 0;
      if (!position) {
        const before = path.findLast((point) => point.beat <= connection.beat);
        const after = path.find((point) => point.beat >= connection.beat);
        const progress = after.beat === before.beat ? 0 : (visualMap.toScaledTimeMs(toTime(connection.beat)) - visualMap.toScaledTimeMs(toTime(before.beat))) / (visualMap.toScaledTimeMs(toTime(after.beat)) - visualMap.toScaledTimeMs(toTime(before.beat)));
        const eased = sekaiEase("ease" in before ? before.ease : "linear", progress);
        position = {
          type: "ignore",
          beat: connection.beat,
          lane: before.lane + (after.lane - before.lane) * eased,
          size: before.size + (after.size - before.size) * eased,
          ease: "linear"
        };
      }
      const note = add({ ...position, ...connection }, kind, object.active, objectIndex, connectionIndex);
      note.lineIds.push(line.id);
      line.noteIds.push(note.id);
    }
    if (object.active) {
      for (let i = 1; i < path.length; i++) {
        const before = path[i - 1];
        const after = path[i];
        for (let beat = Math.ceil(before.beat * 2) / 2; beat < after.beat; beat += 0.5) {
          if (beat === path[0].beat) continue;
          const a = visualMap.toScaledTimeMs(toTime(before.beat));
          const b = visualMap.toScaledTimeMs(toTime(after.beat));
          const progress = b === a ? 0 : (visualMap.toScaledTimeMs(toTime(beat)) - a) / (b - a);
          const eased = sekaiEase("ease" in before ? before.ease : "linear", progress);
          const note = add({
            beat,
            lane: before.lane + (after.lane - before.lane) * eased,
            size: before.size + (after.size - before.size) * eased,
            type: "hidden"
          }, "hidden", true, objectIndex);
          note.lineIds.push(line.id);
        }
      }
    }
    lines.push(line);
  }
  notes.sort((a, b) => a.timeMs - b.timeMs || a.id - b.id);
  const bgmOffsetMs = options.bgmOffsetMs ?? usc.offset * 1e3;
  if (!Number.isFinite(bgmOffsetMs)) throw new RangeError("bgmOffsetMs must be finite");
  return {
    chart: {
      version: 1,
      bpmChanges,
      signatureChanges: bars.map((bar) => ({
        tick: bar.beat * PPQ,
        beat: bar.beat,
        timeMs: toTime(bar.beat),
        numerator: bar.length,
        denominator: 4
      })),
      timeScaleChanges,
      notes,
      lines,
      timeline: { skills, fever, callChanges: [] },
      durationMs: notes.at(-1)?.timeMs ?? 0
    },
    metadata,
    sourceSus,
    bgmOffsetMs,
    ...options.audio === void 0 ? {} : { audio: options.audio },
    ...options.sourceUrl === void 0 ? {} : { sourceUrl: options.sourceUrl }
  };
}
function validateSlide(slide, index) {
  const connections = slide.connections;
  if (connections.length < 2 || connections.at(-1).beat <= connections[0].beat || connections.some((point, i) => i > 0 && point.beat <= connections[i - 1].beat)) {
    throw new SekaiFormatError([
      { line: 0, raw: "", code: "invalid", message: `Incomplete or unordered slide object ${index}` }
    ]);
  }
}
function sekaiEase(ease, progress) {
  const p = Math.max(0, Math.min(1, progress));
  return ease === "in" ? p * p : ease === "out" ? 1 - (1 - p) * (1 - p) : p;
}
export {
  ChartSession,
  JudgementAreaOffsetType,
  NoteDirection,
  NoteJudgementType,
  NoteOperateType,
  NoteSimulateJudgement,
  VisualTimeMap,
  breaksCombo,
  comboBonus,
  contribution,
  convertSekaiSus,
  incrementsCombo,
  inspectSekaiSus,
  judge,
  judgementFactor,
  lifeDamage,
  noteWeight,
  perfectCeiling,
  projectSekaiSoloScore,
  sekaiEase
};
