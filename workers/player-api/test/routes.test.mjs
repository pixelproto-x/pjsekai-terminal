import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { ALLOWED_ORIGIN, REGIONS, parseProfilePath } from "../src/routes.mjs";

test("allows only the published website origin", () => {
  assert.equal(ALLOWED_ORIGIN, "https://pixelproto-x.github.io");
});

test("lists all five supported regions", () => {
  assert.deepEqual(REGIONS, ["jp", "tw", "en", "kr", "cn"]);
});

test("parses the automatic region detection route", () => {
  assert.deepEqual(parseProfilePath("/api/auto/user/123456/profile"), {
    region: "auto",
    uid: "123456",
  });
});

test("parses all five public profile routes", () => {
  for (const region of REGIONS) {
    assert.deepEqual(
      parseProfilePath(`/api/${region}/user/123456/profile`),
      { region, uid: "123456" },
    );
  }
});

test("rejects malformed UIDs, unknown regions, and arbitrary paths", () => {
  assert.equal(parseProfilePath("/api/tw/user/not-a-uid/profile"), null);
  assert.equal(parseProfilePath("/api/xx/user/123456/profile"), null);
  assert.equal(parseProfilePath("/internal/accounts"), null);
  assert.equal(parseProfilePath("/api/tw/123456/profile"), null);
});

test("does not expose the removed event-ranking route", () => {
  assert.equal(parseProfilePath("/api/tw/user/123456/event-ranking"), null);
});

test("health endpoint identifies the free Worker runtime and five supported regions", async () => {
  const response = await worker.fetch(new Request("https://worker.test/health", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {});
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.status, "ok");
  assert.equal(payload.runtime, "Cloudflare Workers Free");
  assert.deepEqual(payload.regions, ["jp", "tw", "en", "kr", "cn"]);
});
