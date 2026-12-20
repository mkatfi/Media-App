import express from "express";
import { getComments, addComment, deleteComment } from "../controllers/comment.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/", verifyToken, getComments);
router.post("/", verifyToken, addComment);
router.delete("/:id", verifyToken, deleteComment);

export default router;
