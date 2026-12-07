import { validPassword } from "./auth.password";

export function normalizeEmail(email: string) {
  return email.trim().toLowerCase();
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

export function loginInput(body: unknown) {
  if (!body || typeof body !== "object" || !("email" in body) || !("password" in body)) return null;
  if (typeof body.email !== "string" || typeof body.password !== "string") return null;

  const email = normalizeEmail(body.email);
  if (!email || !body.password.length) return null;
  return { email, password: body.password };
}

export function activationInput(body: unknown) {
  if (!body || typeof body !== "object" || Object.keys(body).some(key => key !== "email" && key !== "password")) {
    return "Expected only email and password";
  }
  const input = loginInput(body);
  if (!input) return "Email and password must be nonempty strings";
  if (!isValidEmail(input.email)) return "Enter a valid email address";

  const validation = validPassword(input.password);
  return validation === true ? input : validation;
}
