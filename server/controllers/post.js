import { db } from "../connect.js";
import { HttpError, asyncHandler } from "../lib/errors.js";
import * as v from "../lib/validation.js";
import { optionalUpload, removeUploadIfUnused } from "../lib/uploads.js";

// One post row with author info and counts. $1 is always the viewing user.
const POST_SELECT = `
  SELECT p.id, p."desc", p.img, p."userId", p."createdAt", p."updatedAt",
         p."createdAt"::text AS "_ts",
         u.name, u.username, u."profilePic",
         (SELECT COUNT(*)::int FROM likes l WHERE l."postId" = p.id) AS "likesCount",
         (SELECT COUNT(*)::int FROM comments c WHERE c."postId" = p.id) AS "commentsCount",
         EXISTS (SELECT 1 FROM likes l WHERE l."postId" = p.id AND l."userId" = $1) AS "likedByMe"
    FROM posts p JOIN users u ON u.id = p."userId"`;

// Keyset cursor on (createdAt, id). Exact even when two posts share a timestamp.
const encodeCursor = (ts, id) => Buffer.from(JSON.stringify({ t: ts, i: id })).toString("base64url");
const decodeCursor = (raw) => {
  if (!raw) return null;
  try {
    const c = JSON.parse(Buffer.from(String(raw), "base64url").toString());
    if (typeof c.t === "string" && Number.isInteger(c.i)) return c;
  } catch {
    /* fall through */
  }
  throw new HttpError(400, "Invalid cursor");
};

// Runs a paged post query and returns { items, nextCursor }.
const pagePosts = async (viewerId, where, params, query, { mediaOnly = false } = {}) => {
  const limit = v.pageLimit(query.limit, 10, 50);
  const cursor = decodeCursor(query.cursor);
  const args = [viewerId, ...params];
  let cursorClause = "";
  if (cursor) {
    args.push(cursor.t, cursor.i);
    cursorClause = `AND (p."createdAt", p.id) < ($${args.length - 1}::timestamptz, $${args.length}::int)`;
  }
  args.push(limit + 1);

  const { rows } = await db.query(
    `${POST_SELECT}
      WHERE ${where} ${cursorClause} ${mediaOnly ? `AND p.img IS NOT NULL` : ""}
      ORDER BY p."createdAt" DESC, p.id DESC
      LIMIT $${args.length}`,
    args
  );

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  const nextCursor = hasMore ? encodeCursor(page[page.length - 1]._ts, page[page.length - 1].id) : null;
  return { items: page.map(stripInternal), nextCursor };
};

const stripInternal = ({ _ts, ...post }) => post;

// Home feed: my posts + posts of people I follow. Profile: posts of one user.
export const getPosts = asyncHandler(async (req, res) => {
  if (req.query.userId !== undefined) {
    const userId = v.parseId(req.query.userId, "user id");
    const mediaOnly = req.query.media === "true";
    return res.json(await pagePosts(req.userId, `p."userId" = $2`, [userId], req.query, { mediaOnly }));
  }
  return res.json(
    await pagePosts(
      req.userId,
      `(p."userId" = $1 OR p."userId" IN (SELECT "followedUserId" FROM relationships WHERE "followerUserId" = $1))`,
      [],
      req.query
    )
  );
});

export const getPost = asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id, "post id");
  const { rows } = await db.query(`${POST_SELECT} WHERE p.id = $2`, [req.userId, id]);
  if (!rows.length) throw new HttpError(404, "Post not found");
  return res.json(stripInternal(rows[0]));
});

export const addPost = asyncHandler(async (req, res) => {
  const desc = v.text(req.body.desc, "Post", { min: 0, max: 500 });
  const img = optionalUpload(req.body.img);
  if (!desc && !img) throw new HttpError(400, "Write something or add an image to post");

  const { rows } = await db.query(
    `INSERT INTO posts ("desc", img, "userId") VALUES ($1, $2, $3) RETURNING id`,
    [desc, img, req.userId]
  );
  const { rows: created } = await db.query(`${POST_SELECT} WHERE p.id = $2`, [req.userId, rows[0].id]);
  return res.status(201).json(stripInternal(created[0]));
});

// Only the author may edit. The post text can change; the image stays as it is.
export const updatePost = asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id, "post id");
  const { rows } = await db.query(`SELECT "userId", img FROM posts WHERE id = $1`, [id]);
  if (!rows.length) throw new HttpError(404, "Post not found");
  if (rows[0].userId !== req.userId) throw new HttpError(403, "You can only edit your own posts");

  const desc = v.text(req.body.desc, "Post", { min: 0, max: 500 });
  if (!desc && !rows[0].img) throw new HttpError(400, "A post needs text or an image");

  await db.query(`UPDATE posts SET "desc" = $1, "updatedAt" = NOW() WHERE id = $2 AND "userId" = $3`, [
    desc,
    id,
    req.userId,
  ]);
  const { rows: updated } = await db.query(`${POST_SELECT} WHERE p.id = $2`, [req.userId, id]);
  return res.json(stripInternal(updated[0]));
});

export const deletePost = asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id, "post id");
  const { rows } = await db.query(`SELECT "userId", img FROM posts WHERE id = $1`, [id]);
  if (!rows.length) throw new HttpError(404, "Post not found");
  if (rows[0].userId !== req.userId) throw new HttpError(403, "You can only delete your own posts");

  await db.query(`DELETE FROM posts WHERE id = $1 AND "userId" = $2`, [id, req.userId]);
  await removeUploadIfUnused(rows[0].img).catch((err) =>
    console.error("Could not remove post image:", err.message)
  );
  return res.json({ message: "Post deleted" });
});
