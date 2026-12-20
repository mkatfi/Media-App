import { db } from "../connect.js";
import { HttpError, asyncHandler } from "../lib/errors.js";
import * as v from "../lib/validation.js";
import { assertUploadExists, optionalUpload, removeUploadIfUnused } from "../lib/uploads.js";
import { getSelf } from "./auth.js";

// Public profile: never includes email or password.
export const getUser = asyncHandler(async (req, res) => {
  const id = v.parseId(req.params.userId, "user id");
  const { rows } = await db.query(
    `SELECT u.id, u.username, u.name, u."coverPic", u."profilePic", u.city, u.website, u.bio,
            (SELECT COUNT(*)::int FROM posts p WHERE p."userId" = u.id) AS "postsCount",
            (SELECT COUNT(*)::int FROM relationships r WHERE r."followedUserId" = u.id) AS "followersCount",
            (SELECT COUNT(*)::int FROM relationships r WHERE r."followerUserId" = u.id) AS "followingCount",
            EXISTS (SELECT 1 FROM relationships r
                     WHERE r."followerUserId" = $2 AND r."followedUserId" = u.id) AS "isFollowing"
       FROM users u WHERE u.id = $1`,
    [id, req.userId]
  );
  if (!rows.length) throw new HttpError(404, "User not found");
  return res.json(rows[0]);
});

// Partial update: only fields present in the body change.
export const updateUser = asyncHandler(async (req, res) => {
  const body = req.body || {};
  const has = (key) => Object.prototype.hasOwnProperty.call(body, key);
  const updates = {};

  if (has("name")) updates.name = v.text(body.name, "Name", { max: 45 });
  if (has("city")) updates.city = v.optionalText(body.city, "City", 45);
  if (has("website")) updates.website = v.website(body.website);
  if (has("bio")) updates.bio = v.optionalText(body.bio, "Bio", 160);
  if (has("email")) updates.email = v.email(body.email);
  if (has("coverPic")) updates.coverPic = optionalUpload(body.coverPic);
  if (has("profilePic")) updates.profilePic = optionalUpload(body.profilePic);

  const columns = Object.keys(updates);
  if (!columns.length) throw new HttpError(400, "Nothing to update");

  const before = await getSelf(req.userId);
  if (!before) throw new HttpError(401, "Your session has expired. Please log in again.");

  // Column names come from the whitelist above, never from the request.
  const setClause = columns.map((c, i) => `"${c}" = $${i + 1}`).join(", ");
  await db.query(`UPDATE users SET ${setClause} WHERE id = $${columns.length + 1}`, [
    ...columns.map((c) => updates[c]),
    req.userId,
  ]);

  // Remove replaced images that nothing else uses.
  for (const field of ["coverPic", "profilePic"]) {
    if (columns.includes(field) && before[field] && before[field] !== updates[field]) {
      await removeUploadIfUnused(before[field]).catch((err) =>
        console.error(`Could not remove old ${field}:`, err.message)
      );
    }
  }

  return res.json(await getSelf(req.userId));
});

// Users the current user does not follow yet.
export const getSuggestions = asyncHandler(async (req, res) => {
  const { rows } = await db.query(
    `SELECT id, name, username, "profilePic" FROM users
      WHERE id <> $1
        AND id NOT IN (SELECT "followedUserId" FROM relationships WHERE "followerUserId" = $1)
      ORDER BY RANDOM() LIMIT 5`,
    [req.userId]
  );
  return res.json(rows);
});

// Navbar search by name or username.
export const searchUsers = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === "string" ? req.query.q.trim() : "";
  if (!q) return res.json([]);
  if (q.length > 50) throw new HttpError(400, "Search text is too long");
  const { rows } = await db.query(
    `SELECT id, name, username, "profilePic" FROM users
      WHERE name ILIKE $1 OR username ILIKE $1
      ORDER BY name LIMIT 8`,
    [`%${q.replace(/[\\%_]/g, "\\$&")}%`]
  );
  return res.json(rows);
});
