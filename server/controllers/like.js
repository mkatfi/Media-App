import { db } from "../connect.js";
import { HttpError, asyncHandler } from "../lib/errors.js";
import * as v from "../lib/validation.js";

export const getLikes = asyncHandler(async (req, res) => {
  const postId = v.parseId(req.query.postId, "post id");
  const { rows } = await db.query(`SELECT "userId" FROM likes WHERE "postId" = $1`, [postId]);
  return res.json(rows.map((r) => r.userId));
});

// Liking is idempotent: liking twice leaves a single like.
export const addLike = asyncHandler(async (req, res) => {
  const postId = v.parseId(req.body.postId, "post id");
  const { rows } = await db.query(`SELECT 1 FROM posts WHERE id = $1`, [postId]);
  if (!rows.length) throw new HttpError(404, "Post not found");
  await db.query(
    `INSERT INTO likes ("userId", "postId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
    [req.userId, postId]
  );
  return res.json({ liked: true });
});

export const deleteLike = asyncHandler(async (req, res) => {
  const postId = v.parseId(req.query.postId, "post id");
  await db.query(`DELETE FROM likes WHERE "userId" = $1 AND "postId" = $2`, [req.userId, postId]);
  return res.json({ liked: false });
});
