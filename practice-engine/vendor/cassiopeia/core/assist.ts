import { JudgementAreaOffsetType, NoteJudgementType, NoteSimulateJudgement } from "./enums.js";

export const ASSIST_LEVELS = [0, 1, 2, 3, 4, 5] as const;
export type AssistLevel = (typeof ASSIST_LEVELS)[number];

export const DEFAULT_ASSIST_LEVEL: AssistLevel = 0;
export const MIN_ASSIST_LEVEL: AssistLevel = 0;
export const MAX_ASSIST_LEVEL: AssistLevel = 5;

export type AssistJudgementPriority = 1 | 2 | 3 | 4 | 5 | 6;

export interface AssistJudgeWindow {
  readonly priority: AssistJudgementPriority;
  readonly judgement: NoteSimulateJudgement;
  /** Inclusive early window, in milliseconds. */
  readonly before: number;
  /** Inclusive late window, in milliseconds. */
  readonly after: number;
}

export interface AssistJudgementAreaOffset {
  readonly x: number;
  readonly y: number;
}

export type AssistTimingTable = Readonly<Partial<Record<NoteJudgementType, readonly AssistJudgeWindow[]>>>;
export type AssistAreaOffsetTable = Readonly<Partial<Record<JudgementAreaOffsetType, AssistJudgementAreaOffset>>>;

export const SLIDE_OFFSET_MIN_NOTE_WIDTH = 4;
export const SLIDE_OFFSET_MAX_NOTE_WIDTH = 5;

const N = NoteJudgementType;
const J = NoteSimulateJudgement;
const A = JudgementAreaOffsetType;

function window(
  priority: AssistJudgementPriority,
  judgement: NoteSimulateJudgement,
  before: number,
  after: number,
): AssistJudgeWindow {
  return Object.freeze({ priority, judgement, before, after });
}

function windows(...entries: AssistJudgeWindow[]): readonly AssistJudgeWindow[] {
  return Object.freeze(entries);
}

function normalWindows(
  perfect: number,
  great: number,
  good: number,
  bad: number,
): readonly AssistJudgeWindow[] {
  return windows(
    window(2, J.Perfect, perfect, perfect),
    window(3, J.Great, great, great),
    window(4, J.Good, good, good),
    window(5, J.Bad, bad, bad),
    window(6, J.Miss, bad, bad),
  );
}

function flickWindows(
  perfect: number,
  greatBefore: number,
  greatAfter: number,
  goodBefore: number,
  goodAfter: number,
  badBefore: number,
  badAfter: number,
): readonly AssistJudgeWindow[] {
  return windows(
    window(2, J.Perfect, perfect, perfect),
    window(3, J.Great, greatBefore, greatAfter),
    window(4, J.Good, goodBefore, goodAfter),
    window(5, J.Bad, badBefore, badAfter),
    window(6, J.Miss, badBefore, badAfter),
  );
}

function slideEndWindows(
  perfectBefore: number,
  perfectAfter: number,
  greatBefore: number,
  greatAfter: number,
  goodBefore: number,
  goodAfter: number,
): readonly AssistJudgeWindow[] {
  return windows(
    window(2, J.Perfect, perfectBefore, perfectAfter),
    window(3, J.Great, greatBefore, greatAfter),
    window(4, J.Good, goodBefore, goodAfter),
    window(6, J.Miss, goodBefore, goodAfter),
  );
}

function easyWindows(
  perfect: number,
  great: number,
  good: number,
  bad: number,
): readonly AssistJudgeWindow[] {
  return normalWindows(perfect, great, good, bad);
}

function traceWindows(perfectBefore: number, perfectAfter: number): readonly AssistJudgeWindow[] {
  return windows(
    window(2, J.Perfect, perfectBefore, perfectAfter),
    window(6, J.Miss, perfectBefore, perfectAfter),
  );
}

function timingTable(
  normal: readonly AssistJudgeWindow[],
  flick: readonly AssistJudgeWindow[],
  slideEndFlick: readonly AssistJudgeWindow[],
  slideEnd: readonly AssistJudgeWindow[],
  easy: readonly AssistJudgeWindow[],
  trace: readonly AssistJudgeWindow[],
  slideBegin: readonly AssistJudgeWindow[] = normal,
  slideEndTrace: readonly AssistJudgeWindow[] = trace,
): AssistTimingTable {
  return Object.freeze({
    [N.Normal]: normal,
    [N.EasyNormal]: easy,
    [N.Flick]: flick,
    [N.SlideBegin]: slideBegin,
    [N.SlideEnd]: slideEnd,
    [N.SlideEndFlick]: slideEndFlick,
    [N.SlideBeginEasy]: easy,
    [N.Trace]: trace,
    [N.SlideEndTrace]: slideEndTrace,
  });
}

// Project SEKAI ver. 3.0.5+ normal taps and slide starts.
const NORMAL_0 = normalWindows(41.6667, 83.3333, 108.3333, 125);
const NORMAL_1 = normalWindows(46.6667, 88.3333, 113.3333, 130);
const NORMAL_2 = normalWindows(51.6667, 93.3333, 118.3333, 135);
const NORMAL_3 = normalWindows(56.6667, 98.3333, 123.3333, 140);
const NORMAL_4 = normalWindows(61.6667, 103.3333, 128.3333, 145);
const NORMAL_5 = normalWindows(66.6667, 108.3333, 133.3333, 150);

const FLICK_0 = flickWindows(41.6667, 108.3333, 125, 116.6667, 133.3333, 125, 141.6667);
const FLICK_1 = flickWindows(46.6667, 113.3333, 130, 121.6667, 138.3333, 130, 146.6667);
const FLICK_2 = flickWindows(51.6667, 118.3333, 135, 126.6667, 143.3333, 135, 151.6667);
const FLICK_3 = flickWindows(56.6667, 123.3333, 140, 131.6667, 148.3333, 140, 156.6667);
const FLICK_4 = flickWindows(61.6667, 128.3333, 145, 136.6667, 153.3333, 145, 161.6667);
const FLICK_5 = flickWindows(66.6667, 133.3333, 150, 141.6667, 158.3333, 150, 166.6667);

const SLIDE_END_0 = slideEndWindows(58.3333, 66.6667, 108.3333, 133.3333, 125, 141.6667);
const SLIDE_END_1 = slideEndWindows(63.3333, 71.6667, 113.3333, 138.3333, 130, 146.6667);
const SLIDE_END_2 = slideEndWindows(68.3333, 76.6667, 118.3333, 143.3333, 135, 151.6667);
const SLIDE_END_3 = slideEndWindows(73.3333, 81.6667, 123.3333, 148.3333, 140, 156.6667);
const SLIDE_END_4 = slideEndWindows(78.3333, 86.6667, 128.3333, 153.3333, 145, 161.6667);
const SLIDE_END_5 = slideEndWindows(83.3333, 91.6667, 133.3333, 158.3333, 150, 166.6667);

// Critical tap and slide-start notes have a wider PERFECT and narrower GREAT window.
const EASY_0 = easyWindows(55, 75, 108.3333, 125);
const EASY_1 = easyWindows(60, 80, 113.3333, 130);
const EASY_2 = easyWindows(65, 85, 118.3333, 135);
const EASY_3 = easyWindows(70, 90, 123.3333, 140);
const EASY_4 = easyWindows(75, 95, 128.3333, 145);
const EASY_5 = easyWindows(80, 100, 133.3333, 150);

// Trace slide/tap ticks are binary: touched at the timing window or MISS.
const TRACE_0 = traceWindows(83.3333, 83.3333);
const TRACE_1 = traceWindows(88.3333, 88.3333);
const TRACE_2 = traceWindows(93.3333, 93.3333);
const TRACE_3 = traceWindows(98.3333, 98.3333);
const TRACE_4 = traceWindows(103.3333, 103.3333);
const TRACE_5 = traceWindows(108.3333, 108.3333);

const SLIDE_END_TRACE_0 = traceWindows(108.3333, 133.3333);
const SLIDE_END_TRACE_1 = traceWindows(113.3333, 138.3333);
const SLIDE_END_TRACE_2 = traceWindows(118.3333, 143.3333);
const SLIDE_END_TRACE_3 = traceWindows(123.3333, 148.3333);
const SLIDE_END_TRACE_4 = traceWindows(128.3333, 153.3333);
const SLIDE_END_TRACE_5 = traceWindows(133.3333, 158.3333);

const SLIDE_END_FLICK_0 = SLIDE_END_0;
const SLIDE_END_FLICK_1 = SLIDE_END_1;
const SLIDE_END_FLICK_2 = SLIDE_END_2;
const SLIDE_END_FLICK_3 = SLIDE_END_3;
const SLIDE_END_FLICK_4 = SLIDE_END_4;
const SLIDE_END_FLICK_5 = SLIDE_END_5;

const CRITICAL_FLICK_0 = flickWindows(58.3333, 108.3333, 125, 116.6667, 133.3333, 125, 141.6667);
const CRITICAL_FLICK_1 = flickWindows(63.3333, 113.3333, 130, 121.6667, 138.3333, 130, 146.6667);
const CRITICAL_FLICK_2 = flickWindows(68.3333, 118.3333, 135, 126.6667, 143.3333, 135, 151.6667);
const CRITICAL_FLICK_3 = flickWindows(73.3333, 123.3333, 140, 131.6667, 148.3333, 140, 156.6667);
const CRITICAL_FLICK_4 = flickWindows(78.3333, 128.3333, 145, 136.6667, 153.3333, 145, 161.6667);
const CRITICAL_FLICK_5 = flickWindows(83.3333, 133.3333, 150, 141.6667, 158.3333, 150, 166.6667);

/** Six immutable timing profiles, indexed by {@link AssistLevel}. */
export const ASSIST_TIMING_TABLES: readonly AssistTimingTable[] = Object.freeze([
  timingTable(NORMAL_0, FLICK_0, SLIDE_END_FLICK_0, SLIDE_END_0, EASY_0, TRACE_0, NORMAL_0, SLIDE_END_TRACE_0),
  timingTable(NORMAL_1, FLICK_1, SLIDE_END_FLICK_1, SLIDE_END_1, EASY_1, TRACE_1, NORMAL_1, SLIDE_END_TRACE_1),
  timingTable(NORMAL_2, FLICK_2, SLIDE_END_FLICK_2, SLIDE_END_2, EASY_2, TRACE_2, NORMAL_2, SLIDE_END_TRACE_2),
  timingTable(NORMAL_3, FLICK_3, SLIDE_END_FLICK_3, SLIDE_END_3, EASY_3, TRACE_3, NORMAL_3, SLIDE_END_TRACE_3),
  timingTable(NORMAL_4, FLICK_4, SLIDE_END_FLICK_4, SLIDE_END_4, EASY_4, TRACE_4, NORMAL_4, SLIDE_END_TRACE_4),
  timingTable(NORMAL_5, FLICK_5, SLIDE_END_FLICK_5, SLIDE_END_5, EASY_5, TRACE_5, NORMAL_5, SLIDE_END_TRACE_5),
]);

const CRITICAL_FLICK_TABLES: readonly (readonly AssistJudgeWindow[])[] = Object.freeze([
  CRITICAL_FLICK_0, CRITICAL_FLICK_1, CRITICAL_FLICK_2,
  CRITICAL_FLICK_3, CRITICAL_FLICK_4, CRITICAL_FLICK_5,
]);

function offset(x: number, y = 9999): AssistJudgementAreaOffset {
  return Object.freeze({ x: Math.fround(x), y: Math.fround(y) });
}

function areaOffsetTable(
  defaultX: number,
  slideBeginX: number,
  slideEndX: number,
  traceX: number,
): AssistAreaOffsetTable {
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
    [A.EasySlideBegin]: traceOffset,
  });
}

/** Six immutable hit-area profiles, indexed by {@link AssistLevel}. */
export const ASSIST_AREA_OFFSET_TABLES: readonly AssistAreaOffsetTable[] = Object.freeze([
  areaOffsetTable(1, 2, 3, 2.8),
  areaOffsetTable(1.1, 2.1, 3.1, 2.85),
  areaOffsetTable(1.2, 2.2, 3.2, 2.9),
  areaOffsetTable(1.3, 2.3, 3.3, 2.95),
  areaOffsetTable(1.4, 2.4, 3.4, 3),
  areaOffsetTable(1.5, 2.5, 3.5, 3.1),
]);

function requireInteger(value: number, name: string): void {
  if (!Number.isFinite(value) || !Number.isInteger(value)) {
    throw new TypeError(`${name} must be a finite integer.`);
  }
}

/**
 * Clamp an integer level to the supported range. Fractions and non-finite
 * values are rejected instead of being rounded implicitly.
 */
export function clampAssistLevel(level: number = DEFAULT_ASSIST_LEVEL): AssistLevel {
  requireInteger(level, "Assist level");
  return Math.max(MIN_ASSIST_LEVEL, Math.min(MAX_ASSIST_LEVEL, level)) as AssistLevel;
}

/** Validate an exact level. Invalid integers are rejected rather than clamped. */
export function requireAssistLevel(level: number = DEFAULT_ASSIST_LEVEL): AssistLevel {
  requireInteger(level, "Assist level");
  if (level < MIN_ASSIST_LEVEL || level > MAX_ASSIST_LEVEL) {
    throw new RangeError(`Assist level must be between ${MIN_ASSIST_LEVEL} and ${MAX_ASSIST_LEVEL}.`);
  }
  return level as AssistLevel;
}

/** Lookups reject invalid levels; callers may opt into clamping first. */
export function getAssistTimingTable(level: number = DEFAULT_ASSIST_LEVEL): AssistTimingTable {
  return ASSIST_TIMING_TABLES[requireAssistLevel(level)]!;
}

/** Return priority-ordered windows for a supported judgement type. */
export function getAssistJudgementWindows(
  judgementType: NoteJudgementType,
  level: number = DEFAULT_ASSIST_LEVEL,
  critical = false,
): readonly AssistJudgeWindow[] {
  const validLevel = requireAssistLevel(level);
  if (critical && judgementType === N.Flick) return CRITICAL_FLICK_TABLES[validLevel]!;
  const result = getAssistTimingTable(validLevel)[judgementType];
  if (!result) throw new RangeError(`Unsupported judgement type: ${judgementType}.`);
  return result;
}

/** Lookups reject invalid levels; callers may opt into clamping first. */
export function getAssistAreaOffsetTable(level: number = DEFAULT_ASSIST_LEVEL): AssistAreaOffsetTable {
  return ASSIST_AREA_OFFSET_TABLES[requireAssistLevel(level)]!;
}

/**
 * Resolve a hit-area offset. Note width is required to be finite. Slide widths
 * outside 4..5 are clamped to the nearest endpoint before interpolation.
 */
export function getAssistJudgementAreaOffset(
  offsetType: JudgementAreaOffsetType,
  noteWidth: number,
  level: number = DEFAULT_ASSIST_LEVEL,
): AssistJudgementAreaOffset {
  if (!Number.isFinite(noteWidth)) throw new TypeError("Note width must be finite.");
  const table = getAssistAreaOffsetTable(level);

  if (offsetType !== A.Slide) {
    const stored = table[offsetType];
    if (!stored) throw new RangeError(`Unsupported judgement area offset type: ${offsetType}.`);
    return stored;
  }

  const minimum = table[A.SlideMin]!;
  const maximum = table[A.SlideMax]!;
  const width = Math.fround(noteWidth);
  const span = Math.fround(SLIDE_OFFSET_MAX_NOTE_WIDTH - SLIDE_OFFSET_MIN_NOTE_WIDTH);
  const unclamped = span === 0 ? 0 : Math.fround(Math.fround(width - SLIDE_OFFSET_MIN_NOTE_WIDTH) / span);
  const factor = Math.max(0, Math.min(1, unclamped));
  const delta = Math.fround(maximum.x - minimum.x);
  const x = Math.fround(minimum.x + Math.fround(delta * factor));
  return { x, y: minimum.y };
}
