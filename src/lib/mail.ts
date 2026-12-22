import nodemailer from 'nodemailer';
import { decrypt } from './encryption';

export interface SMTPConfig {
  email: string;
  host: string;
  port: number;
  password: string;
}

export function smtpError(error: unknown, host: string) {
  const code = (error as { code?: string })?.code;
  if (code === 'EAUTH') {
    return host.trim().toLowerCase() === 'smtp.gmail.com'
      ? 'Gmail rejected the login. In Profile, check the sender address and save a new Google App Password for that account.'
      : 'SMTP login failed. Check your email and password in Profile.';
  }
  if (code === 'EENVELOPE') return 'The mail server rejected the sender or recipient address.';
  return 'SMTP connection or delivery failed. Check your mail settings and try again.';
}

export function createTransport(config: SMTPConfig) {
  const host = config.host.trim().toLowerCase();
  const gmail = host === 'smtp.gmail.com';
  let password: string;
  try {
    password = decrypt(config.password);
  } catch {
    password = '';
  }
  if (gmail) password = password.replace(/\s/g, '');
  if (!password) throw Object.assign(new Error('Missing SMTP password'), { code: 'EAUTH' });
  return nodemailer.createTransport({
    host,
    port: config.port,
    secure: config.port === 465,
    requireTLS: gmail,
    connectionTimeout: 15000,
    auth: { user: config.email.trim(), pass: password },
  });
}

export async function sendEmail(
  smtpConfig: SMTPConfig,
  to: string,
  subject: string,
  body: string,
  resumeBuffer: Buffer
): Promise<void> {
  const transporter = createTransport(smtpConfig);
  await transporter.sendMail({
    from: smtpConfig.email,
    to,
    subject,
    text: body,
    html: body.replace(/\n/g, '<br>'),

    attachments: [{
      filename: 'resume.pdf',
      content: resumeBuffer,
      contentType: 'application/pdf',
    }],
  });
}
