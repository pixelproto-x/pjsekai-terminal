import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const DATA_REPOS = Object.freeze({
  jp: "sekai-master-db-diff",
  tw: "sekai-master-db-tc-diff",
  en: "sekai-master-db-en-diff",
  kr: "sekai-master-db-kr-diff",
  cn: "sekai-master-db-cn-diff",
});
export const REGIONS = Object.freeze(Object.keys(DATA_REPOS));
export const DIFFICULTIES = Object.freeze(["easy", "normal", "hard", "expert", "master", "append"]);
export const WORKER_BASE = "https://pjsekai-player-api.a0983439343.workers.dev";
export const RESOLVER_VERSION = "tc-first-cache-v4-removed-songs";
export const REMOVED_SONG_BUNDLES = new Set(["jacket_s_241", "jacket_s_290"]);

export function isValidSus(text) {
  return typeof text === "string" &&
    text.length > 0 &&
    text.length <= 8_000_000 &&
    /^#BPM[0-9A-Z]{2}:/im.test(text) &&
    /^#\d{3}[1-9a-z][0-9a-z]{1,2}:/im.test(text);
}

export function uniqueJpBundleMap(songs) {
  const grouped = new Map();
  for (const song of songs) {
    const bundle = String(song?.assetbundleName || "").trim();
    const id = Number(song?.id);
    if (!bundle || song?.isFullLength || !Number.isSafeInteger(id) || id < 1) continue;
    const ids = grouped.get(bundle) || new Set();
    ids.add(id);
    grouped.set(bundle, ids);
  }
  return new Map([...grouped].filter(([, ids]) => ids.size === 1).map(([bundle, ids]) => [bundle, [...ids][0]]));
}
export function isValidPublishedAt(value, now = Date.now()) {
  if (value === null || value === undefined || value === "" || typeof value === "boolean") return false;
  if (typeof value !== "number" && typeof value !== "string") return false;
  if (typeof value === "string" && !/^\d+(?:\.\d+)?$/.test(value.trim())) return false;
  const timestamp = Number(value);
  return Number.isFinite(timestamp) && timestamp > 0 && timestamp <= now;
}

export function buildScanTargets(region, songs, difficulties, jpIds = new Map(), now = Date.now()) {
  const songById = new Map();
  for (const song of songs) {
    const id = Number(song?.id);
    if (Number.isSafeInteger(id) && id > 0 && song?.title && !song.isFullLength && !REMOVED_SONG_BUNDLES.has(String(song?.assetbundleName || "").trim()) &&
        isValidPublishedAt(song.publishedAt, now)) songById.set(id, song);
  }
  const targets = new Map();
  for (const entry of difficulties) {
    const musicId = Number(entry?.musicId);
    const difficulty = String(entry?.musicDifficulty || "").toLowerCase();
    if (!songById.has(musicId) || !DIFFICULTIES.includes(difficulty)) continue;
    const song = songById.get(musicId);
    const key = musicId + "/" + difficulty;
    if (targets.has(key)) continue;
    const bundle = String(song.assetbundleName || "").trim();
    targets.set(key, {
      region,
      musicId,
      difficulty,
      title: String(song.title || ""),
      jpMusicId: region === "jp" ? null : (jpIds.get(bundle) ?? null),
    });
  }
  return [...targets.values()];
}

async function fetchJson(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(30_000) });
  if (!response.ok) throw new Error("HTTP " + response.status + " loading " + url);
  const value = await response.json();
  if (!Array.isArray(value)) throw new Error("Expected JSON array from " + url);
  return value;
}

async function loadCatalogues() {
  return Promise.all(REGIONS.map(async region => {
    const base = "https://sekai-world.github.io/" + DATA_REPOS[region];
    const [songs, difficulties] = await Promise.all([
      fetchJson(base + "/musics.json"),
      fetchJson(base + "/musicDifficulties.json"),
    ]);
    return { region, songs, difficulties };
  }));
}

async function withConcurrency(items, limit, task) {
  const results = new Array(items.length);
  let next = 0;
  async function worker() {
    while (true) {
      const index = next++;
      if (index >= items.length) return;
      results[index] = await task(items[index], index);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

async function checkTarget(target) {
  const url = new URL(
    WORKER_BASE + "/api/chart/" + target.region + "/" + target.musicId + "/" + target.difficulty,
  );
  if (target.jpMusicId) url.searchParams.set("jpMusicId", String(target.jpMusicId));
  let lastError = "";
  let lastStatus = 0;
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Origin: "https://pixelproto-x.github.io", Accept: "text/plain,*/*;q=0.8" },
        signal: AbortSignal.timeout(45_000),
      });
      lastStatus = response.status;
      const body = response.ok ? await response.text() : "";
      let errorDetail = "";
      if (!response.ok) {
        try {
          const payload = await response.json();
          errorDetail = String(payload?.error || "");
          if (Array.isArray(payload?.attempts)) errorDetail += ": " + payload.attempts.join(" | ");
        } catch { /* Keep the HTTP status when the error body is not JSON. */ }
      }
      const valid = response.ok && isValidSus(body);
      if (valid || (response.status < 500 && response.status !== 429)) {
        return {
          ...target,
          status: response.status,
          ok: valid,
          bytes: body.length,
          sourceRegion: response.headers.get("x-chart-source-region") || "",
          sourceBucket: response.headers.get("x-chart-source-bucket") || "",
          sourceHost: response.headers.get("x-chart-source-host") || "",
          error: response.ok && !valid ? "INVALID_SUS_PAYLOAD" : errorDetail,
        };
      }
      lastError = "HTTP " + response.status + (errorDetail ? ": " + errorDetail : "");
    } catch (error) {
      lastStatus = 0;
      lastError = error?.name === "TimeoutError" ? "TIMEOUT" : String(error?.message || error);
    }
    await new Promise(resolve => setTimeout(resolve, 750 * (attempt + 1)));
  }
  return { ...target, status: lastStatus, ok: false, bytes: 0, sourceRegion: "", sourceBucket: "", sourceHost: "", error: lastError };
}

export function classifyFailure(item) {
  const detail = String(item?.error || "");
  if (item?.error === "INVALID_SUS_PAYLOAD" || /invalid SUS payload/i.test(detail)) return "無效 SUS";
  if (item?.status === 404) return "來源沒有譜面（404）";
  if (item?.status === 403 || /HTTP 403/.test(detail)) return "來源拒絕存取（403）";
  if (item?.status === 429 || /HTTP 429/.test(detail)) return "來源限流（429）";
  if (item?.status === 0 || /timeout|network error/i.test(detail)) return "逾時／網路錯誤";
  if (item?.status >= 500) return "Worker／上游錯誤（5xx）";
  return "其他錯誤";
}

function markdownReport(report) {
  const failures = report.results.filter(item => !item.ok);
  const categories = new Map();
  const hosts = new Map();
  for (const item of report.results) {
    if (item.ok && item.sourceHost) {
      const key = (item.sourceBucket || "unknown") + " / " + item.sourceHost;
      hosts.set(key, (hosts.get(key) || 0) + 1);
    }
    if (item.ok) continue;
    const category = classifyFailure(item);
    categories.set(category, (categories.get(category) || 0) + 1);
  }
  const lines = [
    "# 五服完整譜面覆蓋掃描",
    "",
    "- 掃描時間：" + report.scannedAt,
    "- Worker：" + report.worker,
    "- Resolver：" + report.resolverVersion,
    "- 檢查數：" + report.total,
    "- 通過：" + report.passed,
    "- 失敗：" + report.failed,
    "",
    "| 伺服器 | 可用譜面 | 檢查數 | 缺少/錯誤 |",
    "|---|---:|---:|---:|",
  ];
  for (const region of REGIONS) {
    const rows = report.results.filter(item => item.region === region);
    const passed = rows.filter(item => item.ok).length;
    lines.push("| " + region.toUpperCase() + " | " + passed + " | " + rows.length + " | " + (rows.length - passed) + " |");
  }
  lines.push("", "## 錯誤分類", "", "| 類型 | 數量 |", "|---|---:|");
  for (const [category, count] of categories) lines.push("| " + category + " | " + count + " |");
  lines.push("", "## 成功來源 Bucket／主機", "", "| Bucket | 主機 | 成功數 |", "|---|---|---:|");
  for (const [source, count] of hosts) {
    const [bucket, host] = source.split(" / ");
    lines.push("| " + bucket + " | " + host + " | " + count + " |");
  }
  lines.push("", "## 失敗清單", "", "| 伺服器 | 歌曲 ID | 歌名 | 難度 | HTTP | 錯誤 |", "|---|---:|---|---|---:|---|");
  for (const item of failures) {
    const detail = String(item.error || "CHART_NOT_FOUND").replaceAll("|", "\\|").slice(0, 600);
    lines.push("| " + item.region.toUpperCase() + " | " + item.musicId + " | " + item.title.replaceAll("|", "\\|") + " | " + item.difficulty.toUpperCase() + " | " + item.status + " | " + detail + " |");
  }
  return lines.join("\n") + "\n";
}

export async function runFullScan({ outputDir = "reports/chart-coverage", concurrency = 3 } = {}) {
  const catalogues = await loadCatalogues();
  const jpCatalogue = catalogues.find(item => item.region === "jp");
  const jpIds = uniqueJpBundleMap(jpCatalogue.songs);
  const targets = catalogues.flatMap(catalogue =>
    buildScanTargets(catalogue.region, catalogue.songs, catalogue.difficulties, jpIds),
  );
  let completed = 0;
  const results = await withConcurrency(targets, concurrency, async target => {
    const result = await checkTarget(target);
    completed += 1;
    if (completed % 100 === 0 || completed === targets.length) {
      console.log("Progress " + completed + "/" + targets.length);
    }
    return result;
  });
  const report = {
    scannedAt: new Date().toISOString(),
    worker: WORKER_BASE,
    resolverVersion: RESOLVER_VERSION,
    concurrency,
    total: results.length,
    passed: results.filter(item => item.ok).length,
    failed: results.filter(item => !item.ok).length,
    regions: Object.fromEntries(REGIONS.map(region => {
      const rows = results.filter(item => item.region === region);
      return [region, { total: rows.length, passed: rows.filter(item => item.ok).length, failed: rows.filter(item => !item.ok).length }];
    })),
    results,
  };
  const directory = resolve(outputDir);
  await mkdir(directory, { recursive: true });
  await writeFile(resolve(directory, "coverage.json"), JSON.stringify(report, null, 2) + "\n");
  await writeFile(resolve(directory, "coverage.md"), markdownReport(report));
  console.log("Resolver " + RESOLVER_VERSION);
  console.log(markdownReport(report));
  return report;
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  runFullScan({
    outputDir: process.env.CHART_SCAN_OUTPUT || "reports/chart-coverage",
    concurrency: Math.max(1, Math.min(6, Number(process.env.CHART_SCAN_CONCURRENCY) || 3)),
  }).then(report => {
    if (report.failed > 0) process.exitCode = 1;
  }).catch(error => {
    console.error(error);
    process.exitCode = 1;
  });
}
