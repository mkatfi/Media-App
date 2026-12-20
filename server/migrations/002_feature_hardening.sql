-- Post edit timestamp, story viewers, and indexes for keyset pagination and the 24h story window.
ALTER TABLE posts ADD COLUMN IF NOT EXISTS "updatedAt" TIMESTAMPTZ;

CREATE TABLE IF NOT EXISTS story_views (
  "storyId"  INT NOT NULL REFERENCES stories(id) ON DELETE CASCADE,
  "viewerId" INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "viewedAt" TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY ("storyId", "viewerId")
);

CREATE INDEX IF NOT EXISTS idx_stories_user_created ON stories ("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS idx_stories_created      ON stories ("createdAt");
CREATE INDEX IF NOT EXISTS idx_posts_created        ON posts ("createdAt" DESC, id DESC);
CREATE INDEX IF NOT EXISTS idx_comments_post_time   ON comments ("postId", "createdAt", id);
