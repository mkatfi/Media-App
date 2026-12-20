import multer from "multer";
import { HttpError } from "../lib/errors.js";

// Every error response has the same shape: { error: "message" }.
export const notFound = (req, res) => res.status(404).json({ error: "Route not found" });

// eslint-disable-next-line no-unused-vars
export const errorHandler = (err, req, res, next) => {
  if (res.headersSent) return next(err);
  if (err instanceof HttpError) return res.status(err.status).json({ error: err.message });
  if (err.type === "entity.parse.failed")
    return res.status(400).json({ error: "Malformed JSON body" });
  if (err.type === "entity.too.large")
    return res.status(413).json({ error: "Request body is too large" });
  if (err instanceof multer.MulterError) {
    const message =
      err.code === "LIMIT_FILE_SIZE" ? "File is too large (max 5 MB)" : "Invalid upload";
    return res.status(err.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: message });
  }
  console.error(err);
  return res.status(500).json({ error: "Something went wrong on the server" });
};
