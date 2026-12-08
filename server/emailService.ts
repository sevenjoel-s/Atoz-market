import nodemailer from 'nodemailer';
import { db } from './db.ts';
import { decryptSecret } from './security.ts';

interface EmailProviderRow {
  id: number;
  provider_key: string;
  display_name: string;
  smtp_host: string;
  smtp_port: number;
  smtp_user: string;
  smtp_pass_enc: string;
  encryption: string;
  from_email: string;
  from_name: string;
  reply_to: string;
  is_active: number;
  verified_at: string | null;
}

interface EmailTemplateRow {
  template_key: string;
  name: string;
  subject: string;
  heading: string;
  body_html: string;
  cta_label: string;
  cta_url_var: string;
  category: string;
}

export interface EmailVariables {
  user_name?: string;
  user_email?: string;
  company_name?: string;
  verification_link?: string;
  reset_password_link?: string;
  order_number?: string;
  invoice_number?: string;
  payment_amount?: string;
  currency?: string;
  website_url?: string;
  support_email?: string;
  unsubscribe_link?: string;
  [key: string]: string | undefined;
}

function getSetting(key: string, fallback = ''): string {
  const row = db.prepare('SELECT value FROM platform_settings WHERE key = ?').get(key) as
    | { value: string }
    | undefined;
  return row ? row.value : fallback;
}

export function getActiveEmailProvider(): EmailProviderRow | null {
  const active = db
    .prepare('SELECT * FROM email_providers WHERE is_active = 1 LIMIT 1')
    .get() as EmailProviderRow | undefined;
  if (active && active.smtp_host && active.smtp_user) {
    return active;
  }
  // Fallback to environment SMTP config if set
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) {
    return {
      id: 0,
      provider_key: 'env_smtp',
      display_name: 'Environment SMTP',
      smtp_host: process.env.SMTP_HOST,
      smtp_port: Number(process.env.SMTP_PORT || 587),
      smtp_user: process.env.SMTP_USER,
      smtp_pass_enc: '',
      encryption: process.env.SMTP_SECURE === 'true' ? 'SSL' : 'TLS',
      from_email: process.env.EMAIL_FROM || 'noreply@atozmarket.com',
      from_name: process.env.EMAIL_FROM_NAME || 'ATOZ Market',
      reply_to: process.env.EMAIL_FROM || 'support@atozmarket.com',
      is_active: 1,
      verified_at: null,
    };
  }
  return active ?? null;
}

function createTransportFromProvider(provider: EmailProviderRow) {
  const password =
    provider.provider_key === 'env_smtp'
      ? process.env.SMTP_PASS || ''
      : decryptSecret(provider.smtp_pass_enc);

  if (!provider.smtp_host || !provider.smtp_user || !password) {
    return null;
  }

  return nodemailer.createTransport({
    host: provider.smtp_host,
    port: Number(provider.smtp_port) || 587,
    secure: provider.encryption === 'SSL' || Number(provider.smtp_port) === 465,
    auth: {
      user: provider.smtp_user,
      pass: password,
    },
  });
}

export function renderTemplateString(input: string, vars: EmailVariables): string {
  return input.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, key: string) => {
    const val = vars[key];
    return val !== undefined ? escapeHtml(String(val)) : '';
  });
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function buildBrandedEmailHtml(opts: {
  heading: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  vars: EmailVariables;
}): string {
  const company = opts.vars.company_name || getSetting('site_name', 'ATOZ Market');
  const websiteUrl = opts.vars.website_url || 'https://atozmarket.com';
  const supportEmail = opts.vars.support_email || getSetting('support_email', 'support@atozmarket.com');
  const unsubscribeUrl = opts.vars.unsubscribe_link || `${websiteUrl}/unsubscribe`;

  const ctaSection =
    opts.ctaLabel && opts.ctaUrl
      ? `<div style="margin:28px 0;text-align:center;">
           <a href="${escapeHtml(opts.ctaUrl)}" style="display:inline-block;background:#2B2BD6;color:#FFFFFF;font-weight:700;font-size:15px;text-decoration:none;padding:14px 28px;border-radius:10px;">
             ${escapeHtml(opts.ctaLabel)}
           </a>
         </div>`
      : '';

  return `<!doctype html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#F4F6FA;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#0F172A;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="600" cellspacing="0" cellpadding="0" style="max-width:600px;width:100%;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #E2E8F0;">
          <tr>
            <td style="background:#2B2BD6;padding:24px 32px;">
              <div style="font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:-0.02em;">
                ${escapeHtml(company)} <span style="color:#F4B400;">•</span> <span style="font-size:12px;font-weight:500;color:#00C6B8;">Discover. Download. Create.</span>
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:32px;">
              <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#0F172A;">${escapeHtml(opts.heading)}</h1>
              <div style="font-size:15px;line-height:1.65;color:#334155;">
                ${opts.bodyHtml}
              </div>
              ${ctaSection}
            </td>
          </tr>
          <tr>
            <td style="background:#F8FAFC;padding:20px 32px;border-top:1px solid #E2E8F0;font-size:12px;color:#64748B;line-height:1.6;">
              <div><strong>${escapeHtml(company)}</strong> · Support: <a href="mailto:${escapeHtml(supportEmail)}" style="color:#2B2BD6;">${escapeHtml(supportEmail)}</a></div>
              <div style="margin-top:6px;">
                <a href="${escapeHtml(websiteUrl)}/legal/privacy" style="color:#64748B;text-decoration:underline;">Privacy Policy</a> ·
                <a href="${escapeHtml(websiteUrl)}/legal/terms" style="color:#64748B;text-decoration:underline;">Terms of Service</a> ·
                <a href="${escapeHtml(unsubscribeUrl)}" style="color:#64748B;text-decoration:underline;">Unsubscribe</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function testProviderConnection(providerKey: string): Promise<{ ok: boolean; message: string }> {
  const provider = db
    .prepare('SELECT * FROM email_providers WHERE provider_key = ?')
    .get(providerKey) as EmailProviderRow | undefined;
  if (!provider) {
    return { ok: false, message: 'Email provider not found.' };
  }
  const transport = createTransportFromProvider(provider);
  if (!transport) {
    return {
      ok: false,
      message: 'Provider SMTP host, username, and password/API key must be configured before testing.',
    };
  }
  try {
    await transport.verify();
    db.prepare("UPDATE email_providers SET verified_at = datetime('now') WHERE provider_key = ?").run(
      providerKey
    );
    return { ok: true, message: `Connected successfully to ${provider.smtp_host}:${provider.smtp_port}.` };
  } catch (err) {
    return { ok: false, message: err instanceof Error ? err.message : 'SMTP connection verification failed.' };
  }
}

export async function dispatchEmailNow(params: {
  recipientEmail: string;
  templateKey: string;
  vars: EmailVariables;
  providerKey?: string;
  overrideSubject?: string;
  overrideBodyHtml?: string;
  isMarketing?: boolean;
}): Promise<{ ok: boolean; status: string; messageId?: string; error?: string }> {
  const email = params.recipientEmail.trim().toLowerCase();

  // Check unsubscribe list for marketing messages
  if (params.isMarketing) {
    const unsub = db.prepare('SELECT email FROM email_unsubscribes WHERE email = ?').get(email);
    if (unsub) {
      return { ok: false, status: 'skipped_unsubscribed', error: 'Recipient has unsubscribed from marketing emails.' };
    }
  }

  const provider = params.providerKey
    ? (db.prepare('SELECT * FROM email_providers WHERE provider_key = ?').get(params.providerKey) as
        | EmailProviderRow
        | undefined) ?? null
    : getActiveEmailProvider();

  const template = db
    .prepare('SELECT * FROM email_templates WHERE template_key = ?')
    .get(params.templateKey) as EmailTemplateRow | undefined;

  const vars: EmailVariables = {
    company_name: getSetting('site_name', 'ATOZ Market'),
    support_email: getSetting('support_email', 'support@atozmarket.com'),
    currency: 'USD',
    ...params.vars,
    user_email: email,
  };

  const subjectRaw = params.overrideSubject || template?.subject || 'Notification from {{company_name}}';
  const headingRaw = template?.heading || 'Message from {{company_name}}';
  const bodyTemplate = params.overrideBodyHtml || template?.body_html || '<p>Hello {{user_name}},</p>';

  const subject = renderTemplateString(subjectRaw, vars);
  const heading = renderTemplateString(headingRaw, vars);
  // Replace placeholders inside bodyTemplate safely
  const bodyHtml = bodyTemplate.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k: string) =>
    vars[k] !== undefined ? escapeHtml(String(vars[k])) : ''
  );
  const ctaUrl = template?.cta_url_var
    ? template.cta_url_var.replace(/\{\{([a-zA-Z0-9_]+)\}\}/g, (_, k: string) =>
        vars[k] !== undefined ? String(vars[k]) : ''
      )
    : undefined;

  const html = buildBrandedEmailHtml({
    heading,
    bodyHtml,
    ctaLabel: template?.cta_label,
    ctaUrl,
    vars,
  });

  if (!provider) {
    db.prepare(
      `INSERT INTO email_delivery_logs (recipient_email, template_key, provider_key, subject, status, error_detail)
       VALUES (?, ?, 'none', ?, 'failed', 'No active email provider configured')`
    ).run(email, params.templateKey, subject);
    return {
      ok: false,
      status: 'failed',
      error: 'No configured SMTP/email provider credentials found. Configure an email provider in Admin -> Email Management.',
    };
  }

  const transport = createTransportFromProvider(provider);
  if (!transport) {
    db.prepare(
      `INSERT INTO email_delivery_logs (recipient_email, template_key, provider_key, subject, status, error_detail)
       VALUES (?, ?, ?, ?, 'failed', 'SMTP credentials incomplete — not configured yet')`
    ).run(email, params.templateKey, provider.provider_key, subject);
    return {
      ok: false,
      status: 'failed',
      error: `${provider.display_name} credentials are not configured yet. Enter SMTP username/password or API key in Admin -> Email Management.`,
    };
  }

  try {
    const info = await transport.sendMail({
      from: `"${provider.from_name || 'ATOZ Market'}" <${provider.from_email || provider.smtp_user}>`,
      replyTo: provider.reply_to || provider.from_email,
      to: email,
      subject,
      html,
    });
    const status = info.accepted && info.accepted.length > 0 ? 'accepted' : 'failed';
    db.prepare(
      `INSERT INTO email_delivery_logs (recipient_email, template_key, provider_key, subject, status, provider_message_id)
       VALUES (?, ?, ?, ?, ?, ?)`
    ).run(email, params.templateKey, provider.provider_key, subject, status, info.messageId || '');

    return { ok: status === 'accepted', status, messageId: info.messageId };
  } catch (err) {
    const errMsg = err instanceof Error ? err.message : 'Unknown SMTP error';
    db.prepare(
      `INSERT INTO email_delivery_logs (recipient_email, template_key, provider_key, subject, status, error_detail)
       VALUES (?, ?, ?, ?, 'failed', ?)`
    ).run(email, params.templateKey, provider.provider_key, subject, errMsg);
    return { ok: false, status: 'failed', error: errMsg };
  }
}

export function queueEmailJob(params: {
  recipientEmail: string;
  templateKey: string;
  vars: EmailVariables;
  isMarketing?: boolean;
}) {
  setImmediate(() => {
    void dispatchEmailNow(params).catch((err) => {
      console.error('[EmailQueue] Dispatch error:', err);
    });
  });
}
