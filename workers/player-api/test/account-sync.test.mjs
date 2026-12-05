import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { ALLOWED_ORIGIN } from "../src/routes.mjs";
import { CLIENT_ID, GOOGLE_TOKEN, createGoogleToken, mockGoogle } from "./google-auth-fixture.mjs";

function makeDatabase() {
  const rows = new Map();
  const state = { rows, queries: [] };
  return {
    state,
    prepare(sql) {
      state.queries.push(sql);
      return {
        bind(...values) {
          return {
            async first() {
              if (sql.includes("SELECT data, updated_at FROM user_data")) {
                return rows.get(values[0]) || null;
              }
              return null;
            },
            async run() {
              if (sql.includes("INSERT INTO user_data")) {
                rows.set(values[0], { email: values[1], data: values[2], updated_at: values[3] });
              }
              return { meta: { changes: 1 } };
            }
          };
        }
      };
    }
  };
}

function request(path, method = "GET", body, token = GOOGLE_TOKEN) {
  return new Request("https://worker.example" + path, {
    method,
    headers: {
      Origin: ALLOWED_ORIGIN,
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" })
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) })
  });
}

test("account data rejects requests without a verified Google ID token", async () => {
  const db = makeDatabase();
  const response = await worker.fetch(request("/api/account/data", "GET", undefined, ""), {
    USER_DATA_DB: db,
    GOOGLE_CLIENT_ID: CLIENT_ID
  });
  assert.equal(response.status, 401);
  assert.equal(db.state.queries.length, 0);
});

test("account data returns an empty payload for a new Google account", async () => {
  const restore = mockGoogle();
  try {
    const response = await worker.fetch(request("/api/account/data"), {
      USER_DATA_DB: makeDatabase(),
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      data: {},
      updatedAt: null,
      accountSub: "community-user-123"
    });
  } finally {
    restore();
  }
});

test("account data saves and restores the complete account snapshot", async () => {
  const restore = mockGoogle();
  const db = makeDatabase();
  const data = {
    sekaiTheme: "nightcord",
    pjskGameToolsV2: JSON.stringify({ region: "tw", regions: { tw: { favorites: ["101"] } } }),
    pjskInterfaceLanguage: "en",
    pjskCommunityNickname: "Player"
  };
  try {
    const saved = await worker.fetch(request("/api/account/data", "PUT", { data }), {
      USER_DATA_DB: db,
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.equal(saved.status, 200);
    assert.equal((await saved.json()).saved, true);

    const loaded = await worker.fetch(request("/api/account/data"), {
      USER_DATA_DB: db,
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.equal(loaded.status, 200);
    const payload = await loaded.json();
    assert.deepEqual(payload.data, data);
    assert.equal(payload.accountSub, "community-user-123");
    assert.ok(payload.updatedAt);
  } finally {
    restore();
  }
});

test("account data remains isolated by immutable Google subject", async () => {
  const restore = mockGoogle();
  const db = makeDatabase();
  const otherToken = await createGoogleToken("different-google-user");
  try {
    const firstSave = await worker.fetch(request("/api/account/data", "PUT", {
      data: { sekaiTheme: "leo-need" }
    }), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(firstSave.status, 200);

    const secondAccount = await worker.fetch(request("/api/account/data", "GET", undefined, otherToken), {
      USER_DATA_DB: db,
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.equal(secondAccount.status, 200);
    assert.deepEqual((await secondAccount.json()).data, {});

    const secondSave = await worker.fetch(request("/api/account/data", "PUT", {
      data: { sekaiTheme: "nightcord" }
    }, otherToken), { USER_DATA_DB: db, GOOGLE_CLIENT_ID: CLIENT_ID });
    assert.equal(secondSave.status, 200);

    const firstAccount = await worker.fetch(request("/api/account/data"), {
      USER_DATA_DB: db,
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.deepEqual((await firstAccount.json()).data, { sekaiTheme: "leo-need" });
  } finally {
    restore();
  }
});

test("account data rejects a Google ID token issued to another client", async () => {
  const restore = mockGoogle();
  try {
    const otherClientToken = await createGoogleToken("wrong-client-user", "other-client.apps.googleusercontent.com");
    const response = await worker.fetch(request("/api/account/data", "GET", undefined, otherClientToken), {
      USER_DATA_DB: makeDatabase(),
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.equal(response.status, 401);
  } finally {
    restore();
  }
});

test("account data rejects malformed and oversized payloads", async () => {
  const restore = mockGoogle();
  try {
    const invalid = await worker.fetch(request("/api/account/data", "PUT", { data: [] }), {
      USER_DATA_DB: makeDatabase(),
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.equal(invalid.status, 400);

    const oversized = await worker.fetch(request("/api/account/data", "PUT", {
      data: { value: "x".repeat(130 * 1024) }
    }), {
      USER_DATA_DB: makeDatabase(),
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.equal(oversized.status, 413);
  } finally {
    restore();
  }
});

test("account data returns a server error for invalid stored JSON", async () => {
  const restore = mockGoogle();
  const db = makeDatabase();
  db.state.rows.set("community-user-123", { data: "{", updated_at: "2026-12-05T00:00:00.000Z" });
  try {
    const response = await worker.fetch(request("/api/account/data"), {
      USER_DATA_DB: db,
      GOOGLE_CLIENT_ID: CLIENT_ID
    });
    assert.equal(response.status, 500);
    assert.equal((await response.json()).error, "STORED_DATA_INVALID");
  } finally {
    restore();
  }
});
