import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { cookies, headers } from "next/headers";
import { audit } from "./data";
import { pool } from "./db";
import { log } from "./log";
import type { Role, Session } from "./types";

const COOKIE = "ww_session";
const TTL_MS = 1000 * 60 * 60 * 24 * 14;
const MAX_STAFF_FAILURES = 8;

type Token = { sid: string; exp: number };

function secret() {
  return process.env.NEXTAUTH_SECRET || "wrrap-wear-dev-secret";
}

function sign(payload: Token) {
  const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const sig = createHmac("sha256", secret()).update(body).digest("base64url");
  return `${body}.${sig}`;
}

function read(token: string): Token | null {
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const expected = createHmac("sha256", secret()).update(body).digest("base64url");
  const left = Buffer.from(sig);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) return null;
  try {
    const payload = JSON.parse(Buffer.from(body, "base64url").toString()) as Token;
    if (!payload.sid || payload.exp < Date.now()) return null;
    return payload;
  } catch {
    return null;
  }
}

async function clientInfo() {
  const requestHeaders = await headers();
  const forwarded = requestHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() || "";
  const ip = (forwarded || requestHeaders.get("x-real-ip") || "").slice(0, 80);
  const userAgent = (requestHeaders.get("user-agent") || "").slice(0, 300);
  return { ip: ip || null, userAgent: userAgent || null };
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (!token) return null;
  const parsed = read(token);
  if (!parsed) return null;

  const { rows } = await pool.query<{
    user_id: string;
    role: Role;
    status: string;
    expires_at: string;
    signed_out_at: string | null;
    last_accessed_at: string;
  }>(
    `SELECT s.user_id, u.role, u.status, s.expires_at, s.signed_out_at, s.last_accessed_at
     FROM wrapp.ww_user_sessions s
     JOIN wrapp.ww_users u ON u.id = s.user_id
     WHERE s.id = $1`,
    [parsed.sid],
  );
  const row = rows[0];
  if (!row || row.signed_out_at || row.status !== "active") return null;
  if (!["customer", "app_admin", "owner"].includes(row.role)) return null;
  if (new Date(row.expires_at).getTime() < Date.now()) return null;

  if (Date.now() - new Date(row.last_accessed_at).getTime() > 5 * 60 * 1000) {
    await pool.query(`UPDATE wrapp.ww_user_sessions SET last_accessed_at = now() WHERE id = $1`, [parsed.sid]);
  }

  return {
    userId: row.user_id,
    role: row.role,
    exp: new Date(row.expires_at).getTime(),
  };
}

export async function setSession(userId: string, role: Role) {
  const user = await pool.query<{ role: Role; status: string }>(
    `SELECT role, status FROM wrapp.ww_users WHERE id = $1`,
    [userId],
  );
  const account = user.rows[0];
  if (!account || account.status !== "active" || account.role !== role) {
    throw new Error("Cannot start a session for this account.");
  }

  const sid = randomUUID();
  const exp = new Date(Date.now() + TTL_MS);
  const { ip, userAgent } = await clientInfo();
  await pool.query(
    `INSERT INTO wrapp.ww_user_sessions (id, user_id, expires_at, ip_address, user_agent)
     VALUES ($1, $2, $3, $4, $5)`,
    [sid, userId, exp.toISOString(), ip, userAgent],
  );
  await pool.query(
    `UPDATE wrapp.ww_users SET last_login_at = now(), failed_login_attempts = 0 WHERE id = $1`,
    [userId],
  );
  await audit(pool, {
    actorId: userId,
    action: "Signed in",
    module: "Auth",
    entityType: "session",
    entityId: sid,
    after: { role, ip },
  });

  log("signed in", { role, userId, sessionId: sid });

  const jar = await cookies();
  jar.set(COOKIE, sign({ sid, exp: exp.getTime() }), {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: TTL_MS / 1000,
  });
}

export async function clearSession() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  const parsed = token ? read(token) : null;
  if (parsed) {
    const current = await pool.query<{ user_id: string }>(
      `UPDATE wrapp.ww_user_sessions
       SET signed_out_at = now()
       WHERE id = $1 AND signed_out_at IS NULL
       RETURNING user_id`,
      [parsed.sid],
    );
    const userId = current.rows[0]?.user_id;
    if (userId) {
      await audit(pool, {
        actorId: userId,
        action: "Signed out",
        module: "Auth",
        entityType: "session",
        entityId: parsed.sid,
      });
      log("signed out", { userId, sessionId: parsed.sid });
    }
  }
  jar.delete(COOKIE);
}

export async function recordFailedStaffLogin(userId: string) {
  const { rows } = await pool.query<{ failed_login_attempts: number }>(
    `UPDATE wrapp.ww_users
     SET failed_login_attempts = failed_login_attempts + 1,
         last_failed_login_at = now()
     WHERE id = $1
     RETURNING failed_login_attempts`,
    [userId],
  );
  const attempts = rows[0]?.failed_login_attempts ?? 0;
  log("staff sign-in failed", { userId, attempts });
  return attempts;
}

export function staffLoginBlocked(attempts: number) {
  return attempts >= MAX_STAFF_FAILURES;
}
