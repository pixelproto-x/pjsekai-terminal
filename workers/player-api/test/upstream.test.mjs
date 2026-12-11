import test from "node:test";
import assert from "node:assert/strict";
import worker, { candidates, upstreamError } from "../src/index.js";

test("uses the public Haruki endpoint for all five regions", () => {
  for (const region of ["jp", "tw", "en", "kr", "cn"]) {
    const list = candidates(region, "123456", {});
    const haruki = list.find((item) => item.name === "Haruki Public");
    assert.ok(haruki);
    assert.match(haruki.url, new RegExp(`/public/${region}/suite/123456\\?`));
  }
});

test("uses HiSekai first for Taiwan and Haruki Suite for all regions", () => {
  for (const region of ["jp", "tw", "en", "kr", "cn"]) {
    const list = candidates(region, "123", {});
    const expectedNames = region === "tw" ? ["HiSekai", "Haruki Public"] : ["Haruki Public"];
    assert.deepEqual(list.map((item) => item.name), expectedNames);
    const haruki = list.find((item) => item.name === "Haruki Public");
    assert.equal(
      haruki.url,
      `https://suite-api.haruki.seiunx.com/public/${region}/suite/123?key=userGamedata,userDecks,userCharacters,userMusicResults,userChallengeLiveSoloStages,userChallengeLiveSoloResults,userChallengeLiveSoloHighScoreRewards,userBonds,userMaterials,userAreas,userMysekaiFixtureGameCharacterPerformanceBonuses,userMysekaiGates,upload_time`,
    );
    if (region === "tw") assert.equal(list[0].url, "https://api.hisekai.org/tw/user/123/profile");
  }
});

test("uses optional provider credentials only when present", () => {
  const list = candidates("jp", "123", {
    HARUKI_TOKEN: "configured",
    MOE_TOKEN: "configured",
  });
  assert.deepEqual(list.map((item) => item.name), [
    "Haruki Public", "Haruki", "Exmeaning",
  ]);
});

test("maps upstream statuses without mistaking one provider 404 for a missing player", () => {
  assert.equal(upstreamError([404, 502], "tw").status, 502);
  assert.equal(upstreamError([404, 403], "jp").status, 403);
  assert.equal(upstreamError([404, 404], "en").status, 404);
  assert.equal(upstreamError([429, 404], "kr").status, 429);
  assert.equal(upstreamError([502], "cn").status, 502);
});



test("auto-detects a unique region when every other region returns not found", async () => {
  const workerFetch = async (url) => {
    const parsed = new URL(url);
    const region = parsed.pathname.split("/")[2];
    if (region === "jp") {
      return Response.json({ userGamedata: { userName: "Test Player" } });
    }
    return new Response("not found", { status: 404 });
  };
  const response = await worker.fetch(new Request(
    "https://worker.test/api/auto/user/123456/profile",
    { headers: { Origin: "https://pixelproto-x.github.io" } },
  ), { FETCH: workerFetch });
  assert.equal(response.status, 200);
  const payload = await response.json();
  assert.equal(payload.region, "jp");
  assert.equal(payload.uid, "123456");
});

test("does not guess when the same UID exists in multiple regions", async () => {
  const workerFetch = async (url) => {
    const parsed = new URL(url);
    const region = parsed.pathname.split("/")[2];
    if (region === "jp" || region === "tw") {
      return Response.json({ userGamedata: { userName: "Test Player" } });
    }
    return new Response("not found", { status: 404 });
  };
  const response = await worker.fetch(new Request(
    "https://worker.test/api/auto/user/123456/profile",
    { headers: { Origin: "https://pixelproto-x.github.io" } },
  ), { FETCH: workerFetch });
  assert.equal(response.status, 409);
  assert.deepEqual((await response.json()).regions, ["jp", "tw"]);
});


test("routes explicit profile requests to the selected region without cross-region fallback", async () => {
  for (const region of ["jp", "tw", "en", "kr", "cn"]) {
    const requested = [];
    const response = await worker.fetch(new Request(
      `https://worker.test/api/${region}/user/123456/profile`,
      { headers: { Origin: "https://pixelproto-x.github.io" } },
    ), {
      FETCH: async (url) => {
        requested.push(String(url));
        return Response.json({ userGamedata: { userName: "Mock Player", region } });
      },
    });

    assert.equal(response.status, 200, region);
    const payload = await response.json();
    assert.equal(payload.region, region);
    assert.equal(payload.uid, "123456");
    assert.equal(payload.data.userGamedata.region, region);
    const expectedUrl = region === "tw"
      ? "https://api.hisekai.org/tw/user/123456/profile"
      : `https://suite-api.haruki.seiunx.com/public/${region}/suite/123456?key=userGamedata,userDecks,userCharacters,userMusicResults,userChallengeLiveSoloStages,userChallengeLiveSoloResults,userChallengeLiveSoloHighScoreRewards,userBonds,userMaterials,userAreas,userMysekaiFixtureGameCharacterPerformanceBonuses,userMysekaiGates,upload_time`;
    assert.equal(requested[0], expectedUrl);
    assert.equal(requested.length, 1);
  }
});

test("auto detection refuses to guess when any other region has a transient upstream failure", async () => {
  const workerFetch = async (url) => {
    const parsed = new URL(url);
    const region = parsed.pathname.split("/")[2];
    if (region === "jp") {
      return Response.json({ userGamedata: { userName: "Mock Player" } });
    }
    return new Response("upstream unavailable", { status: 502 });
  };
  const response = await worker.fetch(new Request(
    "https://worker.test/api/auto/user/123456/profile",
    { headers: { Origin: "https://pixelproto-x.github.io" } },
  ), { FETCH: workerFetch });

  assert.equal(response.status, 503);
  assert.equal((await response.json()).error, "REGION_DETECTION_INCOMPLETE");
});

test("rejects unapproved origins before making any upstream request", async () => {
  let calls = 0;
  const response = await worker.fetch(new Request(
    "https://worker.test/api/jp/user/123456/profile",
    { headers: { Origin: "https://example.invalid" } },
  ), {
    FETCH: async () => {
      calls += 1;
      return Response.json({});
    },
  });

  assert.equal(response.status, 403);
  assert.equal((await response.json()).error, "ORIGIN_NOT_ALLOWED");
  assert.equal(calls, 0);
});
