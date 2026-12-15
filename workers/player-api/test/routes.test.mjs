import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { ALLOWED_ORIGIN, REGIONS, MAX_MUSIC_ID, parseProfilePath, parseChartPath, parseChartSvgPath, refererAllowed } from "../src/routes.mjs";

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

test("chart paths stop at the highest song id instead of accepting every six-digit number", () => {
  assert.ok(MAX_MUSIC_ID >= 11018, "cn and kr already use ids around 11000");
  assert.deepEqual(parseChartPath("/api/chart/cn/11018/master"), { region: "cn", musicId: "11018", difficulty: "master" });
  assert.equal(parseChartPath("/api/chart/jp/" + (MAX_MUSIC_ID + 1) + "/master"), null);
  assert.equal(parseChartPath("/api/chart/jp/999999/master"), null);
  assert.deepEqual(parseChartSvgPath("/api/chart-svg/696/easy"), { musicId: "696", difficulty: "easy" });
  assert.deepEqual(parseChartSvgPath("/api/chart-svg/0696/append"), { musicId: "696", difficulty: "append" });
  assert.equal(parseChartSvgPath("/api/chart-svg/0/easy"), null);
  assert.equal(parseChartSvgPath("/api/chart-svg/" + (MAX_MUSIC_ID + 1) + "/easy"), null);
  assert.equal(parseChartSvgPath("/api/chart-svg/696/unknown"), null);
  assert.equal(parseChartSvgPath("/api/chart-svg/696/easy/extra"), null);
});

test("referer check turns away other sites but allows callers that send none", () => {
  const withReferer = (value) => new Request("https://worker.test/api/chart-svg/696/easy", value === undefined ? {} : { headers: { Referer: value } });
  assert.equal(refererAllowed(withReferer()), true);
  assert.equal(refererAllowed(withReferer(ALLOWED_ORIGIN + "/")), true);
  assert.equal(refererAllowed(withReferer(ALLOWED_ORIGIN + "/pjsekai-terminal/#songs")), true);
  assert.equal(refererAllowed(withReferer("https://example.invalid/page")), false);
  assert.equal(refererAllowed(withReferer("https://pixelproto-x.github.io.example.invalid/")), false);
  assert.equal(refererAllowed(withReferer("not a url")), false);
});

test("chart routes without an Origin reject other sites and out-of-range ids before any upstream request", async () => {
  let calls = 0;
  const env = { FETCH: async () => { calls += 1; return new Response("<svg xmlns='http://www.w3.org/2000/svg'></svg>", { status: 200 }); } };
  const request = (path, headers = {}) => worker.fetch(new Request("https://worker.test" + path, { headers }), env);

  for (const path of ["/api/chart-svg/696/easy", "/api/chart/jp/0110/master"]) {
    const foreign = await request(path, { Referer: "https://example.invalid/embed" });
    assert.equal(foreign.status, 403, path + " with a foreign Referer");
    assert.equal((await foreign.json()).error, "ORIGIN_NOT_ALLOWED");
  }
  const outOfRange = await request("/api/chart-svg/" + (MAX_MUSIC_ID + 1) + "/easy");
  assert.equal(outOfRange.status, 403);
  assert.equal(calls, 0, "nothing reached pjsk.moe or the chart mirrors");

  const bare = await request("/api/chart-svg/696/easy");
  assert.equal(bare.status, 200, "no Origin and no Referer still works for the scan script");
  const fromSite = await request("/api/chart-svg/697/easy", { Referer: ALLOWED_ORIGIN + "/" });
  assert.equal(fromSite.status, 200, "the site's own <img> loads keep working");
  assert.equal(calls, 2);
});

test("TW chart requests use the official TC chart-data bucket first", async () => {
  const sus = "#TITLE Test\n#BPM01:120\n#00002:0000\n#00012:01";
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0110/master", { headers: { Origin: ALLOWED_ORIGIN } }), {
    FETCH: async (url, options) => {
      assert.ok(String(url).endsWith("/sekai-tc-assets/music/music_score/0110_01_rip/master.txt"));
      assert.equal(options.headers.referer, undefined);
      return new Response(sus, { status: 200, headers: { "content-type": "text/plain" } });
    },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("access-control-allow-origin"), ALLOWED_ORIGIN);
  assert.equal(response.headers.get("x-chart-source-bucket"), "tc");
  assert.match(await response.text(), /#BPM01:120/);
});

test("TW chart requests fall back to the TW bucket when TC chart data is absent", async () => {
  const sus = "#TITLE TW bucket fallback\n#BPM01:128\n#00002:0000\n#00012:01";
  const requested = [];
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0110/master", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async url => {
      const value = String(url);
      requested.push(value);
      if (value.includes("sekai-tc-assets")) return new Response("not found", { status: 404 });
      if (value.includes("sekai-tw-assets") && value.includes("_01_rip/master.txt")) {
        return new Response(sus, { status: 200 });
      }
      return new Response("not found", { status: 404 });
    },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-chart-source-bucket"), "tw");
  assert.equal(requested.length, 6);
});
test("chart proxy accepts valid SUS note channels beyond the basic tap channel", async () => {
  const sus = "#TITLE Alternate note channel\n#BPM01:120\n#00002:0000\n#00042:01";
  const response = await worker.fetch(new Request("https://worker.test/api/chart/jp/0110/master", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async () => new Response(sus, { status: 200 }),
  });
  assert.equal(response.status, 200);
  assert.match(await response.text(), /#00042:01/);
});

test("chart proxy tries the non-rip directory when the rip directory is absent", async () => {
  const sus = "#TITLE Non-rip fallback\n#BPM01:128\n#00002:0000\n#00012:01";
  const requested = [];
  const response = await worker.fetch(new Request("https://worker.test/api/chart/jp/0110/master", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async url => {
      requested.push(String(url));
      if (String(url).includes("_01_rip/")) return new Response("not found", { status: 404 });
      if (String(url).includes("_01/master.txt")) return new Response(sus, { status: 200 });
      return new Response("not found", { status: 404 });
    },
  });
  assert.equal(response.status, 200);
  assert.equal(requested.length, 6);
  assert.ok(requested.slice(0, 3).every(url => url.includes("/0110_01_rip/master.txt")));
  assert.ok(requested.slice(3, 6).every(url => url.includes("/0110_01/master.txt")));
});

test("chart proxy falls back only to the explicitly mapped Japanese music ID", async () => {
  const sus = "#TITLE Test\n#BPM01:120\n#00002:0000\n#00012:01";
  const requested = [];
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0696/easy?jpMusicId=0110", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async url => {
      requested.push(String(url));
      if (String(url).includes("sekai-tc-assets") || String(url).includes("sekai-tw-assets")) {
        return new Response("not found", { status: 404 });
      }
      if (String(url).includes("sekai-jp-assets") && String(url).includes("/0110_01_rip/easy.txt")) {
        return new Response(sus, { status: 200, headers: { "content-type": "text/plain" } });
      }
      return new Response("not found", { status: 404 });
    },
  });
  assert.equal(response.status, 200);
  assert.equal(requested.length, 9);
  assert.ok(requested.slice(0, 3).every(url => url.includes("sekai-tc-assets/") && url.includes("_01_rip/")));
  assert.ok(requested.slice(3, 6).every(url => url.includes("sekai-tw-assets/") && url.includes("_01_rip/")));
  assert.ok(requested.slice(6, 9).every(url => url.includes("sekai-jp-assets/music/music_score/0110_01_rip/easy.txt")));
  assert.equal(response.headers.get("x-chart-source-region"), "jp");
  assert.equal(response.headers.get("x-chart-source-bucket"), "jp");
  assert.match(await response.text(), /#BPM01:120/);
});

test("regional-only songs never fall back to an unrelated Japanese ID", async () => {
  const requested = [];
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0696/easy", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async url => {
      requested.push(String(url));
      return new Response("not found", { status: 404 });
    },
  });
  assert.equal(response.status, 404);
  assert.equal(requested.length, 12);
  assert.ok(requested.slice(0, 3).every(url => url.includes("sekai-tc-assets/") && url.includes("_01_rip/")));
  assert.ok(requested.slice(3, 6).every(url => url.includes("sekai-tw-assets/") && url.includes("_01_rip/")));
  assert.ok(requested.slice(6, 9).every(url => url.includes("sekai-tc-assets/") && url.includes("_01/easy.txt")));
  assert.ok(requested.slice(9, 12).every(url => url.includes("sekai-tw-assets/") && url.includes("_01/easy.txt")));
  assert.ok(requested.every(url => !url.includes("sekai-jp-assets/")));
});
test("chart proxy rejects arbitrary origins before fetching upstream", async () => {
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0110/master", { headers: { Origin: "https://evil.example" } }), {
    FETCH: async () => { throw new Error("must not fetch"); },
  });
  assert.equal(response.status, 403);
});


test("chart proxy tries the backup mirror before falling back to JP", async () => {
  const sus = "#TITLE Regional Mirror Test\n#BPM01:128\n#00002:0000\n#00012:01";
  const requested = [];
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0110/master", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async (url) => {
      const value = String(url);
      requested.push(value);
      if (value.startsWith("https://storage.sekai.best/")) return new Response("not found", { status: 404 });
      if (value.startsWith("https://storage.pjsk.moe/")) return new Response(sus, { status: 200 });
      throw new Error("Unexpected mirror request: " + value);
    },
  });
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("x-chart-source-region"), "tw");
  assert.equal(response.headers.get("x-chart-source-host"), "storage.pjsk.moe");
  assert.ok(requested[2].includes("/0110_01_rip/master.txt"));
  assert.equal(requested.length, 3);
  assert.match(await response.text(), /#BPM01:128/);
});


test("chart SVG fallback proxies Moesekai and rewrites note sprites to reachable assets", async () => {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="400">
    <image href="/notes_new/custom01/notes_0.png" />
    <image href="https://charts-new.unipjsk.com/moe/notes_new/custom01/notes_1.png" />
    <symbol id="notes-0-middle"><image href="/notes_new/custom01/notes_2.png" /></symbol>
    <rect width="-12" height="-8" />
  </svg>`;
  let requestedUrl = "";
  const response = await worker.fetch(new Request("https://worker.test/api/chart-svg/696/easy", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async (url) => {
      requestedUrl = String(url);
      return new Response(svg, { status: 200, headers: { "content-type": "image/svg+xml" } });
    },
  });
  const body = await response.text();
  assert.equal(response.status, 200);
  assert.equal(requestedUrl, "https://pjsk.moe/chart-svg/696/easy.svg");
  assert.ok(response.headers.get("content-type").includes("image/svg+xml"));
  assert.equal(response.headers.get("x-chart-source-host"), "pjsk.moe");
  assert.ok(body.includes("https://raw.githubusercontent.com/StarMoe-org/Moesekai/main/web/public/notes_new/custom01/notes_0.png"));
  assert.ok(body.includes("https://raw.githubusercontent.com/StarMoe-org/Moesekai/main/web/public/notes_new/custom01/notes_1.png"));
  assert.ok(!body.includes("charts-new.unipjsk.com"));
  assert.ok(body.includes('preserveAspectRatio="none"'));
  assert.ok(body.includes('width="0"') && body.includes('height="0"'));
});


test("mixed mirror 404 and timeout is not misreported as a missing chart", async () => {
  const response = await worker.fetch(new Request("https://worker.test/api/chart/jp/0110/master", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    CHART_FETCH_TIMEOUT_MS: 5,
    FETCH: async (url, options) => {
      if (String(url).includes("storage.sekai.best")) {
        return new Response("not found", { status: 404 });
      }
      return new Promise((resolve, reject) => {
        options.signal.addEventListener("abort", () => {
          const error = new Error("upstream timed out");
          error.name = "AbortError";
          reject(error);
        }, { once: true });
      });
    },
  });
  assert.equal(response.status, 502);
  const payload = await response.json();
  assert.equal(payload.error, "CHART_SOURCE_UNAVAILABLE");
  assert.ok(payload.attempts.some(item => item.includes("timeout")));
});


test("chart cache key is versioned after the TC-first resolver change", async () => {
  const keys = [];
  const sus = "#TITLE Cache version\n#BPM01:120\n#00002:0000\n#00012:01";
  const response = await worker.fetch(new Request("https://worker.test/api/chart/tw/0110/master", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    PROFILE_CACHE: {
      match: async request => { keys.push(new URL(request.url).searchParams.get("__chart_cache")); return null; },
      put: async () => {},
    },
    FETCH: async () => new Response(sus, { status: 200 }),
  });
  assert.equal(response.status, 200);
  assert.deepEqual(keys, ["v3"]);
});
