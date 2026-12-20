import { db } from "../connect.js";
import { HttpError, asyncHandler } from "../lib/errors.js";
import * as v from "../lib/validation.js";
import { assertUploadExists, removeUploadIfUnused } from "../lib/uploads.js";

// A story is visible for 24 hours, and only to its author and the author's followers.
// $1 is the viewing user.
const VISIBLE = `s."createdAt" > NOW() - INTERVAL '24 hours'
  AND (s."userId" = $1 OR s."userId" IN (SELECT "followedUserId" FROM relationships WHERE "followerUserId" = $1))`;

export const getStories = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT s.id, s.img, s."userId", s."createdAt", u.name, u.username, u."profilePic",
            EXISTS (SELECT 1 FROM story_views sv WHERE sv."storyId" = s.id AND sv."viewerId" = $1) AS "viewedByMe",
            CASE WHEN s."userId" = $1
                 THEN (SELECT COUNT(*)::int FROM story_views sv WHERE sv."storyId" = s.id)
            END AS "viewCount"
       FROM stories s JOIN users u ON u.id = s."userId"
      WHERE ${VISIBLE}
      ORDER BY s."createdAt" DESC, s.id DESC
      LIMIT 100`,
    [req.userId]
  );
  return res.json(rows);
});

export const addStory = asyncHandler(async (req, res) => {
  const img = assertUploadExists(req.body.img);
  const { rows } = await db.query(
    `INSERT INTO stories (img, "userId") VALUES ($1, $2) RETURNING id, img, "userId", "createdAt"`,
    [img, req.userId]
  );
  return res.status(201).json({ ...rows[0], name: null, viewCount: 0, viewedByMe: false });
});

export const deleteStory = asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id, "story id");
  const { rows } = await db.query(`SELECT "userId", img FROM stories WHERE id = $1`, [id]);
  if (!rows.length) throw new HttpError(404, "Story not found");
  if (rows[0].userId !== req.userId) throw new HttpError(403, "You can only delete your own stories");

  await db.query(`DELETE FROM stories WHERE id = $1 AND "userId" = $2`, [id, req.userId]);
  await removeUploadIfUnused(rows[0].img).catch((err) =>
    console.error("Could not remove story image:", err.message)
  );
  return res.json({ message: "Story deleted" });
});

// Records that the current user has seen a story. Authors do not count their own views.
export const viewStory = asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id, "story id");
  const { rows } = await db.query(
    `SELECT s."userId" FROM stories s WHERE s.id = $2 AND ${VISIBLE}`,
    [req.userId, id]
  );
  if (!rows.length) throw new HttpError(404, "Story not found or expired");
  if (rows[0].userId !== req.userId) {
    await db.query(
      `INSERT INTO story_views ("storyId", "viewerId") VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [id, req.userId]
    );
  }
  return res.json({ viewed: rows[0].userId !== req.userId });
});

// Only the author sees who viewed a story.
export const getStoryViewers = asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.id, "story id");
  const { rows: story } = await db.query(`SELECT "userId" FROM stories WHERE id = $1`, [id]);
  if (!story.length) throw new HttpError(404, "Story not found");
  if (story[0].userId !== req.userId) throw new HttpError(403, "Only the author can see who viewed a story");

  const { rows } = await db.query(
    `SELECT u.id, u.name, u.username, u."profilePic", sv."viewedAt"
       FROM story_views sv JOIN users u ON u.id = sv."viewerId"
      WHERE sv."storyId" = $1
      ORDER BY sv."viewedAt" DESC`,
    [id]
  );
  return res.json(rows);
});
