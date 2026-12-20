import express from "express";
import { verifyToken } from "../middleware/auth.js";
import { uploadSingle, saveImage } from "../lib/uploads.js";
import { HttpError, asyncHandler } from "../lib/errors.js";

const router = express.Router();

// POST /api/upload (multipart field "file") -> { filename }
router.post(
  "/",
  verifyToken,
  uploadSingle,
  asyncHandler(async (req, res) => {
    if (!req.file) throw new HttpError(400, "No file uploaded");
    const filename = await saveImage(req.file.buffer);
    return res.status(201).json({ filename });
  })
);

export default router;
