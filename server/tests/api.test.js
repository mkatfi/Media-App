import { test, before, after, describe } from "node:test";
import assert from "node:assert/strict";
import fs from "fs";

const helpers = await import("./helpers.js");
await helpers.ensureTestDatabase();

const { runMigrations } = await import("../db/migrate.js");
const { createApp } = await import("../index.js");
const { db } = await import("../connect.js");
const { config } = await import("../config.js");
const { deleteExpiredStories } = await import("../jobs/cleanup.js");

let server;
let base;

before(async () => {
  await runMigrations();
  await helpers.resetDatabase(db);
  fs.mkdirSync(config.uploadDir, { recursive: true });
  server = createApp().listen(0);
  base = `http://localhost:${server.address().port}/api`;
});

after(async () => {
  server?.close();
  await db.end();
});

// Small HTTP client that keeps the session cookie between calls, like a browser.
function client() {
  let cookie = "";
  const request = async (method, path, body, extraHeaders = {}) => {
    const headers = { ...extraHeaders, cookie };
    let payload;
    if (body instanceof FormData) payload = body;
    else if (body !== undefined) {
      headers["content-type"] = "application/json";
      payload = JSON.stringify(body);
    }
    const res = await fetch(base + path, { method, headers, body: payload });
    const setCookie = res.headers.get("set-cookie");
    if (setCookie) cookie = setCookie.split(";")[0];
    const text = await res.text();
    let json;
    try {
      json = text ? JSON.parse(text) : null;
    } catch {
      json = text;
    }
    return { status: res.status, body: json, setCookie, headers: res.headers };
  };
  return {
    get: (p) => request("GET", p),
    post: (p, b) => request("POST", p, b ?? {}),
    put: (p, b) => request("PUT", p, b ?? {}),
    del: (p) => request("DELETE", p),
    upload: (buf, name = "x.png") => {
      const fd = new FormData();
      fd.append("file", new Blob([buf]), name);
      return request("POST", "/upload", fd);
    },
    get cookie() {
      return cookie;
    },
    clearCookie: () => (cookie = ""),
  };
}

async function registerAndLogin(username, password = "Passw0rdSecret") {
  const c = client();
  const reg = await c.post("/auth/register", {
    username,
    email: `${username}@example.com`,
    password,
    name: username.toUpperCase(),
  });
  assert.equal(reg.status, 201, JSON.stringify(reg.body));
  const login = await c.post("/auth/login", { username, password });
  assert.equal(login.status, 200, JSON.stringify(login.body));
  return { c, user: login.body };
}

describe("auth", () => {
  test("register validates input and enforces unique usernames", async () => {
    const c = client();
    let r = await c.post("/auth/register", { username: "ab", email: "x@y.co", password: "Passw0rd1", name: "A" });
    assert.equal(r.status, 400);
    r = await c.post("/auth/register", { username: "valid_user", email: "not-an-email", password: "Passw0rd1", name: "A" });
    assert.equal(r.status, 400);
    r = await c.post("/auth/register", { username: "valid_user", email: "v@y.co", password: "short", name: "A" });
    assert.equal(r.status, 400);
    r = await c.post("/auth/register", { username: "valid_user", email: "v@y.co", password: "allletters", name: "A" });
    assert.equal(r.status, 400);
    r = await c.post("/auth/register", { username: "valid_user", email: "v@y.co", password: "Passw0rd1", name: "A" });
    assert.equal(r.status, 201);
    r = await c.post("/auth/register", { username: "VALID_user", email: "w@y.co", password: "Passw0rd1", name: "B" });
    assert.equal(r.status, 409, "usernames are unique case-insensitively");
  });

  test("login sets an HttpOnly cookie and never returns the password hash", async () => {
    await registerAndLogin("cookie_user");
    const c = client();
    const r = await c.post("/auth/login", { username: "cookie_user", password: "Passw0rdSecret" });
    assert.equal(r.status, 200);
    assert.match(r.setCookie, /accessToken=/);
    assert.match(r.setCookie, /HttpOnly/i);
    assert.match(r.setCookie, /SameSite=Lax/i);
    assert.equal(r.body.password, undefined);
    assert.equal(r.body.username, "cookie_user");
  });

  test("failed logins return the same message for unknown users and wrong passwords", async () => {
    await registerAndLogin("enum_user");
    const c = client();
    const unknown = await c.post("/auth/login", { username: "nobody_here", password: "Passw0rdSecret" });
    const wrong = await c.post("/auth/login", { username: "enum_user", password: "WrongPass123" });
    assert.equal(unknown.status, 401);
    assert.equal(wrong.status, 401);
    assert.equal(unknown.body.error, wrong.body.error);
  });

  test("/auth/me restores the session from the cookie and rejects missing or bad tokens", async () => {
    const { c, user } = await registerAndLogin("me_user");
    const ok = await c.get("/auth/me");
    assert.equal(ok.status, 200);
    assert.equal(ok.body.id, user.id);
    assert.equal(ok.body.password, undefined);

    const anon = client();
    assert.equal((await anon.get("/auth/me")).status, 401);

    const bad = await fetch(base + "/auth/me", { headers: { cookie: "accessToken=not.a.jwt" } });
    assert.equal(bad.status, 401);
  });

  test("logout clears the session cookie", async () => {
    const { c } = await registerAndLogin("logout_user");
    const out = await c.post("/auth/logout");
    assert.equal(out.status, 200);
    assert.match(out.setCookie, /accessToken=;/);
  });

  test("protected endpoints reject unauthenticated requests", async () => {
    const anon = client();
    assert.equal((await anon.get("/posts")).status, 401);
    assert.equal((await anon.get("/stories")).status, 401);
  });
});

describe("users", () => {
  test("public profile hides email and includes counts", async () => {
    const { c: a, user: alice } = await registerAndLogin("alice1");
    const { c: b, user: bob } = await registerAndLogin("bob1");
    await b.post("/relationships", { userId: alice.id });
    const r = await a.get(`/users/find/${bob.id}`);
    assert.equal(r.status, 200);
    assert.equal(r.body.email, undefined);
    assert.equal(r.body.password, undefined);
    assert.equal(r.body.followersCount, 0);
    const alice2 = await a.get(`/users/find/${alice.id}`);
    assert.equal(alice2.body.followersCount, 1);
    assert.equal(alice2.body.postsCount, 0);
  });

  test("invalid and unknown user ids return clear errors", async () => {
    const { c } = await registerAndLogin("carol1");
    assert.equal((await c.get("/users/find/abc")).status, 400);
    assert.equal((await c.get("/users/find/999999")).status, 404);
  });

  test("profile update is partial and validated", async () => {
    const { c } = await registerAndLogin("dave1");
    let r = await c.put("/users", { city: "Paris" });
    assert.equal(r.status, 200);
    assert.equal(r.body.city, "Paris");
    r = await c.put("/users", { name: "Dave Updated" });
    assert.equal(r.body.name, "Dave Updated");
    assert.equal(r.body.city, "Paris", "omitted fields are not cleared");

    assert.equal((await c.put("/users", { website: "javascript:alert(1)" })).status, 400);
    assert.equal((await c.put("/users", { email: "bad" })).status, 400);
    assert.equal((await c.put("/users", { profilePic: "../../etc/passwd" })).status, 400);
    assert.equal((await c.put("/users", { profilePic: "missing.png" })).status, 400);
    assert.equal((await c.put("/users", {})).status, 400);
  });

  test("suggestions and search exclude nothing unexpected and handle empty queries", async () => {
    const { c } = await registerAndLogin("erin1");
    assert.deepEqual((await c.get("/users/search?q=")).body, []);
    const s = await c.get("/users/suggestions");
    assert.equal(s.status, 200);
    assert.ok(Array.isArray(s.body));
    assert.ok(s.body.every((u) => u.email === undefined));
  });
});

describe("uploads", () => {
  test("accepts real PNG content and returns a random filename", async () => {
    const { c } = await registerAndLogin("up1");
    const r = await c.upload(helpers.PNG_BYTES, "../../evil.png");
    assert.equal(r.status, 201);
    assert.match(r.body.filename, /^[0-9a-f-]{36}\.png$/);
    assert.ok(fs.existsSync(`${config.uploadDir}/${r.body.filename}`));
  });

  test("rejects SVG and other non-image content even when labelled as an image", async () => {
    const { c } = await registerAndLogin("up2");
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"/>');
    const r = await c.upload(svg, "x.svg");
    assert.equal(r.status, 415);
    const html = await c.upload(Buffer.from("<html><script>x</script></html>"), "x.png");
    assert.equal(html.status, 415);
  });

  test("rejects files over the size limit", async () => {
    const { c } = await registerAndLogin("up3");
    const big = Buffer.alloc(5 * 1024 * 1024 + 1, 0xff);
    const r = await c.upload(big, "big.jpg");
    assert.equal(r.status, 413);
  });

  test("unauthenticated uploads are refused", async () => {
    const anon = client();
    const r = await anon.upload(helpers.PNG_BYTES);
    assert.equal(r.status, 401);
  });
});

describe("posts", () => {
  test("create, read, edit and delete own post", async () => {
    const { c } = await registerAndLogin("poster1");
    const created = await c.post("/posts", { desc: "Hello world" });
    assert.equal(created.status, 201);
    const id = created.body.id;
    assert.equal(created.body.likesCount, 0);

    const one = await c.get(`/posts/${id}`);
    assert.equal(one.body.desc, "Hello world");

    const edited = await c.put(`/posts/${id}`, { desc: "Edited text" });
    assert.equal(edited.status, 200);
    assert.equal(edited.body.desc, "Edited text");
    assert.ok(edited.body.updatedAt);

    assert.equal((await c.del(`/posts/${id}`)).status, 200);
    assert.equal((await c.get(`/posts/${id}`)).status, 404);
  });

  test("empty posts are rejected and text length is limited", async () => {
    const { c } = await registerAndLogin("poster2");
    assert.equal((await c.post("/posts", { desc: "   " })).status, 400);
    assert.equal((await c.post("/posts", { desc: "x".repeat(501) })).status, 400);
  });

  test("users cannot edit or delete other people's posts", async () => {
    const { c: owner } = await registerAndLogin("owner1");
    const { c: intruder } = await registerAndLogin("intruder1");
    const { body: post } = await owner.post("/posts", { desc: "mine" });
    assert.equal((await intruder.put(`/posts/${post.id}`, { desc: "hacked" })).status, 403);
    assert.equal((await intruder.del(`/posts/${post.id}`)).status, 403);
    assert.equal((await owner.get(`/posts/${post.id}`)).body.desc, "mine");
  });

  test("post with an image references an uploaded file", async () => {
    const { c } = await registerAndLogin("poster3");
    const up = await c.upload(helpers.PNG_BYTES);
    const p = await c.post("/posts", { desc: "pic", img: up.body.filename });
    assert.equal(p.status, 201);
    assert.equal(p.body.img, up.body.filename);
    const bad = await c.post("/posts", { desc: "pic", img: "nope.png" });
    assert.equal(bad.status, 400);
  });

  test("home feed is newest first, includes followed users, and paginates with a cursor", async () => {
    const { c: a, user: alice } = await registerAndLogin("feed_a");
    const { c: b, user: bob } = await registerAndLogin("feed_b");
    const { c: stranger } = await registerAndLogin("feed_stranger");
    await b.post("/relationships", { userId: alice.id });

    for (let i = 1; i <= 5; i++) await a.post("/posts", { desc: `alice ${i}` });
    await stranger.post("/posts", { desc: "not followed" });

    const page1 = await b.get("/posts?limit=2");
    assert.equal(page1.status, 200);
    assert.equal(page1.body.items.length, 2);
    assert.equal(page1.body.items[0].desc, "alice 5");
    assert.ok(page1.body.nextCursor);

    const page2 = await b.get(`/posts?limit=2&cursor=${encodeURIComponent(page1.body.nextCursor)}`);
    assert.equal(page2.body.items[0].desc, "alice 3");

    const page3 = await b.get(`/posts?limit=2&cursor=${encodeURIComponent(page2.body.nextCursor)}`);
    assert.equal(page3.body.items.length, 1);
    assert.equal(page3.body.nextCursor, null);

    const all = [...page1.body.items, ...page2.body.items, ...page3.body.items].map((p) => p.desc);
    assert.equal(new Set(all).size, all.length, "no duplicates across pages");
    assert.ok(!all.includes("not followed"));
    assert.equal(bob.id !== alice.id, true);
  });

  test("profile posts list only that user's posts and reject bad cursors", async () => {
    const { c, user } = await registerAndLogin("feed_profile");
    await c.post("/posts", { desc: "profile post" });
    const r = await c.get(`/posts?userId=${user.id}`);
    assert.ok(r.body.items.every((p) => p.userId === user.id));
    assert.equal((await c.get("/posts?cursor=garbage")).status, 400);
    assert.equal((await c.get("/posts?userId=abc")).status, 400);
  });

  test("media filter returns only posts with images and bio is saved and returned", async () => {
    const { c, user } = await registerAndLogin("media_user");
    await c.post("/posts", { desc: "text only" });
    const up = await c.upload(helpers.PNG_BYTES);
    await c.post("/posts", { desc: "with pic", img: up.body.filename });
    const media = await c.get(`/posts?userId=${user.id}&media=true`);
    assert.equal(media.body.items.length, 1);
    assert.equal(media.body.items[0].desc, "with pic");

    const upd = await c.put("/users", { bio: "Hello, I like cats." });
    assert.equal(upd.body.bio, "Hello, I like cats.");
    assert.equal((await c.put("/users", { bio: "x".repeat(161) })).status, 400);
  });

  test("liked-by-me and counts reflect the viewer", async () => {
    const { c: a } = await registerAndLogin("count_a");
    const { c: b } = await registerAndLogin("count_b");
    const { body: post } = await a.post("/posts", { desc: "likeable" });
    await b.post("/likes", { postId: post.id });
    await b.post("/likes", { postId: post.id });
    const asB = await b.get(`/posts/${post.id}`);
    const asA = await a.get(`/posts/${post.id}`);
    assert.equal(asB.body.likesCount, 1, "double like is idempotent");
    assert.equal(asB.body.likedByMe, true);
    assert.equal(asA.body.likedByMe, false);
  });
});

describe("comments", () => {
  test("add, list in order, and delete own comment with validation", async () => {
    const { c: a } = await registerAndLogin("cmt_a");
    const { c: b } = await registerAndLogin("cmt_b");
    const { body: post } = await a.post("/posts", { desc: "post" });

    assert.equal((await b.post("/comments", { postId: post.id, desc: "   " })).status, 400);
    assert.equal((await b.post("/comments", { postId: "abc", desc: "hi" })).status, 400);
    assert.equal((await b.post("/comments", { postId: 999999, desc: "hi" })).status, 404);

    const first = await b.post("/comments", { postId: post.id, desc: "first" });
    assert.equal(first.status, 201);
    assert.equal(first.body.name, "CMT_B");
    await a.post("/comments", { postId: post.id, desc: "second" });

    const list = await a.get(`/comments?postId=${post.id}`);
    assert.deepEqual(list.body.map((c) => c.desc), ["first", "second"]);

    assert.equal((await a.del(`/comments/${first.body.id}`)).status, 403, "cannot delete others' comments");
    assert.equal((await b.del(`/comments/${first.body.id}`)).status, 200);

    const counted = await a.get(`/posts/${post.id}`);
    assert.equal(counted.body.commentsCount, 1);
  });
});

describe("follows", () => {
  test("follow and unfollow, with self-follow and duplicates handled", async () => {
    const { c: a, user: alice } = await registerAndLogin("fol_a");
    const { user: bob } = await registerAndLogin("fol_b");

    assert.equal((await a.post("/relationships", { userId: alice.id })).status, 400);
    assert.equal((await a.post("/relationships", { userId: 999999 })).status, 404);

    assert.equal((await a.post("/relationships", { userId: bob.id })).status, 200);
    assert.equal((await a.post("/relationships", { userId: bob.id })).status, 200, "duplicate is harmless");

    const profile = await a.get(`/users/find/${bob.id}`);
    assert.equal(profile.body.isFollowing, true);
    assert.equal(profile.body.followersCount, 1);

    assert.equal((await a.del(`/relationships?userId=${bob.id}`)).status, 200);
    assert.equal((await a.get(`/users/find/${bob.id}`)).body.isFollowing, false);
  });
});

describe("stories", () => {
  test("create, view (recorded once, not for authors), and list viewers for owner only", async () => {
    const { c: owner } = await registerAndLogin("st_owner");
    const { c: fan, user: fanUser } = await registerAndLogin("st_fan");
    await fan.post("/relationships", { userId: (await owner.get("/auth/me")).body.id });

    const up = await owner.upload(helpers.PNG_BYTES);
    const created = await owner.post("/stories", { img: up.body.filename });
    assert.equal(created.status, 201);
    const storyId = created.body.id;

    const feed = await fan.get("/stories");
    assert.equal(feed.body.length, 1);
    assert.equal(feed.body[0].viewCount, null, "non-owners do not see view counts");

    assert.equal((await fan.post(`/stories/${storyId}/view`)).status, 200);
    assert.equal((await fan.post(`/stories/${storyId}/view`)).status, 200);
    assert.equal((await owner.post(`/stories/${storyId}/view`)).body.viewed, false, "owner views are not counted");

    const viewers = await owner.get(`/stories/${storyId}/viewers`);
    assert.equal(viewers.status, 200);
    assert.equal(viewers.body.length, 1);
    assert.equal(viewers.body[0].id, fanUser.id);

    assert.equal((await fan.get(`/stories/${storyId}/viewers`)).status, 403);
    assert.equal((await fan.del(`/stories/${storyId}`)).status, 403);
    assert.equal((await owner.del(`/stories/${storyId}`)).status, 200);
  });

  test("stories expire after 24 hours and are hidden and removed", async () => {
    const { c: owner, user } = await registerAndLogin("st_expire");
    const up = await owner.upload(helpers.PNG_BYTES);
    const { body: story } = await owner.post("/stories", { img: up.body.filename });

    await db.query(`UPDATE stories SET "createdAt" = NOW() - INTERVAL '25 hours' WHERE id = $1`, [story.id]);

    const feed = await owner.get("/stories");
    assert.ok(!feed.body.some((s) => s.id === story.id), "expired story is hidden");
    assert.equal((await owner.post(`/stories/${story.id}/view`)).status, 404);

    const removed = await deleteExpiredStories();
    assert.ok(removed >= 1);
    const { rowCount } = await db.query("SELECT 1 FROM stories WHERE id = $1", [story.id]);
    assert.equal(rowCount, 0);
    assert.ok(user.id);
  });
});

describe("likes", () => {
  test("liking a missing post returns 404 instead of a server error", async () => {
    const { c } = await registerAndLogin("lk_user");
    assert.equal((await c.post("/likes", { postId: 999999 })).status, 404);
    assert.equal((await c.post("/likes", { postId: "x" })).status, 400);
  });
});
