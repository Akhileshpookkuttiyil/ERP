import type { CookieOptions } from "express";

export const sessionCookie = "talkism_session";

export function cookieOptions(origin: string): CookieOptions {
  return { httpOnly: true, sameSite: "lax", path: "/", secure: origin.startsWith("https://") };
}

export function readSessionCookie(header: string | undefined) {
  const prefix = sessionCookie + "=";
  const entry = header?.split(";").map(part => part.trim()).find(part => part.startsWith(prefix));
  return entry?.slice(prefix.length);
}
