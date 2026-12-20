import { db } from "../connect.js";
import { HttpError, asyncHandler } from "../lib/errors.js";
import * as v from "../lib/validation.js";

const COMMENT_SELECT = `
  SELECT c.id, c."desc", c."userId", c."postId", c."createdAt",
         u.name, u.username, u."profilePic"
    FROM comments c JOIN users u ON u.id = c."userId"`;

// Oldest first, so the thread reads top to bottom.
export const getComments = asyncHandler(async (req, res) => {
  const postId = v.parseId(req.query.postId, "post id");
  const { rows } = await db.query(
    `${COMMENT_SELECT} WHERE c."postId" = $1 ORDER BY c."createdAt" ASC, c.id ASC`,
    [postId]
  );
  return res.json(rows);
});

// Insert and existence check run in one statement, so a comment cannot attach to a deleted post.
export const addComment = asyncHandler(async (req, res) => {
  const postId = v.parseId(req.body.postId, "post id");
  const desc = v.text(req.body.desc, "Comment", { max: 500 });

  const { rows } = await db.query(
    `INSERT INTO comments ("desc", "userId", "postId")
     SELECT $1, $2, p.id FROM posts p WHERE p.id = $3
     RETURNING id`,
    [desc, req.userId, postId]
  );
  if (!rows.length) throw new HttpError(404, "Post not found");

  const { rows: created } = await db.query(`${COMMENT_SELECT} WHERE c.id = $1`, [rows[0].id]);
  return res.status(201).json(created[0]);
});

export const deleteComment = asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id, "comment id");
  const { rows } = await db.query(`SELECT "userId" FROM comments WHERE id = $1`, [id]);
  if (!rows.length) throw new HttpError(404, "Comment not found");
  if (rows[0].userId !== req.userId) throw new HttpError(403, "You can only delete your own comments");
  await db.query(`DELETE FROM comments WHERE id = $1 AND "userId" = $2`, [id, req.userId]);
  return res.json({ message: "Comment deleted" });
});
