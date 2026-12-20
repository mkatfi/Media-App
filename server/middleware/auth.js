import jwt from "jsonwebtoken";
import { config } from "../config.js";
import { HttpError } from "../lib/errors.js";

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

// Session cookie: HttpOnly so scripts (and any XSS) cannot read the token.
export const sessionCookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax",
  secure: config.cookieSecure,
  path: "/",
  maxAge: SEVEN_DAYS_MS,
});

export const clearSessionCookieOptions = () => {
  const { maxAge, ...rest } = sessionCookieOptions();
  return rest;
};

export const issueSessionToken = (userId) =>
  jwt.sign({ id: userId }, config.jwtSecret, {
    algorithm: "HS256",
    expiresIn: config.jwtExpiresIn,
  });

// Sets req.userId for an authenticated request; otherwise responds 401.
export const verifyToken = (req, res, next) => {
  const token = req.cookies?.[config.cookieName];
  if (!token) return next(new HttpError(401, "Not logged in"));
  try {
    const payload = jwt.verify(token, config.jwtSecret, { algorithms: ["HS256"] });
    req.userId = Number(payload.id);
    return next();
  } catch {
    return next(new HttpError(401, "Your session has expired. Please log in again."));
  }
};
