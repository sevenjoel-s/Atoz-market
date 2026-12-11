import express from 'express';
import { db } from '../db.ts';
import { dispatchEmailNow, getActiveEmailProvider, queueEmailJob } from '../emailService.ts';
import { type AuthedRequest, recordAuditLog, requireAuth } from '../middleware/auth.ts';
import {
  createRateLimiter,
  generateSecureToken,
  getAppBaseUrl,
  hashPassword,
  hashToken,
  isValidEmail,
  sanitizeEmail,
  verifyPassword,
} from '../security.ts';

export const authRouter = express.Router();

const authLimiter = createRateLimiter(20, 15 * 60 * 1000);

function createSessionForUser(userId: number, req: express.Request, rememberMe = true) {
  const rawToken = generateSecureToken(32);
  const tokenHash = hashToken(rawToken);
  const days = rememberMe ? 30 : 1;
  db.prepare(
    `INSERT INTO sessions (user_id, token_hash, expires_at, ip_address, user_agent)
     VALUES (?, ?, datetime('now', '+' || ? || ' days'), ?, ?)`
  ).run(userId, tokenHash, days, req.ip || '', req.get('user-agent') || '');
  return rawToken;
}

function getVerificationExpiryMinutes(): number {
  const row = db
    .prepare("SELECT value FROM platform_settings WHERE key = 'verification_expiry_minutes'")
    .get() as { value: string } | undefined;
  return Math.max(5, Number(row?.value || 30));
}

authRouter.post('/register', authLimiter, async (req, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const email = sanitizeEmail(req.body?.email);
  const password = String(req.body?.password || '');
  const confirmPassword = String(req.body?.confirmPassword || password);
  const marketingConsent = req.body?.marketingConsent !== false ? 1 : 0;

  if (fullName.length < 2 || fullName.length > 120) {
    res.status(400).json({ error: 'Please enter your full name (2–120 characters).' });
    return;
  }
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please provide a valid email address.' });
    return;
  }
  if (password.length < 8) {
    res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    return;
  }
  if (password !== confirmPassword) {
    res.status(400).json({ error: 'Passwords do not match.' });
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email address already exists.' });
    return;
  }

  const passwordHash = hashPassword(password);
  const result = db
    .prepare(
      `INSERT INTO users (full_name, email, password_hash, role, email_verified, marketing_consent)
       VALUES (?, ?, ?, 'customer', 0, ?)`
    )
    .run(fullName, email, passwordHash, marketingConsent);

  const userId = Number(result.lastInsertRowid);

  // Sync subscriber record if marketing consent granted
  if (marketingConsent) {
    db.prepare(
      `INSERT OR IGNORE INTO email_subscribers (email, full_name, group_name, consented, unsubscribed)
       VALUES (?, ?, 'Customers', 1, 0)`
    ).run(email, fullName);
  }

  // Generate secure one-time verification token (hashed in DB)
  const rawVerifToken = generateSecureToken(32);
  const verifHash = hashToken(rawVerifToken);
  const expiryMins = getVerificationExpiryMinutes();

  db.prepare(
    `INSERT INTO email_verification_tokens (user_id, token_hash, target_email, expires_at)
     VALUES (?, ?, ?, datetime('now', '+' || ? || ' minutes'))`
  ).run(userId, verifHash, email, expiryMins);

  const baseUrl = getAppBaseUrl(req);
  const verificationLink = `${baseUrl}/verify-email?token=${rawVerifToken}`;

  const provider = getActiveEmailProvider();
  const providerReady = !!(provider && provider.smtp_host && provider.smtp_user);

  let emailResult: { ok: boolean; status: string; error?: string } = {
    ok: false,
    status: 'not_configured',
    error: 'Email provider credentials are not configured yet in Admin -> Email Management.',
  };

  if (providerReady) {
    emailResult = await dispatchEmailNow({
      recipientEmail: email,
      templateKey: 'email_verification',
      vars: {
        user_name: fullName,
        user_email: email,
        verification_link: verificationLink,
        website_url: baseUrl,
      },
    });
  }

  // Also queue admin notification if provider is ready
  const sessionToken = createSessionForUser(userId, req, true);
  const user = db
    .prepare(
      'SELECT id, full_name, email, role, email_verified, avatar_url, marketing_consent, status FROM users WHERE id = ?'
    )
    .get(userId);

  res.status(201).json({
    ok: true,
    user,
    token: sessionToken,
    emailSent: emailResult.ok,
    emailStatus: emailResult.status,
    emailMessage: emailResult.ok
      ? 'Verification email sent. Please check your inbox and click the verification link.'
      : emailResult.error,
  });
});

authRouter.get('/verify-email', (req, res) => {
  const token = String(req.query?.token || '').trim();
  if (!token) {
    res.status(400).json({ error: 'Verification token is missing.' });
    return;
  }

  const tokenHash = hashToken(token);
  const record = db
    .prepare(
      `SELECT id, user_id, target_email, expires_at, used_at
       FROM email_verification_tokens
       WHERE token_hash = ?`
    )
    .get(tokenHash) as
    | { id: number; user_id: number; target_email: string; expires_at: string; used_at: string | null }
    | undefined;

  if (!record) {
    res.status(400).json({ error: 'Invalid email verification link.' });
    return;
  }
  if (record.used_at) {
    res.status(400).json({ error: 'This verification link has already been used.' });
    return;
  }

  const isValid = db
    .prepare("SELECT 1 as ok FROM email_verification_tokens WHERE id = ? AND expires_at > datetime('now')")
    .get(record.id);
  if (!isValid) {
    res.status(410).json({ error: 'Verification link has expired. Please request a new one.', expired: true });
    return;
  }

  db.prepare("UPDATE email_verification_tokens SET used_at = datetime('now') WHERE id = ?").run(record.id);
  db.prepare(
    "UPDATE users SET email = ?, email_verified = 1, updated_at = datetime('now') WHERE id = ?"
  ).run(record.target_email, record.user_id);

  const user = db
    .prepare('SELECT id, full_name, email, role, email_verified FROM users WHERE id = ?')
    .get(record.user_id) as { id: number; full_name: string; email: string } | undefined;

  if (user) {
    const provider = getActiveEmailProvider();
    if (provider && provider.smtp_host && provider.smtp_user) {
      queueEmailJob({
        recipientEmail: user.email,
        templateKey: 'welcome_email',
        vars: {
          user_name: user.full_name,
          user_email: user.email,
          website_url: getAppBaseUrl(req),
        },
      });
    }
  }

  res.json({ ok: true, message: 'Your email address has been verified successfully.' });
});

authRouter.post('/resend-verification', authLimiter, async (req: AuthedRequest, res) => {
  const emailInput = sanitizeEmail(req.body?.email || req.user?.email || '');
  if (!isValidEmail(emailInput)) {
    res.status(400).json({ error: 'Valid email address is required.' });
    return;
  }

  const user = db
    .prepare('SELECT id, full_name, email, email_verified FROM users WHERE email = ?')
    .get(emailInput) as
    | { id: number; full_name: string; email: string; email_verified: number }
    | undefined;

  // Avoid account enumeration when unauthenticated
  if (!user) {
    res.json({
      ok: true,
      message: 'If an unverified account matches this email, a verification link has been prepared.',
    });
    return;
  }
  if (user.email_verified) {
    res.json({ ok: true, alreadyVerified: true, message: 'This email address is already verified.' });
    return;
  }

  // Enforce 60-second resend cooldown
  const recent = db
    .prepare(
      `SELECT id FROM email_verification_tokens
       WHERE user_id = ? AND created_at > datetime('now', '-60 seconds')
       LIMIT 1`
    )
    .get(user.id);
  if (recent) {
    res.status(429).json({ error: 'Please wait 60 seconds before requesting another verification email.' });
    return;
  }

  const rawToken = generateSecureToken(32);
  const expiryMins = getVerificationExpiryMinutes();
  db.prepare(
    `INSERT INTO email_verification_tokens (user_id, token_hash, target_email, expires_at)
     VALUES (?, ?, ?, datetime('now', '+' || ? || ' minutes'))`
  ).run(user.id, hashToken(rawToken), user.email, expiryMins);

  const baseUrl = getAppBaseUrl(req);
  const verificationLink = `${baseUrl}/verify-email?token=${rawToken}`;
  const result = await dispatchEmailNow({
    recipientEmail: user.email,
    templateKey: 'email_verification',
    vars: {
      user_name: user.full_name,
      user_email: user.email,
      verification_link: verificationLink,
      website_url: baseUrl,
    },
  });

  if (!result.ok) {
    res.status(400).json({
      error: result.error || 'Email provider is not configured. Configure SMTP in Admin -> Email Management.',
    });
    return;
  }

  res.json({ ok: true, message: 'Verification email sent. Please check your inbox.' });
});

authRouter.post('/login', authLimiter, (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  const password = String(req.body?.password || '');
  const rememberMe = req.body?.rememberMe !== false;

  if (!isValidEmail(email) || !password) {
    res.status(400).json({ error: 'Email and password are required.' });
    return;
  }

  const userRow = db
    .prepare(
      `SELECT id, full_name, email, password_hash, role, email_verified, avatar_url, marketing_consent, status
       FROM users WHERE email = ?`
    )
    .get(email) as
    | {
        id: number;
        full_name: string;
        email: string;
        password_hash: string;
        role: string;
        email_verified: number;
        avatar_url: string;
        marketing_consent: number;
        status: string;
      }
    | undefined;

  if (!userRow || !verifyPassword(password, userRow.password_hash)) {
    res.status(401).json({ error: 'Invalid email address or password.' });
    return;
  }
  if (userRow.status !== 'active') {
    res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
    return;
  }

  const token = createSessionForUser(userRow.id, req, rememberMe);
  const { password_hash: _ph, ...safeUser } = userRow;

  const sellerProfile = db
    .prepare('SELECT id, store_name, slug, status FROM sellers WHERE user_id = ?')
    .get(userRow.id);

  const provider = getActiveEmailProvider();
  if (provider && provider.smtp_host && provider.smtp_user) {
    queueEmailJob({
      recipientEmail: userRow.email,
      templateKey: 'security_alert',
      vars: {
        user_name: userRow.full_name,
        user_email: userRow.email,
        website_url: getAppBaseUrl(req),
      },
    });
  }

  res.json({ ok: true, user: safeUser, seller: sellerProfile ?? null, token });
});

authRouter.post('/logout', (req, res) => {
  const authHeader = req.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token) {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(hashToken(token));
    }
  }
  res.json({ ok: true });
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => {
  const seller = db
    .prepare('SELECT id, store_name, slug, status, followers_count, rating FROM sellers WHERE user_id = ?')
    .get(req.user!.id);
  res.json({ user: req.user, seller: seller ?? null });
});

authRouter.post('/forgot-password', authLimiter, async (req, res) => {
  const email = sanitizeEmail(req.body?.email);
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }

  const user = db
    .prepare('SELECT id, full_name, email FROM users WHERE email = ?')
    .get(email) as { id: number; full_name: string; email: string } | undefined;

  if (user) {
    const rawToken = generateSecureToken(32);
    db.prepare(
      `INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
       VALUES (?, ?, datetime('now', '+30 minutes'))`
    ).run(user.id, hashToken(rawToken));

    const baseUrl = getAppBaseUrl(req);
    const resetLink = `${baseUrl}/reset-password?token=${rawToken}`;
    const provider = getActiveEmailProvider();
    if (provider && provider.smtp_host && provider.smtp_user) {
      await dispatchEmailNow({
        recipientEmail: user.email,
        templateKey: 'password_reset',
        vars: {
          user_name: user.full_name,
          user_email: user.email,
          reset_password_link: resetLink,
          website_url: baseUrl,
        },
      });
    }
  }

  // Constant response prevents account enumeration
  res.json({
    ok: true,
    message:
      'If an account exists for that email address, a password reset link has been queued (requires active email provider in Admin).',
  });
});

authRouter.post('/reset-password', authLimiter, (req, res) => {
  const token = String(req.body?.token || '').trim();
  const newPassword = String(req.body?.password || '');

  if (!token || newPassword.length < 8) {
    res.status(400).json({ error: 'A valid reset token and a new password (min 8 chars) are required.' });
    return;
  }

  const tokenHash = hashToken(token);
  const record = db
    .prepare(
      `SELECT id, user_id, used_at FROM password_reset_tokens
       WHERE token_hash = ? AND expires_at > datetime('now')`
    )
    .get(tokenHash) as { id: number; user_id: number; used_at: string | null } | undefined;

  if (!record || record.used_at) {
    res.status(400).json({ error: 'Password reset link is invalid or has expired.' });
    return;
  }

  db.prepare("UPDATE password_reset_tokens SET used_at = datetime('now') WHERE id = ?").run(record.id);
  db.prepare("UPDATE users SET password_hash = ?, updated_at = datetime('now') WHERE id = ?").run(
    hashPassword(newPassword),
    record.user_id
  );
  // Revoke existing sessions
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(record.user_id);

  res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
});

authRouter.put('/profile', requireAuth, (req: AuthedRequest, res) => {
  const fullName = String(req.body?.fullName || '').trim();
  const marketingConsent = req.body?.marketingConsent ? 1 : 0;
  const avatarUrlRaw = req.body?.avatarUrl;
  if (fullName.length < 2) {
    res.status(400).json({ error: 'Full name must be at least 2 characters.' });
    return;
  }

  if (typeof avatarUrlRaw === 'string') {
    const cleanAvatar = avatarUrlRaw.trim().slice(0, 1024);
    db.prepare(
      "UPDATE users SET full_name = ?, marketing_consent = ?, avatar_url = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(fullName, marketingConsent, cleanAvatar, req.user!.id);
  } else {
    db.prepare(
      "UPDATE users SET full_name = ?, marketing_consent = ?, updated_at = datetime('now') WHERE id = ?"
    ).run(fullName, marketingConsent, req.user!.id);
  }

  if (marketingConsent) {
    db.prepare(
      `INSERT INTO email_subscribers (email, full_name, group_name, consented, unsubscribed)
       VALUES (?, ?, 'Customers', 1, 0)
       ON CONFLICT(email) DO UPDATE SET full_name = excluded.full_name, consented = 1, unsubscribed = 0`
    ).run(req.user!.email, fullName);
    db.prepare('DELETE FROM email_unsubscribes WHERE email = ?').run(req.user!.email);
  } else {
    db.prepare('UPDATE email_subscribers SET unsubscribed = 1 WHERE email = ?').run(req.user!.email);
    db.prepare('INSERT OR IGNORE INTO email_unsubscribes (email, reason) VALUES (?, ?)').run(
      req.user!.email,
      'Account preferences'
    );
  }

  const updated = db
    .prepare(
      'SELECT id, full_name, email, role, email_verified, avatar_url, marketing_consent, status FROM users WHERE id = ?'
    )
    .get(req.user!.id);
  res.json({ ok: true, user: updated });
});

function getTrustedSupabaseOrigin(): string {
  const candidate = (process.env.SUPABASE_URL || 'https://ozjpdyrzppfqkgvivgzi.supabase.co')
    .replace(/\/rest\/v1\/?$/i, '')
    .replace(/\/+$/, '');
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('.supabase.co')) {
      return parsed.origin;
    }
  } catch {
    // fallback below
  }
  return 'https://ozjpdyrzppfqkgvivgzi.supabase.co';
}

authRouter.post('/supabase-session', authLimiter, async (req, res) => {
  const authHeader = req.get('authorization');
  const accessToken =
    authHeader && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : String(req.body?.accessToken || '').trim();

  if (!accessToken || accessToken.length < 20) {
    res.status(401).json({ error: 'Missing or invalid Supabase access token.' });
    return;
  }

  const supabaseOrigin = getTrustedSupabaseOrigin();
  const supabaseApiKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    'sb_publishable_lVOZsFPLuZorwwamzuNvlw_JjGU-mPn';

  let sbUser: {
    id: string;
    email?: string;
    email_confirmed_at?: string | null;
    user_metadata?: Record<string, unknown>;
  };

  try {
    const verifyRes = await fetch(`${supabaseOrigin}/auth/v1/user`, {
      headers: {
        Authorization: `Bearer ${accessToken}`,
        apikey: supabaseApiKey,
      },
    });
    if (!verifyRes.ok) {
      res.status(401).json({ error: 'Supabase session could not be verified.' });
      return;
    }
    sbUser = (await verifyRes.json()) as typeof sbUser;
  } catch {
    res.status(502).json({ error: 'Unable to reach Supabase authentication service.' });
    return;
  }

  const email = sanitizeEmail(sbUser.email || '');
  if (!isValidEmail(email)) {
    res.status(400).json({ error: 'Verified Supabase user email is missing.' });
    return;
  }

  const isConfirmed = Boolean(sbUser.email_confirmed_at);
  const metaName =
    (typeof sbUser.user_metadata?.full_name === 'string' && sbUser.user_metadata.full_name.trim()) ||
    (typeof sbUser.user_metadata?.name === 'string' && sbUser.user_metadata.name.trim()) ||
    email.split('@')[0];
  const metaAvatar =
    (typeof sbUser.user_metadata?.avatar_url === 'string' && sbUser.user_metadata.avatar_url.trim()) ||
    (typeof sbUser.user_metadata?.picture === 'string' && sbUser.user_metadata.picture.trim()) ||
    '';

  let userRow = db
    .prepare(
      `SELECT id, full_name, email, role, email_verified, avatar_url, marketing_consent, status
       FROM users WHERE email = ?`
    )
    .get(email) as
    | {
        id: number;
        full_name: string;
        email: string;
        role: string;
        email_verified: number;
        avatar_url: string;
        marketing_consent: number;
        status: string;
      }
    | undefined;

  if (!userRow) {
    const randomHash = hashPassword(generateSecureToken(32));
    const inserted = db
      .prepare(
        `INSERT INTO users (full_name, email, password_hash, role, email_verified, avatar_url, marketing_consent)
         VALUES (?, ?, ?, 'customer', ?, ?, 1)`
      )
      .run(metaName.slice(0, 120), email, randomHash, isConfirmed ? 1 : 0, metaAvatar.slice(0, 1024));

    const newId = Number(inserted.lastInsertRowid);
    db.prepare(
      `INSERT OR IGNORE INTO email_subscribers (email, full_name, group_name, consented, unsubscribed)
       VALUES (?, ?, 'Customers', 1, 0)`
    ).run(email, metaName.slice(0, 120));

    userRow = db
      .prepare(
        `SELECT id, full_name, email, role, email_verified, avatar_url, marketing_consent, status
         FROM users WHERE id = ?`
      )
      .get(newId) as typeof userRow;
  } else {
    if (userRow.status !== 'active') {
      res.status(403).json({ error: 'This account has been suspended. Please contact support.' });
      return;
    }
    if (
      ['super_admin', 'admin', 'email_admin', 'support_staff'].includes(userRow.role) &&
      !isConfirmed
    ) {
      res.status(403).json({ error: 'Email confirmation required before accessing privileged roles.' });
      return;
    }
    if ((isConfirmed && !userRow.email_verified) || (metaAvatar && !userRow.avatar_url)) {
      db.prepare(
        "UPDATE users SET email_verified = ?, avatar_url = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(
        isConfirmed ? 1 : userRow.email_verified,
        userRow.avatar_url || metaAvatar.slice(0, 1024),
        userRow.id
      );
      userRow = db
        .prepare(
          `SELECT id, full_name, email, role, email_verified, avatar_url, marketing_consent, status
           FROM users WHERE id = ?`
        )
        .get(userRow.id) as typeof userRow;
    }
  }

  const token = createSessionForUser(userRow!.id, req, true);
  const sellerProfile = db
    .prepare('SELECT id, store_name, slug, status, followers_count, rating FROM sellers WHERE user_id = ?')
    .get(userRow!.id);

  res.json({
    ok: true,
    user: userRow,
    seller: sellerProfile ?? null,
    token,
    supabaseUserId: sbUser.id,
  });
});

authRouter.post('/change-email', requireAuth, async (req: AuthedRequest, res) => {
  const newEmail = sanitizeEmail(req.body?.newEmail);
  if (!isValidEmail(newEmail)) {
    res.status(400).json({ error: 'Please enter a valid email address.' });
    return;
  }
  const taken = db.prepare('SELECT id FROM users WHERE email = ? AND id != ?').get(newEmail, req.user!.id);
  if (taken) {
    res.status(409).json({ error: 'That email address is already registered to another account.' });
    return;
  }

  const rawToken = generateSecureToken(32);
  db.prepare(
    `INSERT INTO email_verification_tokens (user_id, token_hash, target_email, expires_at)
     VALUES (?, ?, ?, datetime('now', '+30 minutes'))`
  ).run(req.user!.id, hashToken(rawToken), newEmail);

  const baseUrl = getAppBaseUrl(req);
  const verificationLink = `${baseUrl}/verify-email?token=${rawToken}`;
  const result = await dispatchEmailNow({
    recipientEmail: newEmail,
    templateKey: 'email_verification',
    vars: {
      user_name: req.user!.full_name,
      user_email: newEmail,
      verification_link: verificationLink,
      website_url: baseUrl,
    },
  });

  recordAuditLog(req.user!.id, req.user!.email, 'EMAIL_CHANGE_REQUESTED', 'user', req.user!.id, newEmail);

  res.json({
    ok: true,
    emailSent: result.ok,
    message: result.ok
      ? `Verification link sent to ${newEmail}. Click the link to confirm your new email address.`
      : result.error || 'Email change requested, but SMTP provider is not configured yet.',
  });
});
