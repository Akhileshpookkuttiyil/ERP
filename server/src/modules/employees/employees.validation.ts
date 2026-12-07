import { isValidEmail, normalizeEmail } from "../auth/auth.validation";

export interface EmployeeInput {
  name: string;
  email: string;
  department?: string;
  designation?: string;
}

const optionalFields = ["department", "designation"] as const;
const allowedFields = new Set(["name", "email", ...optionalFields]);

export function validateEmployee(body: unknown): EmployeeInput | string {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Expected an employee object";
  if (Object.keys(body).some(key => !allowedFields.has(key))) return "Unknown employee field";

  const fields = body as Record<string, unknown>;
  if (typeof fields.name !== "string" || !fields.name.trim()) return "Name is required";
  if (typeof fields.email !== "string" || !isValidEmail(fields.email)) return "Enter a valid email address";

  const input: EmployeeInput = { name: fields.name.trim(), email: normalizeEmail(fields.email) };
  for (const field of optionalFields) {
    const value = fields[field];
    if (value === undefined) continue;
    if (typeof value !== "string") return `${field} must be text`;
    const trimmed = value.trim();
    if (trimmed) input[field] = trimmed;
  }
  return input;
}
