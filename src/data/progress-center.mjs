export const PROGRESS_STORAGE_KEY = "pjskProgressCenterV1";
export const PROGRESS_SCHEMA_VERSION = 1;
export const MAX_GOALS = 100;
export const MAX_ACTIVITY = 200;

export function normalizeGoal(input, now = new Date().toISOString()) {
  const title = String(input?.title || "").trim().slice(0, 48);
  const target = Math.floor(Number(input?.target));
  if (!title) throw new Error("請輸入挑戰名稱");
  if (!Number.isFinite(target) || target < 1 || target > 1000000) throw new Error("目標數值必須介於 1 到 1,000,000");
  return {
    id: String(input?.id || crypto.randomUUID()),
    title,
    category: ["song", "card", "event", "player", "other"].includes(input?.category) ? input.category : "other",
    target,
    progress: Math.max(0, Math.min(target, Math.floor(Number(input?.progress) || 0))),
    unit: String(input?.unit || "").trim().slice(0, 12),
    createdAt: input?.createdAt || now,
    updatedAt: input?.updatedAt || now,
    completedAt: input?.completedAt || null
  };
}

export function createProgressState(value = {}) {
  const goals = Array.isArray(value.goals) ? value.goals.slice(0, MAX_GOALS).map((goal) => normalizeGoal(goal)) : [];
  const activity = Array.isArray(value.activity) ? value.activity.slice(0, MAX_ACTIVITY).filter((entry) =>
    entry && typeof entry.title === "string" && Number.isFinite(Date.parse(entry.at))
  ) : [];
  return { version: PROGRESS_SCHEMA_VERSION, goals, activity };
}

export function updateGoalProgress(goal, delta, now = new Date().toISOString()) {
  const progress = Math.max(0, Math.min(goal.target, goal.progress + Math.trunc(Number(delta) || 0)));
  return {
    ...goal,
    progress,
    updatedAt: now,
    completedAt: progress >= goal.target ? (goal.completedAt || now) : null
  };
}

export function summarizeProgress(state, external = {}) {
  const completed = state.goals.filter((goal) => goal.progress >= goal.target).length;
  const totalProgress = state.goals.reduce((sum, goal) => sum + goal.progress, 0);
  const songRecords = Object.keys(external.songRecords || {}).length;
  const favorites = Array.isArray(external.savedPlayers) ? external.savedPlayers.filter((player) => player.favorite).length : 0;
  const cards = Array.isArray(external.cardFavorites) ? external.cardFavorites.length : 0;
  return { goals: state.goals.length, completed, active: state.goals.length - completed, totalProgress, songRecords, favorites, cards };
}

export function getProgressAchievements(state, external = {}) {
  const summary = summarizeProgress(state, external);
  const checks = [
    ["first-goal", "啟程", "建立第一個挑戰", summary.goals >= 1],
    ["goal-five", "目標管理者", "建立五個挑戰", summary.goals >= 5],
    ["first-complete", "完成目標", "完成第一個挑戰", summary.completed >= 1],
    ["goal-ten", "持之以恆", "完成十個挑戰", summary.completed >= 10],
    ["song-record-five", "留下足跡", "記錄五首歌曲的遊玩成績", summary.songRecords >= 5],
    ["player-favorite", "玩家收藏家", "收藏一位玩家", summary.favorites >= 1],
    ["card-favorite-ten", "卡片鑑賞家", "收藏十張卡片", summary.cards >= 10],
    ["progress-hundred", "累積前進", "挑戰累積進度達到 100", summary.totalProgress >= 100]
  ];
  return checks.map(([id, title, description, unlocked]) => ({ id, title, description, unlocked }));
}

export function validateProgressBackup(value) {
  if (!value || typeof value !== "object" || value.version !== PROGRESS_SCHEMA_VERSION || !Array.isArray(value.goals) || !Array.isArray(value.activity)) {
    throw new Error("備份格式不正確或版本不相容");
  }
  if (value.goals.length > MAX_GOALS || value.activity.length > MAX_ACTIVITY) throw new Error("備份資料超過允許數量");
  return createProgressState(value);
}
