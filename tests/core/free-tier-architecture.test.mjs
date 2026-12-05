import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const read = (path) => readFile(new URL(path, import.meta.url), "utf8");

test("player API infrastructure stays on Workers Free without paid runtime products", async () => {
  const wrangler = await read("../../workers/player-api/wrangler.toml");
  const workflow = await read("../../.github/workflows/deploy-player-api.yml");
  const worker = await read("../../workers/player-api/src/index.js");

  assert.match(workflow, /Cloudflare Workers Free/);
  assert.match(workflow, /Deploy plain Worker/);
  assert.doesNotMatch(wrangler, /containers|durable_objects|new_sqlite_classes/i);
  assert.doesNotMatch(workflow, /HARUKI_CONFIG_YAML|HARUKI_ACCOUNTS_JSON|docker build|container image/i);
  assert.doesNotMatch(worker, /DurableObject|container/i);
});

test("player API uses D1 binding already declared in the free Worker configuration", async () => {
  const wrangler = await read("../../workers/player-api/wrangler.toml");
  const worker = await read("../../workers/player-api/src/index.js");

  assert.match(wrangler, /\[\[d1_databases\]\]/);
  assert.match(wrangler, /binding\s*=\s*"USER_DATA_DB"/);
  assert.match(worker, /env\.USER_DATA_DB/);
});
