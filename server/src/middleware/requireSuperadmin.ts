import { NextFunction, Request, Response } from "express";
import { PublicProfile } from "../models/User";

export function requireSuperadmin(_req: Request, res: Response<unknown, { user: PublicProfile }>, next: NextFunction) {
  if (res.locals.user.role !== "superadmin") {
    res.status(403).json({ message: "Superadmin access required" });
    return;
  }
  next();
}
