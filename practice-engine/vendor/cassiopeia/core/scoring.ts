import { NoteOperateType, NoteSimulateJudgement } from "./enums.js";

const TEN_PERCENT_TYPES = new Set<NoteOperateType>([
  NoteOperateType.SlideConnection,
  NoteOperateType.Trace,
  NoteOperateType.SlideBeginTrace,
  NoteOperateType.SlideEndTrace,
  NoteOperateType.SlideConnectionTrace,
  NoteOperateType.GuideBeginTrace,
  NoteOperateType.GuideEndTrace,
  NoteOperateType.Combo,
]);
const FLICK_TYPES = new Set<NoteOperateType>([
  NoteOperateType.Flick,
  NoteOperateType.SlideBeginFlick,
  NoteOperateType.SlideEndFlick,
  NoteOperateType.GuideBeginFlick,
]);

export type ScoringComboPolicy = "sequential" | "strict-prior-note-time";
export interface ScoringNote {
  readonly timeMs?: number;
  readonly operateType: NoteOperateType;
  readonly critical?: boolean;
}

/** Canonical-time-sorted notes; members of one time group share its prior combo. */
export function perfectCeilingAtNoteTimes(
  notes: ReadonlyArray<ScoringNote & { readonly timeMs: number }>,
): number {
  let total = 0,
    count = 0,
    prior = 0,
    time = Number.NaN,
    groupWeightTenths = 0;
  for (const note of notes) {
    if (note.timeMs !== time) {
      total += (groupWeightTenths * (1 + comboBonus(prior))) / 10;
      time = note.timeMs;
      prior = count;
      groupWeightTenths = 0;
    }
    groupWeightTenths += Math.round(noteWeight(note.operateType, note.critical) * 10);
    count++;
  }
  return total + (groupWeightTenths * (1 + comboBonus(prior))) / 10;
}

export const LIFE_BASE = 1000;
export const LIFE_DANGER = 300;

export function judgementFactor(judgement: NoteSimulateJudgement): number {
  if (judgement === NoteSimulateJudgement.Just || judgement === NoteSimulateJudgement.Perfect) return 1;
  if (judgement === NoteSimulateJudgement.Great) return 0.7;
  if (judgement === NoteSimulateJudgement.Good) return 0.5;
  return 0;
}

/** PJSK note weights: normal 1, critical 2, critical flick 3, ticks/traces 0.1/0.2. */
export function noteWeight(type: NoteOperateType, critical = false): number {
  if (TEN_PERCENT_TYPES.has(type)) return critical ? 0.2 : 0.1;
  if (!critical) return 1;
  return FLICK_TYPES.has(type) ? 3 : 2;
}

/** PJSK combo bonus: +1% per 100 completed combos, capped at +10%. */
export function comboBonus(previousCombo: number): number {
  return Math.min(Math.max(0, Math.floor(previousCombo / 100)), 10) * 0.01;
}

export function contribution(
  judgement: NoteSimulateJudgement,
  type: NoteOperateType,
  previousCombo: number,
  critical = false,
): number {
  return judgementFactor(judgement) * noteWeight(type, critical) * (1 + comboBonus(previousCombo));
}

export function perfectCeiling(notes: ReadonlyArray<NoteOperateType | ScoringNote>): number {
  return notes.reduce((sum, value, index) => {
    const note = typeof value === "number" ? { operateType: value, critical: false } : value;
    return sum + noteWeight(note.operateType, note.critical) * (1 + comboBonus(index));
  }, 0);
}

export function normalizeScore(
  contributionSum: number,
  ceiling: number,
  life: number,
): number {
  if (ceiling <= 0) return 0;
  // This is a normalized practice score; official score also needs team power,
  // difficulty multiplier, skill effects and live FEVER state.
  void life;
  return Math.round((1_000_000 * contributionSum) / ceiling);
}

/**
 * Project SEKAI solo base score before character-skill bonuses.
 * Per-note points are weighted by note kind, judgement, combo and song level;
 * the chart's weighted note count is the denominator. Skill/FEVER multipliers
 * are deliberately not guessed here.
 */
export function projectSekaiSoloScore(
  contributionSum: number,
  weightedNoteTotal: number,
  totalPower: number,
  musicLevel: number,
): number {
  if (![contributionSum, weightedNoteTotal, totalPower, musicLevel].every(Number.isFinite))
    throw new TypeError("PJSK score inputs must be finite.");
  if (contributionSum < 0 || weightedNoteTotal < 0 || totalPower < 0 || musicLevel < 1 || musicLevel > 50)
    throw new RangeError("PJSK score inputs are outside their supported range.");
  if (weightedNoteTotal === 0 || totalPower === 0) return 0;
  const levelMultiplier = 1 + 0.005 * (musicLevel - 5);
  return Math.floor((totalPower * 4 * levelMultiplier * contributionSum) / weightedNoteTotal);
}

export function lifeDamage(
  judgement: NoteSimulateJudgement,
  type?: NoteOperateType,
  critical = false,
): number {
  if (judgement === NoteSimulateJudgement.Bad) return 50;
  if (judgement === NoteSimulateJudgement.Miss) {
    return type !== undefined && TEN_PERCENT_TYPES.has(type) && !critical ? 40 : 80;
  }
  return 0;
}

/** PJSK combo continues on GREAT/PERFECT; GOOD, BAD and MISS break it. */
export function incrementsCombo(judgement: NoteSimulateJudgement): boolean {
  return judgement >= NoteSimulateJudgement.Great && judgement <= NoteSimulateJudgement.Just;
}

export function breaksCombo(judgement: NoteSimulateJudgement): boolean {
  return (
    judgement === NoteSimulateJudgement.Good ||
    judgement === NoteSimulateJudgement.Bad ||
    judgement === NoteSimulateJudgement.Miss
  );
}

export function preservesCombo(judgement: NoteSimulateJudgement): boolean {
  return (
    judgement === NoteSimulateJudgement.Wait ||
    judgement === NoteSimulateJudgement.Pass ||
    incrementsCombo(judgement)
  );
}