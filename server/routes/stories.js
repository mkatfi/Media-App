import express from "express";
import {
  getStories,
  addStory,
  deleteStory,
  viewStory,
  getStoryViewers,
} from "../controllers/story.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/", verifyToken, getStories);
router.post("/", verifyToken, addStory);
router.delete("/:id", verifyToken, deleteStory);
router.post("/:id/view", verifyToken, viewStory);
router.get("/:id/viewers", verifyToken, getStoryViewers);

export default router;
