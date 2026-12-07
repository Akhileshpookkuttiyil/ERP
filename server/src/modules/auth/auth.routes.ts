import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { activate, login, me } from "./auth.controller";
import { cookieOptions, sessionCookie } from "./auth.cookie";

export function authRoutes(secret: string, origin: string) {
  const router = Router();
  const options = cookieOptions(origin);
  router.post("/activate", activate);
  router.post("/login", (req, res) => login(req, res, secret, options));
  router.post("/logout", (_req, res) => {
    res.clearCookie(sessionCookie, options).sendStatus(204);
  });
  router.get("/me", authenticate(secret), me);
  return router;
}
