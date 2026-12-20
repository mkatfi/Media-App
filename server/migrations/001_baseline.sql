-- Baseline schema (previously db/init.sql). Idempotent: on an existing database this is a no-op.
CREATE TABLE IF NOT EXISTS users (
  id           SERIAL PRIMARY KEY,
  username     VARCHAR(45)  NOT NULL UNIQUE,
  email        VARCHAR(100) NOT NULL,
  password     VARCHAR(200) NOT NULL,
  name         VARCHAR(45)  NOT NULL,
  "coverPic"   VARCHAR(200),
  "profilePic" VARCHAR(200),
  city         VARCHAR(45),
  website      VARCHAR(100)
);

CREATE TABLE IF NOT EXISTS posts (
  id          SERIAL PRIMARY KEY,
  "desc"      VARCHAR(500),
  img         VARCHAR(200),
  "userId"    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS comments (
  id          SERIAL PRIMARY KEY,
  "desc"      VARCHAR(500) NOT NULL,
  "userId"    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "postId"    INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS stories (
  id          SERIAL PRIMARY KEY,
  img         VARCHAR(200) NOT NULL,
  "userId"    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "createdAt" TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS relationships (
  id               SERIAL PRIMARY KEY,
  "followerUserId" INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "followedUserId" INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  UNIQUE ("followerUserId", "followedUserId")
);

CREATE TABLE IF NOT EXISTS likes (
  id       SERIAL PRIMARY KEY,
  "userId" INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  "postId" INT NOT NULL REFERENCES posts(id) ON DELETE CASCADE,
  UNIQUE ("userId", "postId")
);

CREATE INDEX IF NOT EXISTS idx_posts_user    ON posts ("userId", "createdAt" DESC);
CREATE INDEX IF NOT EXISTS idx_comments_post ON comments ("postId");
CREATE INDEX IF NOT EXISTS idx_likes_post    ON likes ("postId");
CREATE INDEX IF NOT EXISTS idx_rel_followed  ON relationships ("followedUserId");
