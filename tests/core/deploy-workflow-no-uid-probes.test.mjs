import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const workflowPaths = [
  new URL("../../.github/workflows/deploy-player-api.yml", import.meta.url),
  new URL("../../.github/workflows/remote-browser-inspection.yml", import.meta.url)
];

test("deployment and remote browser workflows never query player UID endpoints", async () => {
  const workflows = await Promise.all(workflowPaths.map(path => readFile(path, "utf8")));
  const combined = workflows.join("\n");
  assert.doesNotMatch(combined, /\/api\/(?:jp|tw|en|kr|cn)\/user\/\d+\/(?:profile|music-results)/);
  assert.match(workflows[0], /\/health/);
});
