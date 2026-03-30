import { Injectable } from '@nestjs/common';
import * as nodemailer from 'nodemailer';

@Injectable()
export class MailService {
  private transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
    },
  });

  async sendOtp(email: string, otp: string) {
    await this.transporter.sendMail({
      to: email,
      subject: 'Coinly - Email Verification',
      html: `<h2>Your OTP: ${otp}</h2> <p>This OTP will expire in 15 minutes.</p> <p>If you did not request this OTP, please ignore this email.</p>`,
    });
  }
}
