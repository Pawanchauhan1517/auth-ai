import User from '../models/User.js';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';
import { sendVerificationEmail } from '../utils/emailService.js';


const generateToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: '30d' });


const generateOTP = () =>
  crypto.randomInt(100000, 999999).toString();


const hashOTP = async (otp) => {
  const salt = await bcrypt.genSalt(10);
  return bcrypt.hash(otp, salt);
};



export const registerUser = async (req, res, next) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({
        success: false,
        message: 'All fields are required',
      });
    }

    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists',
      });
    }

    const otp = generateOTP();
    const hashedOTP = await hashOTP(otp);

    const user = await User.create({
      name,
      email,
      password,
      verificationCode: hashedOTP,
      verificationCodeExpires: Date.now() + 10 * 60 * 1000,
    });

    await sendVerificationEmail(email, otp);

    return res.status(201).json({
      success: true,
      message: 'Registered successfully. OTP sent to email',
      data: {
        userId: user._id,
        email: user.email,
      },
    });

  } catch (error) {
    next(error);
  }
};



export const verifyEmail = async (req, res, next) => {
  try {
    const { email, otp } = req.body;

    const user = await User.findOne({ email }).select(
      '+verificationCode +verificationCodeExpires'
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    if (user.verificationCodeExpires < Date.now()) {
      return res.status(400).json({
        success: false,
        message: 'OTP expired',
      });
    }

    const isMatch = await bcrypt.compare(otp, user.verificationCode);

    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: 'Invalid OTP',
      });
    }

    user.isVerified = true;
    user.verificationCode = undefined;
    user.verificationCodeExpires = undefined;

    await user.save();

    return res.json({
      success: true,
      message: 'Email verified successfully',
      data: {
        token: generateToken(user._id),
      },
    });

  } catch (error) {
    next(error);
  }
};



export const loginUser = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email }).select('+password');

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required',
      });
    }

    const isMatch = await user.matchPassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials',
      });
    }

    if (!user.isVerified) {
      return res.status(401).json({
        success: false,
        message: 'Please verify your email',
      });
    }

    return res.json({
      success: true,
      message: 'Login successful',
      data: {
        token: generateToken(user._id),
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
        },
      },
    });

  } catch (error) {
    next(error);
  }
};



export const getMe = async (req, res) => {
  return res.json({
    success: true,
    message: 'User fetched successfully',
    data: req.user,
  });
};



export const resendOTP = async (req, res, next) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email });

    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found',
      });
    }

    const otp = generateOTP();

    user.verificationCode = await hashOTP(otp);
    user.verificationCodeExpires = Date.now() + 10 * 60 * 1000;

    await user.save();
    await sendVerificationEmail(email, otp);

    return res.json({
      success: true,
      message: 'OTP resent successfully',
    });

  } catch (error) {
    next(error);
  }
};