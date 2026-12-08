import nodemailer from 'nodemailer';
import { env } from '../config/env.js';

export async function sendPasswordResetEmail(toEmail, resetUrl) {
  if (env.SMTP_CONFIGURED) {
    const transporter = nodemailer.createTransport({
      host: env.SMTP_HOST,
      port: env.SMTP_PORT,
      secure: env.SMTP_PORT === 465,
      auth: {
        user: env.SMTP_USER,
        pass: env.SMTP_PASS,
      },
    });

    await transporter.sendMail({
      from: env.MAIL_FROM,
      to: toEmail,
      subject: 'CampusLost password reset',
      text: `Reset your CampusLost password using this link (valid for 30 minutes):\n\n${resetUrl}\n\nIf you did not request a reset, ignore this email.`,
    });
    return;
  }

  if (!env.IS_PROD) {
    console.log(`[CampusLost password reset] ${toEmail}: ${resetUrl}`);
  }
}
