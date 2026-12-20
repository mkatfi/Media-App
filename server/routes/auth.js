import express from "express";
import { login, register, logout, me } from "../controllers/auth.js";
import { verifyToken } from "../middleware/auth.js";
import { authLimiter, registerLimiter } from "../middleware/rateLimit.js";

const router = express.Router();

router.post("/register", registerLimiter, register);
router.post("/login", authLimiter, login);
router.post("/logout", logout);
router.get("/me", verifyToken, me);

export default router;
