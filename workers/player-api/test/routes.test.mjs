import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { ALLOWED_ORIGIN, REGIONS, parseProfilePath, parseChartPath } from "../src/routes.mjs";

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

test("parses chart proxy paths only for supported regions, IDs, and difficulties", () => {
  assert.deepEqual(parseChartPath("/api/chart/tw/0110/master"), { region: "tw", musicId: "0110", difficulty: "master" });
  assert.deepEqual(parseChartPath("/api/chart/jp/1/easy"), { region: "jp", musicId: "0001", difficulty: "easy" });
  assert.equal(parseChartPath("/api/chart/xx/0110/master"), null);
  assert.equal(parseChartPath("/api/chart/tw/0/master"), null);
  assert.equal(parseChartPath("/api/chart/tw/0110/unknown"), null);
});

test("chart proxy returns SUS text with the website CORS header", async () => {
  const sus = "#TITLE Test\\n#BPM 120\\n#00002:0000";
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0110/master", { headers: { Origin: ALLOWED_ORIGIN } }), {
    FETCH: async (url, options) => {
      assert.ok(String(url).endsWith("/sekai-tw-assets/music/music_score/0110_01/master.txt"));
      assert.equal(options.headers.referer, "https://sekai.best/");
      return new Response(sus, { status: 200, headers: { "content-type": "text/plain" } });
    },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), ALLOWED_ORIGIN);
  assert.match(await response.text(), /#BPM 120/);
});

test("chart proxy transparently falls back to JP when a regional chart file is missing", async () => {
  const sus = "#TITLE Test\\n#BPM 120\\n#00002:0000";
  const requested = [];
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0696/easy", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async (url) => {
      requested.push(String(url));
      if (String(url).includes("sekai-tw-assets")) return new Response("not found", { status: 404 });
      assert.ok(String(url).includes("sekai-jp-assets/music/music_score/0696_01/easy.txt"));
      return new Response(sus, { status: 200, headers: { "content-type": "text/plain" } });
    },
  });
  assert.equal(response.status, 200);
  assert.deepEqual(requested.map((url) => url.includes("sekai-tw-assets") ? "tw" : "jp"), ["tw", "jp"]);
  assert.equal(response.headers.get("x-chart-source-region"), "jp");
  assert.match(await response.text(), /#BPM 120/);
});

test("chart proxy rejects arbitrary origins before fetching upstream", async () => {
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0110/master", { headers: { Origin: "https://evil.example" } }), {
    FETCH: async () => { throw new Error("must not fetch"); },
  });
  assert.equal(response.status, 403);
});
