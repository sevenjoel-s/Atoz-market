import type { NextFunction, Request, Response } from 'express';
import { db } from '../db.ts';
import { hashToken } from '../security.ts';

export interface AuthUser {
  id: number;
  full_name: string;
  email: string;
  role: string;
  email_verified: number;
  avatar_url: string;
  marketing_consent: number;
  status: string;
}

export interface AuthedRequest extends Request {
  user?: AuthUser;
}

function extractSessionToken(req: Request): string | null {
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) return token;
  }
  const cookieHeader = req.get('cookie');
  if (cookieHeader) {
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const [k, ...rest] = part.trim().split('=');
      if (k === 'atoz_session') {
        return decodeURIComponent(rest.join('='));
      }
    }
  }
  return null;
}

export function resolveSessionUser(req: Request): AuthUser | null {
  const token = extractSessionToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);
  const row = db
    .prepare(
      `SELECT u.id, u.full_name, u.email, u.role, u.email_verified, u.avatar_url, u.marketing_consent, u.status
       FROM sessions s
       JOIN users u ON u.id = s.user_id
       WHERE s.token_hash = ? AND s.expires_at > datetime('now') AND u.status = 'active'`
    )
    .get(tokenHash) as AuthUser | undefined;
  return row ?? null;
}

export function optionalAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const user = resolveSessionUser(req);
  if (user) {
    req.user = user;
  }
  next();
}

export function requireAuth(req: AuthedRequest, res: Response, next: NextFunction) {
  const user = resolveSessionUser(req);
  if (!user) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  next();
}

export function requireRole(allowedRoles: string[]) {
  const roleSet = new Set(allowedRoles);
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const user = resolveSessionUser(req);
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (!roleSet.has(user.role)) {
      res.status(403).json({ error: 'Insufficient permissions for this action.' });
      return;
    }
    req.user = user;
    next();
  };
}

export function recordAuditLog(
  actorUserId: number | null,
  actorEmail: string,
  action: string,
  targetType: string,
  targetId: string | number,
  details = ''
) {
  db.prepare(
    `INSERT INTO audit_logs (actor_user_id, actor_email, action, target_type, target_id, details)
     VALUES (?, ?, ?, ?, ?, ?)`
  ).run(actorUserId, actorEmail, action, targetType, String(targetId), details);
}
