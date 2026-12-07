import dotenv from "dotenv";

dotenv.config({ quiet: true });

export class ConfigurationError extends Error {}

function required(name: string): string {
  const value = process.env[name];
  if (!value?.trim()) throw new ConfigurationError(`Missing ${name}`);
  return value;
}

export function mongoUri() {
  return required("MONGODB_URI");
}

export function jwtSecret() {
  const secret = required("JWT_SECRET");
  if (secret === "replace-with-a-generated-secret") {
    throw new ConfigurationError("Replace the example JWT_SECRET with a generated secret.");
  }
  return secret;
}

export function applicationOrigin() {
  const production = process.env.NODE_ENV === "production";
  const configured = process.env.APP_ORIGIN ?? (production ? "" : "http://localhost:5173");
  try {
    const url = new URL(configured);
    if (["http:", "https:"].includes(url.protocol) && (!production || url.protocol === "https:")
      && !url.username && !url.password && url.pathname === "/" && !url.search && !url.hash) {
      return url.origin;
    }
  } catch {
    // Report invalid and missing origins without echoing configuration values.
  }
  throw new ConfigurationError("Set APP_ORIGIN to the browser origin. Production requires HTTPS.");
}

export function serverConfig() {
  const port = Number(required("PORT"));
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new ConfigurationError("PORT must be an integer from 1 to 65535.");
  }
  return { port, uri: mongoUri(), secret: jwtSecret(), origin: applicationOrigin() };
}
