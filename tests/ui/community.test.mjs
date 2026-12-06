import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");

assert.doesNotMatch(html, /data-page="community"/, "community page is not rendered");
assert.doesNotMatch(html, /data-go="community"/, "community navigation is hidden");
assert.doesNotMatch(html, /community\\.css|community\\.js/, "community assets are not loaded");
assert.doesNotMatch(html, /社群廣場|玩家交流|發布動態/, "community copy is not visible in the site");
console.log("Community UI hidden-state smoke tests passed.");
