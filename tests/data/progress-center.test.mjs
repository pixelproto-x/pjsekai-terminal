import test from "node:test";
import assert from "node:assert/strict";
import { createProgressState, normalizeGoal, updateGoalProgress, summarizeProgress, getProgressAchievements, validateProgressBackup } from "../../src/data/progress-center.mjs";

test("normalizes valid challenge data and bounds progress", () => {
  const goal = normalizeGoal({ title: "  MASTER FC  ", target: 10, progress: 20, category: "song" }, "2026-12-05T00:00:00.000Z");
  assert.equal(goal.title, "MASTER FC");
  assert.equal(goal.progress, 10);
  assert.equal(goal.target, 10);
  assert.equal(goal.category, "song");
});

test("rejects empty titles and invalid targets", () => {
  assert.throws(() => normalizeGoal({ title: "", target: 1 }));
  assert.throws(() => normalizeGoal({ title: "test", target: 0 }));
  assert.throws(() => normalizeGoal({ title: "test", target: 1000001 }));
});

test("updates challenge progress without exceeding target", () => {
  const goal = normalizeGoal({ title: "FC", target: 3, progress: 2, id: "a" });
  const completed = updateGoalProgress(goal, 5, "2026-12-05T00:00:00.000Z");
  assert.equal(completed.progress, 3);
  assert.ok(completed.completedAt);
  const reopened = updateGoalProgress(completed, -3);
  assert.equal(reopened.progress, 0);
  assert.equal(reopened.completedAt, null);
});

test("summarizes local cross-feature data", () => {
  const state = createProgressState({ goals: [{ id: "a", title: "FC", target: 5, progress: 5 }] });
  const summary = summarizeProgress(state, { songRecords: { "1:master": {}, "2:expert": {} }, savedPlayers: [{ favorite: true }, { favorite: false }], cardFavorites: ["1", "2"] });
  assert.deepEqual(summary, { goals: 1, completed: 1, active: 0, totalProgress: 5, songRecords: 2, favorites: 1, cards: 2 });
});

test("unlocks achievements from real local activity", () => {
  const state = createProgressState({ goals: [{ id: "a", title: "FC", target: 5, progress: 5 }] });
  const achievements = getProgressAchievements(state, { savedPlayers: [{ favorite: true }] });
  assert.equal(achievements.find((item) => item.id === "first-goal").unlocked, true);
  assert.equal(achievements.find((item) => item.id === "first-complete").unlocked, true);
  assert.equal(achievements.find((item) => item.id === "player-favorite").unlocked, true);
});

test("rejects incompatible or oversized backups", () => {
  assert.throws(() => validateProgressBackup({ version: 2, goals: [], activity: [] }));
  assert.throws(() => validateProgressBackup({ version: 1, goals: Array(101).fill({ title: "x", target: 1 }), activity: [] }));
});
