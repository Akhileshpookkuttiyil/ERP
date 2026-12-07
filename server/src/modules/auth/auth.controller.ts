import { CookieOptions, Request, Response } from "express";
import { sessionCookie } from "./auth.cookie";
import { PublicProfile } from "../../models/User";
import { activateEmployee, verifyCredentials } from "./auth.service";
import { activationInput, loginInput } from "./auth.validation";

export async function activate(req: Request, res: Response) {
  const input = activationInput(req.body);
  if (typeof input === "string") {
    res.status(400).json({ message: input });
    return;
  }
  if (!await activateEmployee(input.email, input.password)) {
    res.status(400).json({ message: "Unable to activate account" });
    return;
  }
  res.json({ message: "Account activated. You can now sign in." });
}

export async function login(req: Request, res: Response, secret: string, options: CookieOptions) {
  const input = loginInput(req.body);
  if (!input) {
    res.status(400).json({ message: "Email and password must be nonempty strings" });
    return;
  }
  const result = await verifyCredentials(input.email, input.password, secret);
  if (!result) {
    res.status(401).json({ message: "Invalid email or password" });
    return;
  }
  res.cookie(sessionCookie, result.token, { ...options, maxAge: 60 * 60 * 1000 });
  res.json({ user: result.user });
}

export function me(_req: Request, res: Response<unknown, { user: PublicProfile }>) {
  res.json({ user: res.locals.user });
}
