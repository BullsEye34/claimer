import { cookies } from "next/headers";

export type UserRole = "CUSTOMER" | "AGENT" | "MANAGER" | "ADMIN";

export interface AuthUser {
  id: string;
  username: string;
  name: string;
  email: string;
  role: UserRole;
}

export const AUTH_COOKIE = "auth-session";

export function serializeSession(user: AuthUser): string {
  return Buffer.from(JSON.stringify(user), "utf8").toString("base64");
}

export async function getSession(): Promise<AuthUser | null> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(AUTH_COOKIE)?.value;
  if (!raw) return null;
  try {
    return JSON.parse(Buffer.from(raw, "base64").toString("utf8")) as AuthUser;
  } catch {
    return null;
  }
}

// ── Permission helpers ────────────────────────────────────────────────────────

export function canOverride(role: UserRole) {
  return role === "MANAGER" || role === "ADMIN";
}

export function canDelete(role: UserRole) {
  return role === "MANAGER" || role === "ADMIN";
}

export function canViewAllClaims(role: UserRole) {
  return role !== "CUSTOMER";
}
