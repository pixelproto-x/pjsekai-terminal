import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const html = await readFile(new URL("../../index.html", import.meta.url), "utf8");
const js = await readFile(new URL("../../community.js", import.meta.url), "utf8");
const app = await readFile(new URL("../../app-shell.js", import.meta.url), "utf8");
const css = await readFile(new URL("../../community.css", import.meta.url), "utf8");
const worker = await readFile(new URL("../../workers/player-api/src/index.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../../workers/player-api/migrations/0002_community.sql", import.meta.url), "utf8");

assert.match(html, /data-page="community"/);
assert.match(html, /data-go="community"/);
assert.match(html, /community\.css/);
assert.ok(app.includes("./community.js?v=20261210-lazy-community-v1"), "community module loads when its page is opened");
for (const id of ["communityPostForm", "communityNickname", "communityCategory", "communityContent", "communityFeed", "communitySearchForm", "communityLoadMore"]) {
  assert.ok(html.includes('id="' + id + '"'), id + " control exists");
}
for (const endpoint of ["/api/community/feed", "/api/community/posts", "/comments", "/like", "/api/community/reports"]) {
  assert.ok(js.includes(endpoint), endpoint + " client route exists");
}
assert.match(js, /textContent/);
assert.doesNotMatch(js, /innerHTML\s*=/);
assert.match(js, /pjskGoogleIdToken/);
assert.match(worker, /COMMUNITY_POST_LIMIT/);
assert.match(worker, /COMMUNITY_COMMENT_LIMIT/);
assert.match(worker, /POST_RATE_LIMITED/);
assert.match(worker, /COMMENT_RATE_LIMITED/);
assert.match(worker, /INSERT OR IGNORE INTO community_reports/);
assert.match(worker, /COUNT\(DISTINCT reporter_sub\)/);
for (const table of ["community_posts", "community_comments", "community_likes", "community_reports"]) {
  assert.ok(migration.includes("CREATE TABLE IF NOT EXISTS " + table), table + " table exists");
}
assert.match(css, /@media\(max-width:900px\)/);
console.log("Community feed UI and moderation smoke tests passed.");

assert.ok(html.includes('id="community-hidden-until-needed"') && html.includes('.page[data-page="community"]{display:none!important}'), "community remains implemented but hidden");
