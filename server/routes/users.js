import express from "express";
import { getUser, updateUser, getSuggestions, searchUsers } from "../controllers/user.js";
import { verifyToken } from "../middleware/auth.js";

const router = express.Router();

router.get("/suggestions", verifyToken, getSuggestions);
router.get("/search", verifyToken, searchUsers);
router.get("/find/:userId", verifyToken, getUser);
router.put("/", verifyToken, updateUser);

export default router;
