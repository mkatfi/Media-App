import { HttpError } from "./errors.js";

const bad = (message) => new HttpError(400, message);
const asString = (value) => (typeof value === "string" ? value.trim() : "");

// Positive integer id from a number or a digit-only string (route params and query strings).
export function parseId(value, label = "id") {
  const n =
    typeof value === "number"
      ? value
      : typeof value === "string" && /^\d+$/.test(value)
      ? Number(value)
      : NaN;
  if (!Number.isSafeInteger(n) || n <= 0) throw bad(`Invalid ${label}`);
  return n;
}

export function text(value, label, { min = 1, max } = {}) {
  const s = asString(value);
  if (s.length < min) throw bad(min > 0 ? `${label} is required` : `${label} is invalid`);
  if (max && s.length > max) throw bad(`${label} must be at most ${max} characters`);
  return s;
}

export function optionalText(value, label, max) {
  const s = asString(value);
  if (!s) return null;
  if (s.length > max) throw bad(`${label} must be at most ${max} characters`);
  return s;
}

export function username(value) {
  const s = asString(value);
  if (!/^[A-Za-z0-9_.]{3,30}$/.test(s))
    throw bad("Username must be 3–30 characters: letters, numbers, dots or underscores");
  return s;
}

export function email(value) {
  const s = asString(value);
  if (s.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s))
    throw bad("Please enter a valid email address");
  return s;
}

export function password(value) {
  if (typeof value !== "string" || !value) throw bad("Password is required");
  if (value.length < 8 || Buffer.byteLength(value) > 72)
    throw bad("Password must be between 8 and 72 characters");
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value))
    throw bad("Password must include at least one letter and one number");
  return value;
}

export function website(value) {
  const s = asString(value);
  if (!s) return null;
  if (s.length > 100) throw bad("Website must be at most 100 characters");
  let url;
  try {
    url = new URL(s);
  } catch {
    throw bad("Website must be a full URL starting with http:// or https://");
  }
  if (url.protocol !== "http:" && url.protocol !== "https:")
    throw bad("Website must start with http:// or https://");
  return s;
}

// Page size from the query string, clamped to [1, max].
export function pageLimit(value, fallback = 10, max = 50) {
  if (value === undefined) return fallback;
  const n = Number(value);
  if (!Number.isInteger(n) || n < 1) throw bad("Invalid limit");
  return Math.min(n, max);
}
