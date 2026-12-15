import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { ALLOWED_ORIGIN } from "../src/routes.mjs";
import { CLIENT_ID, GOOGLE_TOKEN, mockGoogle } from "./google-auth-fixture.mjs";

function makeDatabase({ postCount = 0, commentCount = 0, reportCount = 0, distinctReportCount = 0, missingTarget = false, changes = 1, postRows = [], commentRows = [] } = {}) {
  const state = { inserts: [], queries: [] };
  return {
    state,
    prepare(sql) {
      state.queries.push(sql);
      return {
        bind(...values) {
          return {
            async first() {
              if (sql.includes("COUNT(*) AS total")) return { total: sql.includes("community_reports") ? reportCount : sql.includes("community_comments") ? commentCount : postCount };
              if (sql.includes("COUNT(DISTINCT reporter_sub)")) return { total: distinctReportCount };
              if (sql.includes("SELECT id FROM community_posts") || sql.includes("SELECT id FROM community_comments")) return missingTarget ? null : { id: 7 };
              if (sql.includes("RETURNING id")) {
                state.inserts.push({ sql, values });
                return { id: 91 };
              }
              return null;
            },
            async all() {
              if (sql.includes("FROM community_posts")) return { results: postRows };
              if (sql.includes("FROM community_comments")) return { results: commentRows };
              return { results: [] };
            },
            async run() {
              state.inserts.push({ sql, values });
              return { meta: { changes } };
            },
          };
        },
      };
    },
  };
}

function authRequest(path, method = "GET", body, token = GOOGLE_TOKEN) {
  return new Request("https://worker.example" + path, {
    method,
    headers: {
      Origin: ALLOWED_ORIGIN,
      Authorization: "Bearer " + token,
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

test("community feed is publicly readable and returns an empty state payload", async () => {
  const db = makeDatabase();
  const response = await worker.fetch(new Request("https://worker.example/api/community/feed", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), { USER_DATA_DB: db });
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { posts: [], nextCursor: null });
});

test("community feed limits page size and accepts search and cursor parameters", async () => {
  const db = makeDatabase();
  const response = await worker.fetch(new Request("https://worker.example/api/community/feed?limit=500&q=music&cursor=42", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), { USER_DATA_DB: db });
  assert.equal(response.status, 200);
  const query = db.state.queries[0];
  assert.match(query, /LIMIT \\?/);
});

test("community posts require a verified Google account", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/community/posts", {
    method: "POST",
    headers: { Origin: ALLOWED_ORIGIN, "Content-Type": "application/json" },
    body: JSON.stringify({ nickname: "Player", content: "Hello" }),
  }), { USER_DATA_DB: makeDatabase(), GOOGLE_CLIENT_ID: CLIENT_ID });
  assert.equal(response.status, 401);
});

test("community post creation stores only the chosen nickname and verified account subject", async () => {
  const restore = mockGoogle();
  const db = makeDatabase();
  try {
    const response = await worker.fetch(authRequest("/api/community/posts", "POST", {
      nickname: "世界玩家",
      category: "song",
      content: "分享歌曲成果\r\n第二行",
    }), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { created: true, id: 91 });
    const insert = db.state.inserts[0];
    assert.match(insert.sql, /INSERT INTO community_posts/);
    assert.equal(insert.values[0], "community-user-123");
    assert.equal(insert.values[1], "世界玩家");
    assert.equal(insert.values[2], "song");
    assert.equal(insert.values[3], "分享歌曲成果\n第二行");
    assert.equal(insert.values.length, 5);
  } finally {
    restore();
  }
});

test("community post rate limits are enforced before insertion", async () => {
  const restore = mockGoogle();
  const db = makeDatabase({ postCount: 5 });
  try {
    const response = await worker.fetch(authRequest("/api/community/posts", "POST", {
      nickname: "Player",
      content: "Too many posts",
    }), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(response.status, 429);
    assert.equal((await response.json()).error, "POST_RATE_LIMITED");
    assert.equal(db.state.inserts.length, 0);
  } finally {
    restore();
  }
});

test("community reports require an existing target and are stored against the verified account", async () => {
  const restore = mockGoogle();
  const db = makeDatabase();
  try {
    const response = await worker.fetch(authRequest("/api/community/reports", "POST", {
      targetType: "post",
      targetId: 7,
      reason: "測試檢舉",
    }), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { reported: true, hidden: false });
    const insert = db.state.inserts.find(item => item.sql.includes("community_reports"));
    assert.equal(insert.values[0], "community-user-123");
    assert.equal(insert.values[1], "post");
    assert.equal(insert.values[2], 7);
  } finally {
    restore();
  }
});

test("community reports are rate limited and unknown targets are rejected", async () => {
  const restore = mockGoogle();
  try {
    const limitedDb = makeDatabase({ reportCount: 10 });
    const limited = await worker.fetch(authRequest("/api/community/reports", "POST", {
      targetType: "post",
      targetId: 7,
      reason: "測試檢舉",
    }), { USER_DATA_DB: limitedDb, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(limited.status, 429);
    const missingDb = makeDatabase({ missingTarget: true });
    const missing = await worker.fetch(authRequest("/api/community/reports", "POST", {
      targetType: "comment",
      targetId: 999,
      reason: "測試檢舉",
    }), { USER_DATA_DB: missingDb, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(missing.status, 404);
    assert.equal((await missing.json()).error, "REPORT_TARGET_NOT_FOUND");
  } finally {
    restore();
  }
});

test("community API supports preflight requests for read and write actions", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/community/posts", {
    method: "OPTIONS",
    headers: { Origin: ALLOWED_ORIGIN },
  }), {});
  assert.equal(response.status, 204);
  assert.match(response.headers.get("access-control-allow-methods"), /POST/);
  assert.match(response.headers.get("access-control-allow-methods"), /DELETE/);
});


test("community feed exposes public post fields and marks the authenticated author's own post", async () => {
  const restore = mockGoogle();
  const db = makeDatabase({ postRows: [{
    id: 7,
    google_sub: "community-user-123",
    nickname: "玩家",
    category: "song",
    content: "分享",
    created_at: "2026-12-05T00:00:00.000Z",
    comment_count: 1,
    like_count: 2,
    liked_by_me: 1,
  }] });
  try {
    const response = await worker.fetch(authRequest("/api/community/feed"), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.posts[0].isMine, true);
    assert.equal(payload.posts[0].likedByMe, true);
    assert.equal("google_sub" in payload.posts[0], false);
  } finally {
    restore();
  }
});

test("community comments are readable without exposing account subjects", async () => {
  const restore = mockGoogle();
  const db = makeDatabase({ commentRows: [{
    id: 9,
    google_sub: "community-user-123",
    nickname: "玩家",
    content: "留言",
    created_at: "2026-12-05T00:00:00.000Z",
  }] });
  try {
    const response = await worker.fetch(authRequest("/api/community/posts/7/comments"), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(response.status, 200);
    const payload = await response.json();
    assert.equal(payload.comments[0].isMine, true);
    assert.equal("google_sub" in payload.comments[0], false);
  } finally {
    restore();
  }
});

test("community comment creation stores verified ownership and enforces its rate limit", async () => {
  const restore = mockGoogle();
  try {
    const db = makeDatabase();
    const response = await worker.fetch(authRequest("/api/community/posts/7/comments", "POST", {
      nickname: "玩家",
      content: "這是一則測試留言",
    }), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { created: true, id: 91 });
    const insert = db.state.inserts.find(item => item.sql.includes("INSERT INTO community_comments"));
    assert.equal(insert.values[1], "community-user-123");
    assert.equal(insert.values[2], "玩家");
    assert.equal(insert.values[3], "這是一則測試留言");
    const limitedDb = makeDatabase({ commentCount: 20 });
    const limited = await worker.fetch(authRequest("/api/community/posts/7/comments", "POST", {
      nickname: "玩家",
      content: "超過頻率限制",
    }), { USER_DATA_DB: limitedDb, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(limited.status, 429);
    assert.equal((await limited.json()).error, "COMMENT_RATE_LIMITED");
    assert.equal(limitedDb.state.inserts.length, 0);
  } finally {
    restore();
  }
});

test("community likes can be added and removed and owners can delete their own posts and comments", async () => {
  const restore = mockGoogle();
  const db = makeDatabase();
  try {
    const like = await worker.fetch(authRequest("/api/community/posts/7/like", "POST"), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(like.status, 200);
    assert.deepEqual(await like.json(), { liked: true });
    const unlike = await worker.fetch(authRequest("/api/community/posts/7/like", "DELETE"), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(unlike.status, 200);
    assert.deepEqual(await unlike.json(), { liked: false });
    const deletePost = await worker.fetch(authRequest("/api/community/posts/7", "DELETE"), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(deletePost.status, 200);
    assert.deepEqual(await deletePost.json(), { deleted: true });
    const deleteComment = await worker.fetch(authRequest("/api/community/comments/9", "DELETE"), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(deleteComment.status, 200);
    assert.deepEqual(await deleteComment.json(), { deleted: true });
    assert.ok(db.state.inserts.some(item => item.sql.includes("INSERT OR IGNORE INTO community_likes")));
    assert.ok(db.state.inserts.some(item => item.sql.includes("DELETE FROM community_likes")));
    assert.ok(db.state.inserts.some(item => item.sql.includes("UPDATE community_posts SET is_deleted")));
    assert.ok(db.state.inserts.some(item => item.sql.includes("UPDATE community_comments SET is_deleted")));
  } finally {
    restore();
  }
});

test("community reports hide a target after five distinct verified accounts report it", async () => {
  const restore = mockGoogle();
  const db = makeDatabase({ distinctReportCount: 5 });
  try {
    const response = await worker.fetch(authRequest("/api/community/reports", "POST", {
      targetType: "post",
      targetId: 7,
      reason: "達到檢舉門檻",
    }), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(response.status, 201);
    assert.deepEqual(await response.json(), { reported: true, hidden: true });
    assert.ok(db.state.inserts.some(item => item.sql.includes("UPDATE community_posts SET is_hidden = 1")));
  } finally {
    restore();
  }
});

test("community content deletion rejects non-owner updates", async () => {
  const restore = mockGoogle();
  try {
    const db = makeDatabase({ changes: 0 });
    const response = await worker.fetch(authRequest("/api/community/posts/7", "DELETE"), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(response.status, 404);
    assert.equal((await response.json()).error, "POST_NOT_FOUND_OR_NOT_OWNER");
  } finally {
    restore();
  }
});

test("community search treats the query as literal text without a LIKE pattern", async () => {
  const bound = [];
  const db = {
    prepare(sql) {
      return { bind(...values) { bound.push({ sql, values }); return { all: async () => ({ results: [] }) }; } };
    },
  };
  const query = "100%_" + "歌".repeat(30);
  const response = await worker.fetch(new Request("https://worker.example/api/community/feed?q=" + encodeURIComponent(query), {
    headers: { Origin: ALLOWED_ORIGIN },
  }), { USER_DATA_DB: db });
  assert.equal(response.status, 200);
  assert.doesNotMatch(bound[0].sql, / LIKE /);
  assert.deepEqual(bound[0].values.slice(1, 4), [query, query, query]);
});
