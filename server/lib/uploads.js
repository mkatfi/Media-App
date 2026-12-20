import crypto from "crypto";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";
import multer from "multer";
import { config } from "../config.js";
import { db } from "../connect.js";
import { HttpError } from "./errors.js";

export const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;
const NAME_RE = /^[A-Za-z0-9][A-Za-z0-9_.-]{0,199}$/;

// Files stay in memory until they pass the content check, so nothing invalid touches the disk.
export const uploadSingle = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: MAX_UPLOAD_BYTES, files: 1 },
}).single("file");

// Identify the real image format from its leading bytes. The browser-supplied MIME type is ignored,
// and SVG is rejected on purpose: an SVG can carry script that runs when served from our origin.
export function sniffImage(buf) {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])))
    return "png";
  const head = buf.subarray(0, 6).toString("ascii");
  if (head === "GIF87a" || head === "GIF89a") return "gif";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP")
    return "webp";
  return null;
}

// Writes the image under a random name (never the client's filename) and returns that name.
export async function saveImage(buffer) {
  const ext = sniffImage(buffer);
  if (!ext) throw new HttpError(415, "Unsupported file. Upload a JPEG, PNG, GIF or WebP image.");
  const filename = `${crypto.randomUUID()}.${ext}`;
  await fsp.mkdir(config.uploadDir, { recursive: true });
  await fsp.writeFile(path.join(config.uploadDir, filename), buffer, { flag: "wx" });
  return filename;
}

// Accepts an optional upload name; null or empty means "no image".
export function optionalUpload(value) {
  if (value === undefined || value === null || value === "") return null;
  return assertUploadExists(value);
}

// Only names of files that exist in the upload directory are accepted. This blocks arbitrary
// strings and path traversal in image fields.
export function assertUploadExists(name) {
  if (typeof name !== "string" || !NAME_RE.test(name) || !fs.existsSync(uploadPath(name)))
    throw new HttpError(400, "Uploaded image not found. Please upload it again.");
  return name;
}

export function uploadPath(name) {
  return path.join(config.uploadDir, path.basename(name));
}

export async function isUploadReferenced(name) {
  const { rows } = await db.query(
    `SELECT 1 FROM users WHERE "coverPic" = $1 OR "profilePic" = $1
     UNION ALL SELECT 1 FROM posts WHERE img = $1
     UNION ALL SELECT 1 FROM stories WHERE img = $1
     LIMIT 1`,
    [name]
  );
  return rows.length > 0;
}

// Deletes a file only when no row still references it. Callers log failures instead of failing the request.
export async function removeUploadIfUnused(name) {
  if (!name || !NAME_RE.test(name)) return;
  if (await isUploadReferenced(name)) return;
  await fsp.unlink(uploadPath(name)).catch((err) => {
    if (err.code !== "ENOENT") throw err;
  });
}
