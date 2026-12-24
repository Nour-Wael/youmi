export class EmailNotConfiguredError extends Error {
  constructor() {
    super('Password recovery email is not configured yet.');
    this.name = 'EmailNotConfiguredError';
  }
}

export function isResendConfigured(): boolean {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  return Boolean(apiKey && from);
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export async function sendPasswordResetEmail(to: string, resetUrl: string): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const from = process.env.EMAIL_FROM?.trim();
  if (!apiKey || !from) {
    throw new EmailNotConfiguredError();
  }

  const safeUrl = escapeHtml(resetUrl);
  const html = `
    <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 520px; margin: 0 auto; padding: 32px 24px; background: #FFF8F0; color: #3D314A; border-radius: 20px;">
      <h1 style="margin: 0 0 8px; font-size: 24px; color: #3D314A;">YOUMI</h1>
      <p style="margin: 0 0 20px; font-size: 14px; color: #7C6A8F;">Your day, your way.</p>
      <p style="margin: 0 0 16px; font-size: 15px; line-height: 1.6;">
        We received a request to reset your YOUMI password. Click the button below within 30 minutes to choose a new password.
      </p>
      <p style="margin: 24px 0;">
        <a href="${safeUrl}" style="display: inline-block; background: #A995D1; color: #FFFFFF; text-decoration: none; padding: 12px 24px; border-radius: 14px; font-weight: 600; font-size: 14px;">
          Reset password
        </a>
      </p>
      <p style="margin: 0 0 12px; font-size: 13px; color: #6B5D7A; line-height: 1.5;">
        If you did not request a password reset, you can safely ignore this email. Your account remains secure.
      </p>
    </div>
  `.trim();

  const text = [
    'YOUMI — Reset your password',
    '',
    'We received a request to reset your YOUMI password.',
    'Open the link below within 30 minutes to choose a new password:',
    resetUrl,
    '',
    'If you did not request this, you can safely ignore this email.',
  ].join('\n');

  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [to],
      subject: 'Reset your YOUMI password',
      html,
      text,
    }),
  });

  if (!response.ok) {
    // Log status only; never log API keys, recipients, or reset URLs/tokens
    console.error('Resend email delivery failed with status:', response.status);
    throw new Error('Could not send password recovery email right now.');
  }
}
