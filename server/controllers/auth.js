import bcrypt from "bcryptjs";
import { db } from "../connect.js";
import { config } from "../config.js";
import { HttpError, asyncHandler } from "../lib/errors.js";
import * as v from "../lib/validation.js";
import { issueSessionToken, sessionCookieOptions, clearSessionCookieOptions } from "../middleware/auth.js";

// Columns a user may see about themselves. The password hash is never selected.
const SELF_COLUMNS = `id, username, email, name, "coverPic", "profilePic", city, website, bio`;

// Hash compared when the username does not exist, so login takes the same time either way.
const DUMMY_HASH = bcrypt.hashSync("not-a-real-password", 10);

export const getSelf = async (userId) => {
  const { rows } = await db.query(`SELECT ${SELF_COLUMNS} FROM users WHERE id = $1`, [userId]);
  return rows[0] || null;
};

export const register = asyncHandler(async (req, res) => {
  const username = v.username(req.body.username);
  const email = v.email(req.body.email);
  const password = v.password(req.body.password);
  const name = v.text(req.body.name, "Name", { max: 45 });

  const taken = await db.query("SELECT 1 FROM users WHERE lower(username) = lower($1)", [username]);
  if (taken.rowCount) throw new HttpError(409, "That username is already taken");

  const hash = await bcrypt.hash(password, 10);
  try {
    await db.query(
      `INSERT INTO users (username, email, password, name) VALUES ($1, $2, $3, $4)`,
      [username, email, hash, name]
    );
  } catch (err) {
    // Two requests can pass the check above at the same time; the UNIQUE constraint decides.
    if (err.code === "23505") throw new HttpError(409, "That username is already taken");
    throw err;
  }
  return res.status(201).json({ message: "Account created. You can log in now." });
});

export const login = asyncHandler(async (req, res) => {
  const username = typeof req.body.username === "string" ? req.body.username.trim() : "";
  const password = typeof req.body.password === "string" ? req.body.password : "";
  if (!username || !password) throw new HttpError(400, "Username and password are required");

  const { rows } = await db.query("SELECT id, password FROM users WHERE username = $1", [username]);
  const ok = await bcrypt.compare(password, rows[0]?.password ?? DUMMY_HASH);
  // Same message for unknown user and wrong password, so usernames cannot be discovered.
  if (!rows[0] || !ok) throw new HttpError(401, "Invalid username or password");

  const user = await getSelf(rows[0].id);
  res.cookie(config.cookieName, issueSessionToken(user.id), sessionCookieOptions());
  return res.json(user);
});

export const me = asyncHandler(async (req, res) => {
  const user = await getSelf(req.userId);
  if (!user) throw new HttpError(401, "Your session has expired. Please log in again.");
  return res.json(user);
});

export const logout = (req, res) => {
  res.clearCookie(config.cookieName, clearSessionCookieOptions());
  return res.json({ message: "You have been logged out." });
};
