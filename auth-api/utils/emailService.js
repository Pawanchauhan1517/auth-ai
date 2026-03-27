import nodemailer from 'nodemailer';

export const sendVerificationEmail = async (email, otp) => {
  try {
  
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
      throw new Error('Email credentials not set in environment variables');
    }

   
    const transporter = nodemailer.createTransport({
      host: 'smtp.gmail.com',
      port: 587,
      secure: false, 
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS, 
      },
    });

  
    await transporter.verify();

   
    const mailOptions = {
      from: `"Your App Name" <${process.env.EMAIL_USER}>`,
      to: email,
      subject: 'Email Verification OTP',
      html: `
        <div style="font-family: Arial; text-align: center;">
          <h2>Email Verification</h2>
          <p>Your OTP is:</p>
          <h1 style="color: blue;">${otp}</h1>
          <p>This OTP will expire in 10 minutes.</p>
        </div>
      `,
    };

  
    const info = await transporter.sendMail(mailOptions);

    console.log('✅ Email sent:', info.messageId);

    return true;
  } catch (error) {
    console.error('❌ Email error:', error);
    return false; 
  }
};