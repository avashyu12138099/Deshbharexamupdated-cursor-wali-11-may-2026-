import { connectDB } from "@/lib/db";
import userModels from "@/models/userModels";
import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import bcrypt from "bcryptjs";

export async function POST(req) {
  try {
    await connectDB();
    const { email, password, phoneNumber, fullName } = await req.json();

    if (!email || !password || !phoneNumber || !fullName) {
      return NextResponse.json(
        { message: "All fields are required", success: false },
        { status: 400 }
      );
    }

    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: {
        user: process.env.EMAIL_NEXTCONNECTHUB,
        pass: process.env.PASSWORD_NEXTCONNECTHUB,
      },
    });

    const otp = Math.floor(100000 + Math.random() * 900000);
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000);

    const existingUser = await userModels.findOne({ email });
    if (existingUser) {
      if (existingUser.verified) {
        return NextResponse.json(
          { message: "User already exists. Please login.", success: false },
          { status: 400 }
        );
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      existingUser.password = hashedPassword;
      existingUser.phoneNumber = phoneNumber;
      existingUser.fullName = fullName;
      existingUser.otp = otp;
      existingUser.otpExpiry = otpExpiry;
      await existingUser.save();

      await transporter.sendMail({
        from: process.env.EMAIL_NEXTCONNECTHUB,
        to: email,
        subject: "Your OTP Code - Deshbhar Exam",
        text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
      });

      return NextResponse.json(
        {
          success: true,
          message: "OTP sent to email",
          user: { email, fullName, phoneNumber },
        },
        { status: 200 }
      );
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = new userModels({
      email,
      password: hashedPassword,
      phoneNumber,
      fullName,
      otp,
      otpExpiry,
    });
    await newUser.save();

    await transporter.sendMail({
      from: process.env.EMAIL_NEXTCONNECTHUB,
      to: email,
      subject: "Your OTP Code - Deshbhar Exam",
      text: `Your OTP is ${otp}. It is valid for 10 minutes.`,
    });

    return NextResponse.json(
      {
        success: true,
        message: "OTP sent to email",
        user: {
          email: newUser.email,
          fullName: newUser.fullName,
          phoneNumber: newUser.phoneNumber,
        },
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("register:", error);
    return NextResponse.json(
      { message: "Internal Server Error", success: false },
      { status: 500 }
    );
  }
}
