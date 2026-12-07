import { RequestHandler } from "express";
import jwt from "jsonwebtoken";
import { publicProfile, User } from "../models/User";
import { readSessionCookie } from "../modules/auth/auth.cookie";

function tokenSubject(token: string | undefined, secret: string) {
  if (!token) return null;
  try {
    const claims = jwt.verify(token, secret, { algorithms: ["HS256"] });
    if (typeof claims === "string" || typeof claims.exp !== "number") return null;
    if (typeof claims.sub === "string" && /^[a-f\d]{24}$/i.test(claims.sub)) return claims.sub;
  } catch {
    // Signature, format, and expiry failures all require a new login.
  }
  return null;
}

export function authenticate(secret: string): RequestHandler {
  return async (req, res, next) => {
    const id = tokenSubject(readSessionCookie(req.get("cookie")), secret);
    const user = id ? await User.findOne({ _id: id, status: "active" }) : null;
    if (!user) {
      res.status(401).json({ message: "Unauthorized" });
      return;
    }
    res.locals.user = publicProfile(user);
    next();
  };
}
