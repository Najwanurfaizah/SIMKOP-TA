const defaultTransporter = require('../config/email');
require('dotenv').config();

class EmailAdapter {
  #transporter;

  constructor(transporter = defaultTransporter) {
    this.#transporter = transporter;
  }

  #getFromAddress() {
    return process.env.MAIL_FROM || `"SIMKOP" <${process.env.SMTP_USER}>`;
  }

  async sendVerificationEmail(email, token) {
    const verifyUrl = `${process.env.APP_URL}/verify-email/${token}`;

    const mailOptions = {
      from: this.#getFromAddress(),
      to: email,
      subject: 'Verifikasi Email - SIMKOP',
      html: `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #059669, #0d9488); padding: 32px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px;">SIMKOP</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0;">Sistem Informasi Manajemen Koperasi</p>
        </div>
        <div style="padding: 32px; color: #e2e8f0;">
          <h2 style="color: #10b981; margin-top: 0;">Verifikasi Email Anda</h2>
          <p>Terima kasih telah mendaftar di SIMKOP. Silakan klik tombol di bawah untuk memverifikasi email Anda:</p>
          <div style="text-align: center; margin: 32px 0;">
            <a href="${verifyUrl}" style="background: linear-gradient(135deg, #059669, #0d9488); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
              Verifikasi Email
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 14px;">Jika tombol tidak berfungsi, salin link berikut ke browser Anda:</p>
          <p style="color: #94a3b8; font-size: 12px; word-break: break-all;">${verifyUrl}</p>
          <p style="color: #94a3b8; font-size: 14px;">Link ini berlaku selama 24 jam.</p>
        </div>
        <div style="background: #1e293b; padding: 16px; text-align: center;">
          <p style="color: #64748b; margin: 0; font-size: 12px;">© ${new Date().getFullYear()} SIMKOP. All rights reserved.</p>
        </div>
      </div>
    `
    };

    try {
      await this.#transporter.sendMail(mailOptions);
      return true;
    } catch (error) {
      console.error('Error sending verification email:', error.message);
      return false;
    }
  }

  async sendResetPasswordEmail(email, token) {
    const resetUrl = `${process.env.APP_URL}/reset-password/${token}`;

    const mailOptions = {
      from: this.#getFromAddress(),
      to: email,
      subject: 'Reset Password - SIMKOP',
      html: `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #059669, #0d9488); padding: 32px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px;">SIMKOP</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0;">Sistem Informasi Manajemen Koperasi</p>
        </div>
        <div style="padding: 32px; color: #e2e8f0;">
          <h2 style="color: #f59e0b; margin-top: 0;">Reset Password</h2>
          <p>Anda menerima email ini karena ada permintaan reset password untuk akun Anda. Klik tombol di bawah untuk mengatur password baru:</p>
          <div style="text-align: center; margin: 32px 0;">
            <a href="${resetUrl}" style="background: linear-gradient(135deg, #f59e0b, #d97706); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
              Reset Password
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 14px;">Link ini berlaku selama 1 jam. Jika Anda tidak merasa melakukan permintaan ini, abaikan email ini.</p>
        </div>
        <div style="background: #1e293b; padding: 16px; text-align: center;">
          <p style="color: #64748b; margin: 0; font-size: 12px;">© ${new Date().getFullYear()} SIMKOP. All rights reserved.</p>
        </div>
      </div>
    `
    };

    try {
      await this.#transporter.sendMail(mailOptions);
      return true;
    } catch (error) {
      console.error('Error sending reset password email:', error.message);
      return false;
    }
  }

  async sendNotificationEmail(email, subject, content) {
    const mailOptions = {
      from: this.#getFromAddress(),
      to: email,
      subject: `${subject} - SIMKOP`,
      html: `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #059669, #0d9488); padding: 32px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px;">SIMKOP</h1>
        </div>
        <div style="padding: 32px; color: #e2e8f0;">
          <h2 style="color: #10b981; margin-top: 0;">${subject}</h2>
          ${content}
        </div>
        <div style="background: #1e293b; padding: 16px; text-align: center;">
          <p style="color: #64748b; margin: 0; font-size: 12px;">© ${new Date().getFullYear()} SIMKOP. All rights reserved.</p>
        </div>
      </div>
    `
    };

    try {
      await this.#transporter.sendMail(mailOptions);
      return true;
    } catch (error) {
      console.error('Error sending notification email:', error.message);
      return false;
    }
  }

  async sendTrackingLinkEmail(email, token, nama) {
    const trackUrl = `${process.env.APP_URL}/pendaftaran/status/${token}`;

    const mailOptions = {
      from: this.#getFromAddress(),
      to: email,
      subject: 'Tautan Akses Status Pendaftaran - SIMKOP',
      html: `
      <div style="font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width: 600px; margin: 0 auto; background: #0f172a; border-radius: 16px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #059669, #0d9488); padding: 32px; text-align: center;">
          <h1 style="color: white; margin: 0; font-size: 28px;">SIMKOP</h1>
          <p style="color: rgba(255,255,255,0.9); margin: 8px 0 0;">Sistem Informasi Manajemen Koperasi</p>
        </div>
        <div style="padding: 32px; color: #e2e8f0;">
          <h2 style="color: #10b981; margin-top: 0;">Lanjutkan Pendaftaran Anda</h2>
          <p>Halo${nama ? ` <strong>${nama}</strong>` : ''},</p>
          <p>Anda menerima tautan ini untuk mengakses kembali dan memantau status pendaftaran keanggotaan Anda di SIMKOP.</p>
          <div style="text-align: center; margin: 32px 0;">
            <a href="${trackUrl}" style="background: linear-gradient(135deg, #059669, #0d9488); color: white; padding: 14px 32px; border-radius: 8px; text-decoration: none; font-weight: 600; display: inline-block;">
              Cek Status & Pembayaran
            </a>
          </div>
          <p style="color: #94a3b8; font-size: 14px;">Jika tombol di atas tidak dapat diklik, salin tautan berikut ke peramban (*browser*) Anda:</p>
          <p style="color: #94a3b8; font-size: 12px; word-break: break-all;">${trackUrl}</p>
          <p style="color: #94a3b8; font-size: 14px;">Tautan aman ini berlaku selama 24 jam. Jangan bagikan tautan ini kepada orang lain.</p>
        </div>
        <div style="background: #1e293b; padding: 16px; text-align: center;">
          <p style="color: #64748b; margin: 0; font-size: 12px;">© ${new Date().getFullYear()} SIMKOP FT UNAND. All rights reserved.</p>
        </div>
      </div>
    `
    };

    try {
      await this.#transporter.sendMail(mailOptions);
      return true;
    } catch (error) {
      console.error('Error sending tracking link email:', error.message);
      return false;
    }
  }
}

const emailAdapter = new EmailAdapter();
emailAdapter.EmailAdapter = EmailAdapter;

module.exports = emailAdapter;
