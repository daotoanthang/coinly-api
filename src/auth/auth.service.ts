import { Injectable, BadRequestException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import * as bcrypt from 'bcrypt';

import { User } from '../users/user.entity';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ERROR_CODES } from 'src/common/constants/error-codes';
import Redis from 'ioredis';
import { JwtService } from '@nestjs/jwt';
import { MailService } from 'src/mail/mail.service';
import { CODES } from 'src/common/constants/codes';
import { VerifyOtpDto } from './dto/verify-otp.dto';
import { SendOtpDto } from './dto/send-otp.dto';

@Injectable()
export class AuthService {
  constructor(
    @Inject('REDIS_CLIENT') private redis: Redis,
    @InjectRepository(User)
    private userRepo: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly mailService: MailService,
  ) {}

  private generateOTP(): string {
    return Math.floor(100000 + Math.random() * 900000).toString();
  }

  async sendOTP(sendOtpDto: SendOtpDto) {
    const { email } = sendOtpDto;
    const otp = this.generateOTP();

    await this.redis.set(`otp:${email}`, otp, 'EX', 15 * 60);
    await this.mailService.sendOtp(email, otp);

    return { message: 'OTP sent successfully', code: CODES.OTP_SENT };
  }

  async verifyOTP(verifyOtpDto: VerifyOtpDto) {
    const { email, otp } = verifyOtpDto;
    const storedOtp = await this.redis.get(`otp:${email}`);
    console.log(storedOtp, otp);
    if (!storedOtp || storedOtp !== otp) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.INVALID_OTP,
        message: 'Invalid OTP',
      });
    }
    await this.redis.del(`otp:${email}`);
    await this.userRepo.update({ email }, { isVerified: true });
    return {
      message: 'Email verified successfully',
      code: CODES.EMAIL_VERIFIED,
    };
  }

  async register(registerDto: RegisterDto) {
    const { email, password, name } = registerDto;
    // 1. check email exists
    const exisingUser = await this.userRepo.findOne({ where: { email } });

    if (exisingUser) {
      throw new BadRequestException('Email already exists');
    }

    // 2. hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // 3. create user
    const user = this.userRepo.create({
      email,
      password: hashedPassword,
      name,
      isVerified: false,
    });

    await this.userRepo.save(user);
    return { message: 'User created successfully' };
  }

  async login(loginDto: LoginDto) {
    const { email, password } = loginDto;
    // 1. check email exists
    const user = await this.userRepo.findOne({ where: { email } });
    if (!user) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid credentials',
      });
    }
    // 2. check password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.INVALID_CREDENTIALS,
        message: 'Invalid credentials',
      });
    }

    if (!user.isVerified) {
      throw new BadRequestException({
        errorCode: ERROR_CODES.EMAIL_NOT_VERIFIED,
        message: 'Account is not verified',
      });
    }

    // 3. generate token
    const payload = {
      id: user.id,
      email: user.email,
    };

    const accessToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_SECRET,
      expiresIn: '15m',
    });

    const refreshToken = this.jwtService.sign(payload, {
      secret: process.env.JWT_SECRET,
      expiresIn: '7d',
    });

    await this.redis.set(
      `refresh_token:${payload.id}`,
      refreshToken,
      'EX',
      60 * 60 * 24 * 7,
    );

    return { accessToken, refreshToken };
  }
}
