import express from "express";
import { applicationOrigin } from "./config/env";
import { errorHandler } from "./middleware/errorHandler";
import { authRoutes } from "./modules/auth/auth.routes";
import { employeeRoutes } from "./modules/employees/employees.routes";

export function createApp(secret: string, origin = applicationOrigin()) {
  const app = express();
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    const requestOrigin = req.get("origin");
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method) && requestOrigin !== undefined && requestOrigin !== origin) {
      res.status(403).json({ message: "Request origin is not allowed" });
      return;
    }
    next();
  });
  app.use(express.json());
  app.use("/api/auth", authRoutes(secret, origin));
  app.use("/api/employees", employeeRoutes(secret));
  app.use((_req, res) => res.status(404).json({ message: "Route not found" }));
  app.use(errorHandler);
  return app;
}
