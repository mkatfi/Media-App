import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import path from "path";
import { fileURLToPath } from "url";
import { config } from "./config.js";
import { db } from "./connect.js";
import { runMigrations } from "./db/migrate.js";
import { notFound, errorHandler } from "./middleware/errorHandler.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { startCleanupJobs } from "./jobs/cleanup.js";
import authRoutes from "./routes/auth.js";
import userRoutes from "./routes/users.js";
import postRoutes from "./routes/posts.js";
import commentRoutes from "./routes/comments.js";
import likeRoutes from "./routes/likes.js";
import relationshipRoutes from "./routes/relationships.js";
import storyRoutes from "./routes/stories.js";
import uploadRoutes from "./routes/upload.js";

export function createApp() {
  const app = express();
  app.disable("x-powered-by");
  if (config.trustProxy) app.set("trust proxy", 1);

  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    next();
  });
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(
    cors({
      origin: config.clientUrls,
      credentials: true, // required so the browser sends the HttpOnly session cookie
    })
  );

  app.get("/api/health", async (req, res) => {
    try {
      await db.query("SELECT 1");
      res.json({ status: "ok" });
    } catch {
      res.status(503).json({ error: "Database unavailable" });
    }
  });

  app.use("/api", apiLimiter);
  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/posts", postRoutes);
  app.use("/api/comments", commentRoutes);
  app.use("/api/likes", likeRoutes);
  app.use("/api/relationships", relationshipRoutes);
  app.use("/api/stories", storyRoutes);
  app.use("/api/upload", uploadRoutes);

  app.use("/api", notFound);
  app.use(errorHandler);
  return app;
}

export async function startServer() {
  await runMigrations();
  const app = createApp();
  const server = app.listen(config.port, () => {
    console.log(`API listening on port ${config.port}`);
  });
  startCleanupJobs();
  return server;
}

// Start only when run directly (node index.js), not when imported by tests.
const isMain = process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  startServer().catch((err) => {
    console.error("Failed to start:", err.message);
    process.exit(1);
  });
}
