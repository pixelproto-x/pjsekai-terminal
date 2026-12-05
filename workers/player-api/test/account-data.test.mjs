import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { ALLOWED_ORIGIN } from "../src/routes.mjs";
import { CLIENT_ID, GOOGLE_JWKS, createGoogleToken, mockGoogle } from "./google-auth-fixture.mjs";

function makeDatabase(initialRow = null) {
  const state = { row: initialRow, writes: [], statements: [] };
  return {
    state,
    prepare(sql) {
      state.statements.push(sql);
      return {
        bind(...values) {
          return {
            async first() {
              return state.row;
            },
            async run() {
              state.writes.push(values);
              state.row = {
                google_sub: values[0],
                email: values[1],
                data: values[2],
                updated_at: values[3],
              };
              return { success: true };
            },
          };
        },
      };
    },
  };
}

function makeEnv(database) {
  return {
    GOOGLE_CLIENT_ID: CLIENT_ID,
    USER_DATA_DB: database,
  };
}

function request(method = "GET", body, token = "") {
  return new Request("https://worker.example/api/account/data", {
    method,
    headers: {
      Origin: ALLOWED_ORIGIN,
      ...(token ? { Authorization: "Bearer " + token } : {}),
      ...(body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
}

test("rejects account data requests without a Google ID token", async () => {
  const response = await worker.fetch(request(), makeEnv(makeDatabase()));
  assert.equal(response.status, 401);
  assert.deepEqual(await response.json(), { error: "UNAUTHORIZED" });
});

test("retries a temporary Google signing-key verification failure", async () => {
  const originalFetch = globalThis.fetch;
  let calls = 0;
  globalThis.fetch = async () => {
    calls += 1;
    if (calls === 1) return new Response("temporary failure", { status: 503 });
    return new Response(JSON.stringify(GOOGLE_JWKS), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "public, max-age=3600" },
    });
  };
  try {
    const token = await createGoogleToken("retry-google-user");
    const response = await worker.fetch(request("GET", undefined, token), makeEnv(makeDatabase()));
    assert.equal(response.status, 200);
    assert.equal(calls, 2);
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("rejects Google ID tokens requested by a different OAuth client", async () => {
  const restore = mockGoogle();
  try {
    const token = await createGoogleToken("wrong-client-user", "another-client.apps.googleusercontent.com");
    const response = await worker.fetch(request("GET", undefined, token), makeEnv(makeDatabase()));
    assert.equal(response.status, 401);
  } finally {
    restore();
  }
});

test("rejects an ID token with a different audience even when its authorized party matches", async () => {
  const restore = mockGoogle();
  try {
    const token = await createGoogleToken("wrong-audience-user", "another-client.apps.googleusercontent.com", CLIENT_ID);
    const response = await worker.fetch(request("GET", undefined, token), makeEnv(makeDatabase()));
    assert.equal(response.status, 401);
  } finally {
    restore();
  }
});

test("rejects Google ID tokens with a mismatched authorized party", async () => {
  const restore = mockGoogle();
  try {
    const token = await createGoogleToken("wrong-party-user", CLIENT_ID, "another-client.apps.googleusercontent.com");
    const response = await worker.fetch(request("GET", undefined, token), makeEnv(makeDatabase()));
    assert.equal(response.status, 401);
  } finally {
    restore();
  }
});

test("keeps the account session when Google's signing-key service is unavailable", async () => {
  const originalFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response("temporarily unavailable", { status: 503 });
  try {
    const token = await createGoogleToken("google-key-service-down-user", CLIENT_ID, CLIENT_ID, "rotated-key-not-in-cache");
    const response = await worker.fetch(request("GET", undefined, token), makeEnv(makeDatabase()));
    assert.equal(response.status, 503);
    assert.deepEqual(await response.json(), { error: "GOOGLE_AUTH_PROVIDER_UNAVAILABLE" });
    assert.equal(response.headers.get("retry-after"), "2");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("returns only the authenticated Google account's stored data", async () => {
  const db = makeDatabase({
    google_sub: "community-user-123",
    email: "community-user-123@example.com",
    data: JSON.stringify({ sekaiTheme: "nightcord", pjskSongFavorites: "[1,2]" }),
    updated_at: "2026-11-15T00:00:00.000Z",
  });
  const restore = mockGoogle();
  try {
    const response = await worker.fetch(request("GET", undefined, await createGoogleToken()), makeEnv(db));
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), {
      data: { sekaiTheme: "nightcord", pjskSongFavorites: "[1,2]" },
      updatedAt: "2026-11-15T00:00:00.000Z",
      accountSub: "community-user-123",
    });
    assert.match(db.state.statements[0], /WHERE google_sub = \?/);
  } finally {
    restore();
  }
});

test("stores data under the verified Google subject, not a client-supplied user ID", async () => {
  const db = makeDatabase();
  const restore = mockGoogle();
  try {
    const token = await createGoogleToken();
    const response = await worker.fetch(
      request("PUT", { userId: "someone-else", data: { sekaiTheme: "leo-need" } }, token),
      makeEnv(db),
    );
    assert.equal(response.status, 200);
    assert.equal(db.state.writes.length, 1);
    assert.equal(db.state.writes[0][0], "community-user-123");
    assert.equal(db.state.writes[0][1], "community-user-123@example.com");
    assert.deepEqual(JSON.parse(db.state.writes[0][2]), { sekaiTheme: "leo-need" });
  } finally {
    restore();
  }
});

test("rejects requests from unapproved website origins", async () => {
  const token = await createGoogleToken("origin-check-user");
  const response = await worker.fetch(new Request("https://worker.example/api/account/data", {
    headers: { Origin: "https://example.invalid", Authorization: "Bearer " + token },
  }), makeEnv(makeDatabase()));
  assert.equal(response.status, 403);
});
