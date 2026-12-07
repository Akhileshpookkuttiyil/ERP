import { Router } from "express";
import { authenticate } from "../../middleware/authenticate";
import { requireSuperadmin } from "../../middleware/requireSuperadmin";
import { create, list } from "./employees.controller";

export function employeeRoutes(secret: string) {
  const router = Router();
  router.use(authenticate(secret), requireSuperadmin);
  router.post("/", create);
  router.get("/", list);
  return router;
}
