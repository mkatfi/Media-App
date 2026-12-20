import rateLimit from "express-rate-limit";
import { config } from "../config.js";

const tooMany = (message) => ({ error: message });

// Brute-force protection for login: counts failed AND successful attempts per IP.
export const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: config.rateLimit.authMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany("Too many attempts. Please wait 15 minutes and try again."),
});

export const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: config.rateLimit.registerMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany("Too many accounts created from this network. Try again later."),
});

export const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: config.rateLimit.apiMax,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: tooMany("Too many requests. Please slow down."),
});
