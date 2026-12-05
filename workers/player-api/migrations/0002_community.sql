CREATE TABLE IF NOT EXISTS community_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  google_sub TEXT NOT NULL,
  nickname TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'general',
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  is_hidden INTEGER NOT NULL DEFAULT 0,
  is_deleted INTEGER NOT NULL DEFAULT 0
);

CREATE INDEX IF NOT EXISTS idx_community_posts_visible
ON community_posts(is_hidden, is_deleted, id DESC);

CREATE INDEX IF NOT EXISTS idx_community_posts_author_time
ON community_posts(google_sub, created_at);

CREATE TABLE IF NOT EXISTS community_comments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL,
  google_sub TEXT NOT NULL,
  nickname TEXT NOT NULL,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL,
  is_hidden INTEGER NOT NULL DEFAULT 0,
  is_deleted INTEGER NOT NULL DEFAULT 0,
  FOREIGN KEY(post_id) REFERENCES community_posts(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_community_comments_post
ON community_comments(post_id, is_hidden, is_deleted, id);

CREATE INDEX IF NOT EXISTS idx_community_comments_author_time
ON community_comments(google_sub, created_at);

CREATE TABLE IF NOT EXISTS community_likes (
  post_id INTEGER NOT NULL,
  google_sub TEXT NOT NULL,
  created_at TEXT NOT NULL,
  PRIMARY KEY(post_id, google_sub),
  FOREIGN KEY(post_id) REFERENCES community_posts(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS community_reports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  reporter_sub TEXT NOT NULL,
  target_type TEXT NOT NULL CHECK(target_type IN ('post', 'comment')),
  target_id INTEGER NOT NULL,
  reason TEXT NOT NULL,
  created_at TEXT NOT NULL,
  UNIQUE(reporter_sub, target_type, target_id)
);

CREATE INDEX IF NOT EXISTS idx_community_reports_target
ON community_reports(target_type, target_id);
