import { ALLOWED_ORIGIN, REGIONS, parseProfilePath, parseChartPath } from "./routes.mjs";

const UPSTREAM_TIMEOUT_MS = 8000;
const CACHE_TTL_SECONDS = 300;
const CHART_CACHE_TTL_SECONDS = 86400;
const CHART_NOTE_ASSET_BASE = "https://raw.githubusercontent.com/StarMoe-org/Moesekai/main/web/public/notes_new";
const HANEOKA_REGIONS = new Set(["jp", "tw", "en", "kr"]);
const PUBLIC_PROFILE_KEYS = [
  "userGamedata", "userDecks", "userCharacters", "userMusicResults",
  "userChallengeLiveSoloStages", "userChallengeLiveSoloResults",
  "userChallengeLiveSoloHighScoreRewards", "userBonds", "userMaterials",
  "userAreas", "userMysekaiFixtureGameCharacterPerformanceBonuses",
  "userMysekaiGates", "upload_time",
].join(",");

function json(body, status, origin, { cacheSeconds = 0, extraHeaders = {} } = {}) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "access-control-allow-origin": origin,
    "vary": "Origin",
    "x-content-type-options": "nosniff",
    "cache-control": cacheSeconds
      ? `public, max-age=0, s-maxage=${cacheSeconds}`
      : "no-store",
    ...extraHeaders,
  };
  return new Response(JSON.stringify(body), { status, headers });
}

function candidates(region, uid, env) {
  const encodedUid = encodeURIComponent(uid);
  const list = [];

  // HiSekai can retrieve Taiwan player profiles directly by UID, without
  // requiring the player to upload a public Haruki profile. Keep it first
  // for TW; the unified Worker response envelope stays identical.
  if (region === "tw") {
    list.push({
      name: "HiSekai",
      url: `https://api.hisekai.org/tw/user/${encodedUid}/profile`,
      headers: {},
    });
  }

  list.push({
    name: "Haruki Public",
    url: `https://suite-api.haruki.seiunx.com/public/${region}/suite/${encodedUid}?key=${PUBLIC_PROFILE_KEYS}`,
    headers: {},
  });

  // Optional legacy provider credentials remain server-side if already set.
  if (env.HARUKI_TOKEN) {
    list.push({
      name: "Haruki",
      url: `https://public-api.haruki.seiunx.com/sekai-api/v5/api/${region}/user/${encodedUid}/profile`,
      headers: { "X-Haruki-Sekai-Token": env.HARUKI_TOKEN },
    });
  }
  if (env.MOE_TOKEN) {
    list.push({
      name: "Exmeaning",
      url: `https://seka-api.exmeaning.com/api/${region}/user/${encodedUid}/profile`,
      headers: { "x-moe-sekai-token": env.MOE_TOKEN },
    });
  }
  return list;
}

async function fetchSource(source, signal, fetchImpl) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    try {
      const response = await fetchImpl(source.url, {
        method: "GET",
        headers: { accept: "application/json", ...source.headers },
        signal,
      });
      if (!response.ok) {
        if (response.status >= 500 && attempt === 0 && !signal.aborted) continue;
        return { ok: false, status: response.status };
      }

      const data = await response.json();
      if (!data || typeof data !== "object" || Array.isArray(data)) {
        if (attempt === 0 && !signal.aborted) continue;
        return { ok: false, status: 502 };
      }
      return { ok: true, data };
    } catch {
      if (attempt === 0 && !signal.aborted) continue;
      return { ok: false, status: 502 };
    }
  }
  return { ok: false, status: 502 };
}

function upstreamError(statuses, region) {
  // A 404 from one provider is not proof that the player is absent when
  // another configured provider failed transiently. Only report not-found
  // when every candidate returned 404.
  const status = statuses.includes(429) ? 429
    : statuses.some((value) => value >= 500) ? 502
      : statuses.includes(403) ? 403
        : statuses.length > 0 && statuses.every((value) => value === 404) ? 404 : 502;
  return {
    status,
    body: {
      error: status === 404 ? "PLAYER_NOT_FOUND"
        : status === 429 ? "RATE_LIMITED"
          : status === 403 ? "PROFILE_NOT_PUBLIC" : "UPSTREAM_UNAVAILABLE",
      region,
    },
  };
}


const MAX_ACCOUNT_DATA_BYTES = 128 * 1024;
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_TOKEN_CACHE_TTL_MS = 30_000;
const GOOGLE_TOKEN_CACHE_LIMIT = 128;
const verifiedGoogleTokens = new Map();
let googleJwksCache = null;
let googleJwksExpiresAt = 0;
let googleJwksRequest = null;

function decodeBase64Url(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

function decodeJwtPart(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64Url(value)));
}

async function loadGoogleJwks(force = false) {
  if (!force && googleJwksCache && googleJwksExpiresAt > Date.now()) return googleJwksCache;
  if (googleJwksRequest) return googleJwksRequest;
  googleJwksRequest = (async () => {
    let response = null;
    for (let attempt = 0; attempt < 2; attempt += 1) {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 5000);
      try {
        response = await fetch(GOOGLE_JWKS_URL, {
          headers: { accept: "application/json" },
          signal: controller.signal,
        });
      } catch {
        response = null;
      } finally {
        clearTimeout(timeout);
      }
      if (response?.ok) break;
      if (response && response.status < 500 && response.status !== 429) break;
      if (attempt === 0) await new Promise((resolve) => setTimeout(resolve, 200));
    }
    if (!response?.ok) throw new Error("GOOGLE_KEYS_UNAVAILABLE");
    const payload = await response.json();
    const keys = Array.isArray(payload.keys)
      ? payload.keys.filter((key) => key.kty === "RSA" && key.use === "sig" && key.alg === "RS256" && key.kid)
      : [];
    if (!keys.length) throw new Error("GOOGLE_KEYS_INVALID");
    const cacheControl = response.headers.get("cache-control") || "";
    const maxAge = Number(cacheControl.match(/max-age=(\d+)/i)?.[1]) || 3600;
    googleJwksCache = keys;
    googleJwksExpiresAt = Date.now() + Math.max(60, Math.min(maxAge, 86400)) * 1000;
    return keys;
  })();
  try {
    return await googleJwksRequest;
  } finally {
    googleJwksRequest = null;
  }
}

async function verifyGoogleIdentity(request, env) {
  const authorization = request.headers.get("Authorization") || "";
  const match = authorization.match(/^Bearer ([A-Za-z0-9._~-]+)$/);
  if (!match || !env.GOOGLE_CLIENT_ID) return { identity: null, status: 401 };

  const idToken = match[1];
  const cached = verifiedGoogleTokens.get(idToken);
  if (cached && cached.expiresAt > Date.now()) return { identity: cached.identity, status: 200 };
  if (cached) verifiedGoogleTokens.delete(idToken);

  try {
    const parts = idToken.split(".");
    if (parts.length !== 3) return { identity: null, status: 401 };
    const header = decodeJwtPart(parts[0]);
    const claims = decodeJwtPart(parts[1]);
    if (header.alg !== "RS256" || header.typ !== "JWT" || !header.kid) {
      return { identity: null, status: 401 };
    }

    let keys = await loadGoogleJwks();
    let jwk = keys.find((key) => key.kid === header.kid);
    if (!jwk) {
      keys = await loadGoogleJwks(true);
      jwk = keys.find((key) => key.kid === header.kid);
    }
    if (!jwk) return { identity: null, status: 401 };

    const publicKey = await crypto.subtle.importKey(
      "jwk",
      jwk,
      { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
      false,
      ["verify"],
    );
    const signedContent = new TextEncoder().encode(parts[0] + "." + parts[1]);
    const signatureValid = await crypto.subtle.verify(
      "RSASSA-PKCS1-v1_5",
      publicKey,
      decodeBase64Url(parts[2]),
      signedContent,
    );
    if (!signatureValid) return { identity: null, status: 401 };

    const now = Math.floor(Date.now() / 1000);
    const audienceValid = claims.aud === env.GOOGLE_CLIENT_ID ||
      (Array.isArray(claims.aud) && claims.aud.includes(env.GOOGLE_CLIENT_ID));
    const issuerValid = claims.iss === "https://accounts.google.com" || claims.iss === "accounts.google.com";
    const authorizedPartyValid = !claims.azp || claims.azp === env.GOOGLE_CLIENT_ID;
    if (!issuerValid || !audienceValid || !authorizedPartyValid ||
        !claims.sub || !Number.isFinite(Number(claims.exp)) || Number(claims.exp) <= now ||
        !Number.isFinite(Number(claims.iat)) || Number(claims.iat) > now + 300 ||
        ![true, "true"].includes(claims.email_verified)) {
      return { identity: null, status: 401 };
    }

    const identity = { sub: String(claims.sub), email: String(claims.email || "") };
    if (verifiedGoogleTokens.size >= GOOGLE_TOKEN_CACHE_LIMIT) {
      const oldestKey = verifiedGoogleTokens.keys().next().value;
      if (oldestKey) verifiedGoogleTokens.delete(oldestKey);
    }
    verifiedGoogleTokens.set(idToken, {
      identity,
      expiresAt: Math.min(Number(claims.exp) * 1000, Date.now() + GOOGLE_TOKEN_CACHE_TTL_MS),
    });
    return { identity, status: 200 };
  } catch (error) {
    const unavailable = ["GOOGLE_KEYS_UNAVAILABLE", "GOOGLE_KEYS_INVALID"].includes(error?.message);
    return {
      identity: null,
      status: unavailable ? 503 : 401,
      ...(unavailable ? { error: "GOOGLE_AUTH_PROVIDER_UNAVAILABLE" } : {}),
    };
  }
}

async function handleAccountData(request, env, origin) {
  if (!env.USER_DATA_DB) return json({ error: "USER_DATA_DB_NOT_CONFIGURED" }, 503, origin);
  const verification = await verifyGoogleIdentity(request, env);
  if (!verification.identity) {
    return json(
      { error: verification.error || "UNAUTHORIZED" },
      verification.status,
      origin,
      { extraHeaders: verification.status === 503 ? { "retry-after": "2" } : {} },
    );
  }
  const identity = verification.identity;

  if (request.method === "GET") {
    const row = await env.USER_DATA_DB.prepare(
      "SELECT data, updated_at FROM user_data WHERE google_sub = ?"
    ).bind(identity.sub).first();
    if (!row) return json({ data: {}, updatedAt: null, accountSub: identity.sub }, 200, origin);
    try {
      return json({ data: JSON.parse(row.data), updatedAt: row.updated_at, accountSub: identity.sub }, 200, origin);
    } catch {
      return json({ error: "STORED_DATA_INVALID" }, 500, origin);
    }
  }

  if (request.method === "PUT") {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_ACCOUNT_DATA_BYTES) {
      return json({ error: "DATA_TOO_LARGE", maxBytes: MAX_ACCOUNT_DATA_BYTES }, 413, origin);
    }
    let payload;
    try { payload = JSON.parse(raw); } catch {
      return json({ error: "INVALID_JSON" }, 400, origin);
    }
    if (!payload || typeof payload !== "object" || Array.isArray(payload) ||
        !payload.data || typeof payload.data !== "object" || Array.isArray(payload.data)) {
      return json({ error: "INVALID_DATA" }, 400, origin);
    }
    const serialized = JSON.stringify(payload.data);
    if (new TextEncoder().encode(serialized).byteLength > MAX_ACCOUNT_DATA_BYTES) {
      return json({ error: "DATA_TOO_LARGE", maxBytes: MAX_ACCOUNT_DATA_BYTES }, 413, origin);
    }
    const updatedAt = new Date().toISOString();
    await env.USER_DATA_DB.prepare(
      "INSERT INTO user_data (google_sub, email, data, updated_at) VALUES (?, ?, ?, ?) " +
      "ON CONFLICT(google_sub) DO UPDATE SET email = excluded.email, data = excluded.data, updated_at = excluded.updated_at"
    ).bind(identity.sub, identity.email, serialized, updatedAt).run();
    return json({ saved: true, updatedAt }, 200, origin);
  }
  return json({ error: "METHOD_NOT_ALLOWED" }, 405, origin);
}


const COMMUNITY_MAX_POST_BYTES = 12000;
const COMMUNITY_MAX_COMMENT_BYTES = 3000;
const COMMUNITY_POST_LIMIT = 5;
const COMMUNITY_COMMENT_LIMIT = 20;
const COMMUNITY_REPORT_LIMIT = 10;

async function communityIdentity(request, env, origin) {
  const verification = await verifyGoogleIdentity(request, env);
  if (!verification.identity) {
    return { response: json({ error: verification.error || "UNAUTHORIZED" }, verification.status, origin) };
  }
  return { identity: verification.identity };
}

async function communityPayload(request, maxBytes) {
  const raw = await request.text();
  if (new TextEncoder().encode(raw).byteLength > maxBytes) return { error: "DATA_TOO_LARGE" };
  try {
    const value = JSON.parse(raw);
    return value && typeof value === "object" && !Array.isArray(value) ? { value } : { error: "INVALID_DATA" };
  } catch {
    return { error: "INVALID_JSON" };
  }
}

function communityText(value, maxLength) {
  return String(value ?? "").replace(/\r\n?/g, "\n").trim().slice(0, maxLength);
}

// Every statement is fixed text: table and column names are never built from arguments.
const COMMUNITY_RATE_LIMIT_SQL = Object.freeze({
  post: "SELECT COUNT(*) AS total FROM community_posts WHERE google_sub = ? AND created_at >= ?",
  comment: "SELECT COUNT(*) AS total FROM community_comments WHERE google_sub = ? AND created_at >= ?",
  report: "SELECT COUNT(*) AS total FROM community_reports WHERE reporter_sub = ? AND created_at >= ?",
});

const COMMUNITY_TARGET_SQL = Object.freeze({
  post: Object.freeze({
    find: "SELECT id FROM community_posts WHERE id = ? AND is_deleted = 0",
    hide: "UPDATE community_posts SET is_hidden = 1 WHERE id = ?",
  }),
  comment: Object.freeze({
    find: "SELECT id FROM community_comments WHERE id = ? AND is_deleted = 0",
    hide: "UPDATE community_comments SET is_hidden = 1 WHERE id = ?",
  }),
});

async function communityRateLimit(db, kind, subject, limit, windowMinutes) {
  const since = new Date(Date.now() - windowMinutes * 60_000).toISOString();
  const row = await db.prepare(COMMUNITY_RATE_LIMIT_SQL[kind]).bind(subject, since).first();
  return Number(row?.total || 0) < limit;
}

async function handleCommunity(request, env, origin, url) {
  const db = env.USER_DATA_DB;
  if (!db) return json({ error: "COMMUNITY_DB_NOT_CONFIGURED" }, 503, origin);
  const path = url.pathname;
  const postMatch = path.match(/^\/api\/community\/posts\/(\d+)(?:\/(comments|like))?$/);
  const commentMatch = path.match(/^\/api\/community\/comments\/(\d+)$/);

  if (request.method === "GET" && path === "/api/community/feed") {
    const limit = Math.max(1, Math.min(30, Number(url.searchParams.get("limit")) || 20));
    const cursor = Math.max(0, Number(url.searchParams.get("cursor")) || 0);
    const query = communityText(url.searchParams.get("q"), 80);
    let viewerSub = "";
    if (request.headers.get("Authorization")) {
      const viewer = await verifyGoogleIdentity(request, env);
      viewerSub = viewer.identity?.sub || "";
    }
    const rows = await db.prepare(
      "SELECT p.id, p.google_sub, p.nickname, p.category, p.content, p.created_at, " +
      "(SELECT COUNT(*) FROM community_comments c WHERE c.post_id = p.id AND c.is_hidden = 0 AND c.is_deleted = 0) AS comment_count, " +
      "(SELECT COUNT(*) FROM community_likes l WHERE l.post_id = p.id) AS like_count, " +
      "(SELECT COUNT(*) FROM community_likes l WHERE l.post_id = p.id AND l.google_sub = ?) AS liked_by_me " +
      "FROM community_posts p WHERE p.is_hidden = 0 AND p.is_deleted = 0 " +
      // instr, not LIKE: % and _ stay literal, and D1 caps LIKE patterns at 50 bytes.
      "AND (? = '' OR instr(lower(p.content), lower(?)) > 0 OR instr(lower(p.nickname), lower(?)) > 0) " +
      "AND (? = 0 OR p.id < ?) ORDER BY p.id DESC LIMIT ?"
    ).bind(viewerSub, query, query, query, cursor, cursor, limit + 1).all();
    const results = rows.results || [];
    const hasMore = results.length > limit;
    const posts = results.slice(0, limit).map(({ google_sub, liked_by_me, ...post }) => ({
      ...post,
      isMine: Boolean(viewerSub && google_sub === viewerSub),
      likedByMe: Number(liked_by_me) > 0,
    }));
    return json({ posts, nextCursor: hasMore ? String(posts[posts.length - 1].id) : null }, 200, origin, { cacheSeconds: viewerSub ? 0 : 10 });
  }

  if (request.method === "GET" && postMatch && postMatch[2] === "comments") {
    const postId = Number(postMatch[1]);
    let viewerSub = "";
    if (request.headers.get("Authorization")) {
      const viewer = await verifyGoogleIdentity(request, env);
      viewerSub = viewer.identity?.sub || "";
    }
    const rows = await db.prepare(
      "SELECT id, google_sub, nickname, content, created_at FROM community_comments " +
      "WHERE post_id = ? AND is_hidden = 0 AND is_deleted = 0 ORDER BY id ASC LIMIT 100"
    ).bind(postId).all();
    const comments = (rows.results || []).map(({ google_sub, ...comment }) => ({
      ...comment,
      isMine: Boolean(viewerSub && google_sub === viewerSub),
    }));
    return json({ comments }, 200, origin);
  }

  if (!["POST", "DELETE"].includes(request.method)) return json({ error: "METHOD_NOT_ALLOWED" }, 405, origin);
  const auth = await communityIdentity(request, env, origin);
  if (auth.response) return auth.response;
  const identity = auth.identity;

  if (request.method === "POST" && path === "/api/community/posts") {
    const parsed = await communityPayload(request, COMMUNITY_MAX_POST_BYTES);
    if (parsed.error) return json({ error: parsed.error }, parsed.error === "DATA_TOO_LARGE" ? 413 : 400, origin);
    const nickname = communityText(parsed.value.nickname, 24);
    const content = communityText(parsed.value.content, 1000);
    const category = ["general", "team", "song", "help", "showcase"].includes(parsed.value.category) ? parsed.value.category : "general";
    if (nickname.length < 2 || !content) return json({ error: "NICKNAME_AND_CONTENT_REQUIRED" }, 400, origin);
    if (!await communityRateLimit(db, "post", identity.sub, COMMUNITY_POST_LIMIT, 60)) {
      return json({ error: "POST_RATE_LIMITED" }, 429, origin, { extraHeaders: { "retry-after": "3600" } });
    }
    const row = await db.prepare(
      "INSERT INTO community_posts (google_sub, nickname, category, content, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id"
    ).bind(identity.sub, nickname, category, content, new Date().toISOString()).first();
    return json({ created: true, id: Number(row?.id || 0) }, 201, origin);
  }

  if (request.method === "POST" && postMatch && postMatch[2] === "comments") {
    const postId = Number(postMatch[1]);
    const post = await db.prepare("SELECT id FROM community_posts WHERE id = ? AND is_hidden = 0 AND is_deleted = 0").bind(postId).first();
    if (!post) return json({ error: "POST_NOT_FOUND" }, 404, origin);
    const parsed = await communityPayload(request, COMMUNITY_MAX_COMMENT_BYTES);
    if (parsed.error) return json({ error: parsed.error }, parsed.error === "DATA_TOO_LARGE" ? 413 : 400, origin);
    const nickname = communityText(parsed.value.nickname, 24);
    const content = communityText(parsed.value.content, 500);
    if (nickname.length < 2 || !content) return json({ error: "NICKNAME_AND_CONTENT_REQUIRED" }, 400, origin);
    if (!await communityRateLimit(db, "comment", identity.sub, COMMUNITY_COMMENT_LIMIT, 60)) {
      return json({ error: "COMMENT_RATE_LIMITED" }, 429, origin, { extraHeaders: { "retry-after": "3600" } });
    }
    const row = await db.prepare(
      "INSERT INTO community_comments (post_id, google_sub, nickname, content, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id"
    ).bind(postId, identity.sub, nickname, content, new Date().toISOString()).first();
    return json({ created: true, id: Number(row?.id || 0) }, 201, origin);
  }

  if (request.method === "POST" && postMatch && postMatch[2] === "like") {
    const postId = Number(postMatch[1]);
    const post = await db.prepare("SELECT id FROM community_posts WHERE id = ? AND is_hidden = 0 AND is_deleted = 0").bind(postId).first();
    if (!post) return json({ error: "POST_NOT_FOUND" }, 404, origin);
    await db.prepare("INSERT OR IGNORE INTO community_likes (post_id, google_sub, created_at) VALUES (?, ?, ?)").bind(postId, identity.sub, new Date().toISOString()).run();
    return json({ liked: true }, 200, origin);
  }

  if (request.method === "DELETE" && postMatch && postMatch[2] === "like") {
    await db.prepare("DELETE FROM community_likes WHERE post_id = ? AND google_sub = ?").bind(Number(postMatch[1]), identity.sub).run();
    return json({ liked: false }, 200, origin);
  }

  if (request.method === "DELETE" && postMatch && !postMatch[2]) {
    const result = await db.prepare("UPDATE community_posts SET is_deleted = 1 WHERE id = ? AND google_sub = ?").bind(Number(postMatch[1]), identity.sub).run();
    if (!result.meta?.changes) return json({ error: "POST_NOT_FOUND_OR_NOT_OWNER" }, 404, origin);
    return json({ deleted: true }, 200, origin);
  }

  if (request.method === "DELETE" && commentMatch) {
    const result = await db.prepare("UPDATE community_comments SET is_deleted = 1 WHERE id = ? AND google_sub = ?").bind(Number(commentMatch[1]), identity.sub).run();
    if (!result.meta?.changes) return json({ error: "COMMENT_NOT_FOUND_OR_NOT_OWNER" }, 404, origin);
    return json({ deleted: true }, 200, origin);
  }

  if (request.method === "POST" && path === "/api/community/reports") {
    const parsed = await communityPayload(request, 2000);
    if (parsed.error) return json({ error: parsed.error }, 400, origin);
    const targetType = parsed.value.targetType === "comment" ? "comment" : "post";
    const targetId = Math.max(0, Math.floor(Number(parsed.value.targetId) || 0));
    const reason = communityText(parsed.value.reason, 200);
    if (!targetId || !reason) return json({ error: "REPORT_DETAILS_REQUIRED" }, 400, origin);
    const target = await db.prepare(COMMUNITY_TARGET_SQL[targetType].find).bind(targetId).first();
    if (!target) return json({ error: "REPORT_TARGET_NOT_FOUND" }, 404, origin);
    if (!await communityRateLimit(db, "report", identity.sub, COMMUNITY_REPORT_LIMIT, 60)) {
      return json({ error: "REPORT_RATE_LIMITED" }, 429, origin, { extraHeaders: { "retry-after": "3600" } });
    }
    await db.prepare(
      "INSERT OR IGNORE INTO community_reports (reporter_sub, target_type, target_id, reason, created_at) VALUES (?, ?, ?, ?, ?)"
    ).bind(identity.sub, targetType, targetId, reason, new Date().toISOString()).run();
    const reports = await db.prepare(
      "SELECT COUNT(DISTINCT reporter_sub) AS total FROM community_reports WHERE target_type = ? AND target_id = ?"
    ).bind(targetType, targetId).first();
    if (Number(reports?.total || 0) >= 5) {
      await db.prepare(COMMUNITY_TARGET_SQL[targetType].hide).bind(targetId).run();
    }
    return json({ reported: true, hidden: Number(reports?.total || 0) >= 5 }, 201, origin);
  }

  return json({ error: "NOT_FOUND" }, 404, origin);
}

async function handleChartScore(request, env, origin, chart) {
  const cache = env.PROFILE_CACHE || globalThis.caches?.default;
  // Version the key so pre-fix results from the old region/bucket fallback cannot mask this resolver.
  const cacheUrl = new URL(request.url);
  cacheUrl.searchParams.set("__chart_cache", "v3");
  const cacheKey = new Request(cacheUrl, { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return new Response(hit.body, {
        status: 200,
        headers: {
          "content-type": "text/plain; charset=utf-8",
          "access-control-allow-origin": origin,
          "access-control-expose-headers": "x-chart-source-region, x-chart-source-bucket, x-chart-source-host",
          "vary": "Origin",
          "cache-control": "public, max-age=86400, s-maxage=86400",
          "x-content-type-options": "nosniff",
          "x-chart-cache": "HIT",
          "x-chart-source-region": hit.headers.get("x-chart-source-region") || chart.region,
          "x-chart-source-bucket": hit.headers.get("x-chart-source-bucket") || "",
          "x-chart-source-host": hit.headers.get("x-chart-source-host") || "",
        },
      });
    } catch { /* Continue to upstream if cache is unavailable. */ }
  }

  const primaryMusicId = String(Number(chart.musicId)).padStart(4, "0");
  const url = new URL(request.url);
  const rawJpMusicId = url.searchParams.get("jpMusicId") || "";
  const jpMusicId = chart.region !== "jp" && /^\d{1,6}$/.test(rawJpMusicId) && Number(rawJpMusicId) > 0
    ? String(Number(rawJpMusicId)).padStart(4, "0")
    : null;
  const fetchImpl = env.FETCH || fetch;
  const requestHeaders = {
    accept: "text/plain,*/*;q=0.8",
    "user-agent": "Mozilla/5.0 (compatible; pjsekai-terminal/1.0; +https://pixelproto-x.github.io/pjsekai-terminal/)",
  };
  const assetHosts = [
    "https://storage.sekai.best",
    "https://storage.pjsk.moe",
    "https://storage.exmeaning.com",
  ];

  // TW master data is published as "tc". Chart files use the chart-data
  // server bucket ("tc"), while "tw" remains a secondary mirror/asset bucket.
  const primaryAssetRegions = chart.region === "tw" ? ["tc", "tw"] : [chart.region];
  const sources = primaryAssetRegions.map(assetRegion => ({
    region: chart.region,
    assetRegion,
    musicId: primaryMusicId,
  }));
  if (jpMusicId) sources.push({ region: "jp", assetRegion: "jp", musicId: jpMusicId });

  const failures = [];
  let selected = null;
  const fetchTimeoutMs = Math.max(1, Math.min(8000, Number(env.CHART_FETCH_TIMEOUT_MS) || 8000));
  async function fetchMirrorGroup(candidates) {
    const controllers = candidates.map(() => new AbortController());
    const promises = candidates.map(async (candidate, index) => {
      const controller = controllers[index];
      let timedOut = false;
      const timeout = setTimeout(() => { timedOut = true; controller.abort(); }, fetchTimeoutMs);
      try {
        const upstream = await fetchImpl(candidate.url, {
          method: "GET",
          headers: requestHeaders,
          signal: controller.signal,
          cf: { cacheTtl: CHART_CACHE_TTL_SECONDS, cacheEverything: true },
        });
        if (!upstream.ok) {
          failures.push(candidate.assetRegion + "@" + candidate.host + ": HTTP " + upstream.status);
          throw new Error("HTTP " + upstream.status);
        }
        const body = await upstream.text();
        if (!body || body.length > 8_000_000 ||
            !/^#BPM[0-9A-Z]{2}:/im.test(body) ||
            !/^#\d{3}[1-9a-z][0-9a-z]{1,2}:/im.test(body)) {
          failures.push(candidate.host + ": invalid SUS payload");
          throw new Error("Invalid SUS payload");
        }
        return { candidate, body };
      } catch (error) {
        if (timedOut || !controller.signal.aborted) {
          const detail = timedOut || error?.name === "AbortError" ? "timeout" : (error?.message || "network error");
          const failurePrefix = candidate.assetRegion + "@" + candidate.host + ": " + detail;
          if (!failures.some(item => item.startsWith(failurePrefix))) failures.push(failurePrefix);
        }
        throw error;
      } finally {
        clearTimeout(timeout);
      }
    });
    try {
      const winner = await Promise.any(promises);
      controllers.forEach(controller => controller.abort());
      return winner;
    } catch {
      return null;
    }
  }

  for (const suffix of ["_01_rip", "_01"]) {
    for (const source of sources) {
      const candidates = assetHosts.map(host => ({
        region: source.region,
        assetRegion: source.assetRegion,
        host,
        url: `${host}/sekai-${source.assetRegion}-assets/music/music_score/${source.musicId}${suffix}/${chart.difficulty}.txt`,
      }));
      selected = await fetchMirrorGroup(candidates);
      if (selected) break;
    }
    if (selected) break;
  }

  if (!selected) {
    const allMissing = failures.length > 0 && failures.every(item => item.endsWith("HTTP 404"));
    return json({
      error: allMissing ? "CHART_NOT_FOUND" : "CHART_SOURCE_UNAVAILABLE",
      region: chart.region,
      musicId: primaryMusicId,
      difficulty: chart.difficulty,
      attempts: failures,
    }, allMissing ? 404 : 502, origin);
  }

  const susText = selected.body;
  const sourceRegion = selected.candidate.region;
  const sourceHost = selected.candidate.host;
  const response = new Response(susText, {
    status: 200,
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-expose-headers": "x-chart-source-region, x-chart-source-bucket, x-chart-source-host",
      "vary": "Origin",
      "cache-control": "public, max-age=86400, s-maxage=86400",
      "x-content-type-options": "nosniff",
      "x-chart-source-region": sourceRegion,
      "x-chart-source-bucket": selected.candidate.assetRegion,
      "x-chart-source-host": new URL(sourceHost).hostname,
    },
  });
  if (cache) {
    try { await cache.put(cacheKey, response.clone()); } catch { /* Best-effort edge cache. */ }
  }
  return response;
}

async function handleChartSvg(request, env, origin, chart) {
  const cache = env.PROFILE_CACHE || globalThis.caches?.default;
  const cacheKey = new Request(request.url, { method: "GET" });
  if (cache) {
    try {
      const hit = await cache.match(cacheKey);
      if (hit) return new Response(hit.body, {
        status: 200,
        headers: {
          "content-type": "image/svg+xml; charset=utf-8",
          "access-control-allow-origin": origin,
          "access-control-expose-headers": "x-chart-source-host, x-chart-source-type",
          "vary": "Origin",
          "cache-control": "public, max-age=86400, s-maxage=86400",
          "x-content-type-options": "nosniff",
          "x-chart-source-host": "pjsk.moe",
          "x-chart-source-type": "svg",
          "x-chart-cache": "HIT",
        },
      });
    } catch { /* Continue to upstream if cache is unavailable. */ }
  }

  const musicId = String(Number(chart.musicId));
  const upstreamUrl = `https://pjsk.moe/chart-svg/${musicId}/${chart.difficulty}.svg`;
  const fetchImpl = env.FETCH || fetch;
  let upstream;
  try {
    upstream = await fetchImpl(upstreamUrl, {
      method: "GET",
      headers: {
        accept: "image/svg+xml,*/*;q=0.8",
        referer: "https://pjsk.moe/",
        "user-agent": "Mozilla/5.0 (compatible; pjsekai-terminal/1.0; +https://pixelproto-x.github.io/pjsekai-terminal/)",
      },
      signal: AbortSignal.timeout(20000),
    });
  } catch (error) {
    return json({ error: "CHART_SVG_SOURCE_UNAVAILABLE", detail: error?.message || "network error" }, 502, origin);
  }
  if (!upstream.ok) {
    return json({ error: upstream.status === 404 ? "CHART_SVG_NOT_FOUND" : "CHART_SVG_SOURCE_UNAVAILABLE" }, upstream.status === 404 ? 404 : 502, origin);
  }

  let svg = await upstream.text();
  if (!svg || svg.length > 12_000_000 || !/<svg\b/i.test(svg)) {
    return json({ error: "CHART_SVG_INVALID" }, 502, origin);
  }

  // Moesekai's SVG may use its local public path or the retired charts-new
  // sprite host. Rewrite every note-sprite reference to the verified public
  // PNG mirror so the SVG also works when served from this Worker.
  svg = svg
    .replaceAll("https://charts-new.unipjsk.com/moe/notes_new/", `${CHART_NOTE_ASSET_BASE}/`)
    .replaceAll("https://pjsk.moe/notes_new/", `${CHART_NOTE_ASSET_BASE}/`)
    .replaceAll('href="../../notes_new/', `href="${CHART_NOTE_ASSET_BASE}/`)
    .replaceAll('href="../notes_new/', `href="${CHART_NOTE_ASSET_BASE}/`)
    .replaceAll('href="/notes_new/', `href="${CHART_NOTE_ASSET_BASE}/`)
    .replaceAll('href="notes_new/', `href="${CHART_NOTE_ASSET_BASE}/`)
    .replace(/\bwidth="-\d+(?:\.\d+)?"/g, 'width="0"')
    .replace(/\bheight="-\d+(?:\.\d+)?"/g, 'height="0"')
    .replace(/(<symbol\b[^>]*\bid=["']notes-\d+-middle["'][^>]*>\s*<image\b)(?![^>]*preserveAspectRatio)/g, '$1 preserveAspectRatio="none"');

  const response = new Response(svg, {
    status: 200,
    headers: {
      "content-type": "image/svg+xml; charset=utf-8",
      "access-control-allow-origin": origin,
      "access-control-expose-headers": "x-chart-source-host, x-chart-source-type",
      "vary": "Origin",
      "cache-control": "public, max-age=86400, s-maxage=86400",
      "x-content-type-options": "nosniff",
      "x-chart-source-host": "pjsk.moe",
      "x-chart-source-type": "svg",
    },
  });
  if (cache) {
    try { await cache.put(cacheKey, response.clone()); } catch { /* Best-effort edge cache. */ }
  }
  return response;
}

function originFor(request) {
  return request.headers.get("Origin") === ALLOWED_ORIGIN ? ALLOWED_ORIGIN : "";
}

export default {
  async fetch(request, env = {}, ctx = {}) {
    const url = new URL(request.url);
    const chartPath = request.method === "GET" ? parseChartPath(url.pathname) : null;
    const chartSvgMatch = request.method === "GET"
      ? url.pathname.match(/^\/api\/chart-svg\/(\d{1,6})\/(easy|normal|hard|expert|master|append)$/)
      : null;
    const chartSvgPath = chartSvgMatch ? { musicId: chartSvgMatch[1], difficulty: chartSvgMatch[2] } : null;
    const requestOrigin = request.headers.get("Origin");
    const origin = requestOrigin ? originFor(request) : (chartPath || chartSvgPath ? ALLOWED_ORIGIN : "");
    if (!origin) {
      return json({ error: "ORIGIN_NOT_ALLOWED" }, 403, "null");
    }

    if (request.method === "OPTIONS") {
      return new Response(null, {
        status: 204,
        headers: {
          "access-control-allow-origin": origin,
          "access-control-allow-methods": "GET, POST, PUT, DELETE, OPTIONS",
          "access-control-allow-headers": "Content-Type, Authorization",
          "access-control-max-age": "86400",
          "vary": "Origin",
        },
      });
    }
    if (url.pathname.startsWith("/api/community/")) {
      try { return await handleCommunity(request, env, origin, url); }
      catch { return json({ error: "COMMUNITY_OPERATION_FAILED" }, 500, origin); }
    }
    if (url.pathname === "/api/account/data") {
      if (!["GET", "PUT"].includes(request.method)) {
        return json({ error: "METHOD_NOT_ALLOWED" }, 405, origin);
      }
      try {
        return await handleAccountData(request, env, origin);
      } catch {
        return json({ error: "ACCOUNT_DATA_OPERATION_FAILED" }, 500, origin);
      }
    }
    if (chartPath) {
      try {
        return await handleChartScore(request, env, origin, chartPath);
      } catch {
        return json({ error: "CHART_OPERATION_FAILED" }, 502, origin);
      }
    }
    if (chartSvgPath) {
      try {
        return await handleChartSvg(request, env, origin, chartSvgPath);
      } catch {
        return json({ error: "CHART_SVG_OPERATION_FAILED" }, 502, origin);
      }
    }
    if (request.method !== "GET") {
      return json({ error: "METHOD_NOT_ALLOWED" }, 405, origin);
    }

    if (url.pathname === "/health") {
      return json({
        status: "ok",
        runtime: "Cloudflare Workers Free",
        regions: [...REGIONS],
        sources: {
          default: "Haruki Public",
          twFallback: "HiSekai",
          optionalFallbacks: ["Haruki", "Exmeaning"],
        },
      }, 200, origin);
    }

    const profile = parseProfilePath(url.pathname);
    if (!profile) return json({ error: "NOT_FOUND" }, 404, origin);

    const cache = env.PROFILE_CACHE || globalThis.caches?.default;
    const cacheKey = new Request(url.toString(), { method: "GET" });
    if (cache) {
      try {
        const hit = await cache.match(cacheKey);
        if (hit) {
          const body = await hit.json();
          return json({ ...body, cached: true }, 200, origin, {
            cacheSeconds: CACHE_TTL_SECONDS,
          });
        }
      } catch {
        // A cache failure must never prevent a live lookup.
      }
    }

    if (profile.region === "auto") {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
      const fetchImpl = env.FETCH || fetch;
      try {
        const checks = await Promise.all(REGIONS.map(async (region) => {
          const statuses = [];
          for (const source of candidates(region, profile.uid, env)) {
            const result = await fetchSource(source, controller.signal, fetchImpl);
            if (result.ok) return { region, source: source.name, data: result.data };
            statuses.push(result.status);
          }
          return { region, statuses };
        }));

        const matches = checks.filter((item) => item.data);
        const failures = checks.filter((item) => !item.data).flatMap((item) => item.statuses || []);
        if (matches.length > 1) {
          return json({ error: "AMBIGUOUS_REGION", regions: matches.map((item) => item.region) }, 409, origin);
        }
        if (matches.length === 1 && failures.every((status) => status === 404)) {
          const match = matches[0];
          const payload = {
            data: match.data,
            uid: profile.uid,
            region: match.region,
            source: match.source,
            fetchedAt: new Date().toISOString(),
            cached: false,
          };
          const response = json(payload, 200, origin, { cacheSeconds: CACHE_TTL_SECONDS });
          if (cache) {
            const store = cache.put(cacheKey, response.clone());
            if (ctx.waitUntil) ctx.waitUntil(store.catch(() => {}));
          }
          return response;
        }
        if (matches.length === 1 || failures.some((status) => status !== 404)) {
          const status = failures.includes(429) ? 429 : failures.includes(403) ? 403 : 503;
          return json({
            error: "REGION_DETECTION_INCOMPLETE",
            message: "At least one region could not be checked",
          }, status, origin);
        }
        return json({ error: "PLAYER_NOT_FOUND" }, 404, origin);
      } catch {
        controller.abort();
        return json({ error: "REGION_DETECTION_UNAVAILABLE" }, 503, origin);
      } finally {
        clearTimeout(timeout);
      }
    }

    const sources = candidates(profile.region, profile.uid, env);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
    const statuses = [];
    const fetchImpl = env.FETCH || fetch;

    try {
      let success = null;
      // Try the Taiwan profile source first because it publishes team power.
      // If it is unavailable, fall back to the multi-region Haruki source.
      for (const source of sources) {
        const result = await fetchSource(source, controller.signal, fetchImpl);
        if (result.ok) {
          success = { source: source.name, result };
          break;
        }
        statuses.push(result.status);
      }
      if (!success) {
        const failure = upstreamError(statuses, profile.region);
        return json(failure.body, failure.status, origin);
      }
      controller.abort();
      const payload = {
        data: success.result.data,
        uid: profile.uid,
        region: profile.region,
        source: success.source,
        fetchedAt: new Date().toISOString(),
        cached: false,
      };
      const response = json(payload, 200, origin, {
        cacheSeconds: CACHE_TTL_SECONDS,
      });
      if (cache) {
        const store = cache.put(cacheKey, response.clone());
        if (ctx.waitUntil) ctx.waitUntil(store.catch(() => {}));
      }
      return response;
    } catch {
      controller.abort();
      const failure = upstreamError(statuses, profile.region);
      return json(failure.body, failure.status, origin);
    } finally {
      clearTimeout(timeout);
    }
  },
};

export { candidates, upstreamError };
