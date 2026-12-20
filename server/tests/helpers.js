// Test environment: a dedicated database (social_test) so real data is never touched.
import pg from "pg";

export const TEST_DB = process.env.TEST_DB_NAME || "social_test";

process.env.NODE_ENV = "test";
process.env.DB_NAME = TEST_DB;
process.env.DB_PASSWORD = process.env.DB_PASSWORD || process.env.TEST_DB_PASSWORD || "postgres";
process.env.DB_HOST = process.env.DB_HOST || "localhost";
process.env.JWT_SECRET = "test-secret-that-is-long-enough-0123456789";
process.env.UPLOAD_DIR = process.env.UPLOAD_DIR || "/tmp/media-app-test-uploads";
process.env.AUTH_RATE_LIMIT = "1000";
process.env.REGISTER_RATE_LIMIT = "100000";
process.env.API_RATE_LIMIT = "100000";

export async function ensureTestDatabase() {
  const admin = new pg.Client({
    host: process.env.DB_HOST,
    user: process.env.DB_USER || "postgres",
    password: process.env.DB_PASSWORD,
    database: "postgres",
  });
  await admin.connect();
  const { rowCount } = await admin.query("SELECT 1 FROM pg_database WHERE datname = $1", [TEST_DB]);
  if (!rowCount) await admin.query(`CREATE DATABASE "${TEST_DB}"`);
  await admin.end();
}

export async function resetDatabase(db) {
  await db.query(
    `TRUNCATE story_views, stories, likes, comments, posts, relationships, users RESTART IDENTITY CASCADE`
  );
}

// Minimal valid PNG (1x1) for upload tests.
export const PNG_BYTES = Buffer.from(
  "89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d49444154789c63f8cfc0f01f0005000201a5f7f1d20000000049454e44ae426082",
  "hex"
);
