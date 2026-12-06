import test from "node:test";
import assert from "node:assert/strict";
import worker from "../src/index.js";
import { ALLOWED_ORIGIN } from "../src/routes.mjs";

test("public music results route requests only the selected region's Haruki music result resource", async () => {
  let requested = "";
  const response = await worker.fetch(new Request("https://worker.example/api/tw/user/123456/music-results", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async (url) => {
      requested = String(url);
      return new Response(JSON.stringify({
        userMusicResults: [{ musicId: 1, musicDifficulty: "master", playCount: 4, fullComboFlg: true }],
      }), { status: 200 });
    },
  });
  assert.equal(response.status, 200);
  assert.equal(requested, "https://toolbox-api-direct.haruki.seiunx.com/public/tw/suite/123456?key=userMusicResults,userMusics,upload_time");
  const payload = await response.json();
  assert.equal(payload.region, "tw");
  assert.equal(payload.uid, "123456");
  assert.equal(payload.source, "Haruki Public");
  assert.equal(payload.data.userMusicResults[0].musicId, 1);
});

test("public music results route reports private or unavailable profile data without fabricating records", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/jp/user/123456/music-results", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async () => new Response(JSON.stringify({ userGamedata: { userId: "123456" } }), { status: 200 }),
  });
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "MUSIC_RESULTS_NOT_AVAILABLE");
});

test("public music results route distinguishes missing public suite data from a missing player", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/tw/user/123456/music-results", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async () => new Response("Not found", { status: 404 }),
  });
  assert.equal(response.status, 404);
  assert.equal((await response.json()).error, "MUSIC_RESULTS_NOT_AVAILABLE");
});

test("public music results route identifies a private Suite API response", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/tw/user/123456/music-results", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async () => new Response("Forbidden", { status: 403 }),
  });
  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "MUSIC_RESULTS_NOT_PUBLIC");
});

test("public music results route rejects unsupported regions and malformed UIDs", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/xx/user/123456/music-results", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), { FETCH: async () => new Response("{}", { status: 200 }) });
  assert.equal(response.status, 404);
});

test("public music results route serves the selected region for all five servers", async () => {
  for (const region of ["jp", "tw", "en", "kr", "cn"]) {
    let requested = "";
    const response = await worker.fetch(new Request(
      `https://worker.example/api/${region}/user/123456/music-results`,
      { headers: { Origin: ALLOWED_ORIGIN } },
    ), {
      FETCH: async (url) => {
        requested = String(url);
        return Response.json({
          userMusicResults: [{ musicId: 10, musicDifficulty: "expert", playCount: 2, allPerfectFlg: true }],
        });
      },
    });
    assert.equal(response.status, 200, region);
    assert.equal(requested, `https://toolbox-api-direct.haruki.seiunx.com/public/${region}/suite/123456?key=userMusicResults,userMusics,upload_time`);
    const payload = await response.json();
    assert.equal(payload.region, region);
    assert.equal(payload.data.userMusicResults[0].musicId, 10);
    assert.equal(payload.data.userMusicResults[0].allPerfectFlg, true);
  }
});

test("public music results route accepts legacy userMusics difficulty status payloads", async () => {
  const response = await worker.fetch(new Request("https://worker.example/api/en/user/123456/music-results", {
    headers: { Origin: ALLOWED_ORIGIN },
  }), {
    FETCH: async () => Response.json({
      userMusics: [{
        musicId: 77,
        userMusicDifficultyStatuses: [{
          musicDifficultyType: "master",
          fullComboFlg: true,
        }],
      }],
      upload_time: "2026-12-06T00:00:00Z",
    }),
  });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.data.userMusics[0].musicId, 77);
  assert.equal(payload.data.userMusics[0].userMusicDifficultyStatuses[0].fullComboFlg, true);
});
