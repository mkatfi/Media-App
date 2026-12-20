import { db } from "../connect.js";
import { HttpError, asyncHandler } from "../lib/errors.js";
import * as v from "../lib/validation.js";

// Follower ids of one user.
export const getRelationships = asyncHandler(async (req, res) => {
  const followedUserId = v.parseId(req.query.followedUserId, "user id");
  const { rows } = await db.query(
    `SELECT "followerUserId" FROM relationships WHERE "followedUserId" = $1`,
    [followedUserId]
  );
  return res.json(rows.map((r) => r.followerUserId));
});

export const addRelationship = asyncHandler(async (req, res) => {
  const userId = v.parseId(req.body.userId, "user id");
  if (userId === req.userId) throw new HttpError(400, "You cannot follow yourself");

  const { rows } = await db.query(`SELECT 1 FROM users WHERE id = $1`, [userId]);
  if (!rows.length) throw new HttpError(404, "User not found");

  await db.query(
    `INSERT INTO relationships ("followerUserId", "followedUserId") VALUES ($1, $2)
     ON CONFLICT DO NOTHING`,
    [req.userId, userId]
  );
  return res.json({ following: true });
});

export const deleteRelationship = asyncHandler(async (req, res) => {
  const userId = v.parseId(req.query.userId, "user id");
  await db.query(
    `DELETE FROM relationships WHERE "followerUserId" = $1 AND "followedUserId" = $2`,
    [req.userId, userId]
  );
  return res.json({ following: false });
});
