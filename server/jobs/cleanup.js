import fs from "fs/promises";
import path from "path";
import { db } from "../connect.js";
import { config } from "../config.js";
import { removeUploadIfUnused } from "../lib/uploads.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// Stories expire 24 hours after creation. Their rows and unused image files are removed here.
export async function deleteExpiredStories() {
  const { rows } = await db.query(
    `DELETE FROM stories WHERE "createdAt" < NOW() - INTERVAL '24 hours' RETURNING img`
  );
  for (const { img } of rows) {
    await removeUploadIfUnused(img).catch((err) => console.error("Story file cleanup:", err.message));
  }
  return rows.length;
}

// Removes uploads older than a day that no row references (for example, an image uploaded but never posted).
export async function deleteOrphanUploads() {
  let files;
  try {
    files = await fs.readdir(config.uploadDir);
  } catch (err) {
    if (err.code === "ENOENT") return 0;
    throw err;
  }
  const { rows } = await db.query(
    `SELECT "coverPic" AS f FROM users UNION SELECT "profilePic" FROM users
     UNION SELECT img FROM posts UNION SELECT img FROM stories`
  );
  const referenced = new Set(rows.map((r) => r.f).filter(Boolean));
  let removed = 0;
  for (const file of files) {
    if (referenced.has(file)) continue;
    const stat = await fs.stat(path.join(config.uploadDir, file)).catch(() => null);
    if (!stat || Date.now() - stat.mtimeMs < DAY) continue;
    await fs.unlink(path.join(config.uploadDir, file)).then(() => removed++, () => {});
  }
  return removed;
}

// Starts the periodic cleanup. Returns a stop function (used by tests).
export function startCleanupJobs() {
  const run = (name, fn) => () =>
    fn().catch((err) => console.error(`[cleanup:${name}]`, err.message));
  const storyTimer = setInterval(run("stories", deleteExpiredStories), 10 * 60 * 1000);
  const fileTimer = setInterval(run("uploads", deleteOrphanUploads), HOUR);
  storyTimer.unref();
  fileTimer.unref();
  return () => {
    clearInterval(storyTimer);
    clearInterval(fileTimer);
  };
}
