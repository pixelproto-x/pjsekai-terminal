import test from "node:test";
import assert from "node:assert/strict";
import { buildHonorCollection, extractPlayerHonorRows, loadHonorCatalog } from "../src/data/game-achievements.mjs";

test("extracts owned normal and bonds honors from nested profile data", () => {
  const result = extractPlayerHonorRows({
    data: {
      userGamedata: { userHonors: [{ honorId: 7, level: 3 }] },
      userBondsHonors: [{ bondsHonorId: 1010201, level: 2 }]
    }
  });
  assert.equal(result.hasHonorData, true);
  assert.equal(result.hasNormalHonorData, true);
  assert.equal(result.hasBondsHonorData, true);
  assert.deepEqual(result.honors, [{ honorId: 7, level: 3 }]);
  assert.deepEqual(result.bondsHonors, [{ bondsHonorId: 1010201, level: 2 }]);
});

test("maps owned honor ids to localized master data and keeps unowned honors locked", () => {
  const catalog = {
    honors: [
      { id: 7, name: "稱號七", groupId: 2, levels: [{}, {}, {}] },
      { id: 8, name: "稱號八", groupId: 2, levels: [{}, {}] }
    ],
    honorGroups: [{ id: 2, name: "角色稱號" }],
    bondsHonors: [{ id: 1010201, name: "一歌和咲希", levels: [{}, {}] }],
    bondsHonorWords: [{ id: 1010201, name: "羈絆稱號" }]
  };
  const rows = {
    honors: [{ honorId: 7, level: 3 }],
    bondsHonors: [{ bondsHonorId: 1010201, level: 2 }],
    hasNormalHonorData: true,
    hasBondsHonorData: false
  };
  const result = buildHonorCollection(catalog, rows);
  assert.equal(result.total, 3);
  assert.equal(result.owned, 2);
  assert.equal(result.items.find(item => item.id === 7 && item.type === "honor").level, 3);
  assert.equal(result.items.find(item => item.id === 8 && item.type === "honor").level, 0);
  assert.equal(result.items.find(item => item.type === "bonds").name, "羈絆稱號");
  assert.equal(result.items.find(item => item.type === "bonds").level, null);
  assert.equal(result.confirmed, 2);
});

test("honor catalogue requests abort when the upstream exceeds the timeout", async () => {
  const keepAlive = setTimeout(() => {}, 50);
  try {
    await assert.rejects(loadHonorCatalog("tw", (_url, { signal }) => new Promise((resolve, reject) => {
      const abort = () => reject(signal.reason);
      if (signal.aborted) abort();
      else signal.addEventListener("abort", abort, { once: true });
    }), { timeoutMs: 5 }), error => error?.name === "TimeoutError");
  } finally {
    clearTimeout(keepAlive);
  }
});
