import pg from "pg";
import { config } from "./config.js";

export const db = new pg.Pool({
  ...config.db,
  max: 10,
  idleTimeoutMillis: 30000,
});

db.on("error", (err) => console.error("Unexpected DB error:", err.message));
