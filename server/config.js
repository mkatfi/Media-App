import crypto from "crypto";
import path from "path";
import { fileURLToPath } from "url";

const env = process.env;
const isProd = env.NODE_ENV === "production";
const here = path.dirname(fileURLToPath(import.meta.url));

// A secret is "weak" when it is missing, too short, or still the placeholder from .env.example.
const isWeakSecret = (s) => !s || s.length < 32 || /^change_me/i.test(s);

let jwtSecret = env.JWT_SECRET;
if (isWeakSecret(jwtSecret)) {
  if (isProd) {
    throw new Error(
      "JWT_SECRET must be a random string of at least 32 characters in production. Set it in .env (see .env.example)."
    );
  }
  console.warn(
    "[config] JWT_SECRET is missing or weak. Using a temporary random secret; sessions reset on restart."
  );
  jwtSecret = crypto.randomBytes(48).toString("hex");
}

if (!env.DB_PASSWORD) throw new Error("DB_PASSWORD is required (see .env.example)");

export const config = {
  isProd,
  port: Number(env.PORT) || 8800,
  db: {
    host: env.DB_HOST || "localhost",
    port: Number(env.DB_PORT) || 5432,
    user: env.DB_USER || "postgres",
    password: env.DB_PASSWORD,
    database: env.DB_NAME || "social",
  },
  jwtSecret,
  jwtExpiresIn: "7d",
  cookieName: "accessToken",
  // Secure cookies are on by default in production; set COOKIE_SECURE=false only for plain-http testing.
  cookieSecure: env.COOKIE_SECURE ? env.COOKIE_SECURE === "true" : isProd,
  clientUrls: (env.CLIENT_URL || "http://localhost:3000")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
  uploadDir: path.resolve(env.UPLOAD_DIR || path.join(here, "..", "client", "public", "upload")),
  trustProxy: env.TRUST_PROXY === "true",
  rateLimit: {
    authMax: Number(env.AUTH_RATE_LIMIT) || 10, // login attempts per 15 minutes per IP
    registerMax: Number(env.REGISTER_RATE_LIMIT) || 20, // new accounts per hour per IP
    apiMax: Number(env.API_RATE_LIMIT) || 600, // all API requests per minute per IP
  },
};
