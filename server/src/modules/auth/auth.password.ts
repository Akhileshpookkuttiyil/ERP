import bcrypt from "bcryptjs";

export function validPassword(value: string): true | string {
  if (Array.from(value).length < 8) return "Use at least 8 characters.";
  if (bcrypt.truncates(value)) return "Use at most 72 bytes.";
  return true;
}

export function hashPassword(value: string) {
  return bcrypt.hash(value, 12);
}
