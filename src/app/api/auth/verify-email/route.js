import { connectDB } from "@/lib/db";
import User from "@/models/userModels";
import { NextResponse } from "next/server";

export async function POST(req) {
  try {
    await connectDB();
    const { email, otp } = await req.json();

    if (!otp || !email) {
      return NextResponse.json(
        { message: "Something is Missing", success: false },
        { status: 400 }
      );
    }

    const existingUser = await User.findOne({ email });
    if (!existingUser) {
      return NextResponse.json(
        { message: "User Not Found", success: false },
        { status: 404 }
      );
    }

    if (!existingUser.otpExpiry || existingUser.otpExpiry < new Date()) {
      return NextResponse.json(
        { message: "OTP has expired", success: false },
        { status: 400 }
      );
    }

    if (String(existingUser.otp) !== String(otp)) {
      return NextResponse.json(
        { message: "OTP is not correct", success: false },
        { status: 400 }
      );
    }

    existingUser.verified = true;
    existingUser.otp = null;
    existingUser.otpExpiry = null;
    await existingUser.save();

    return NextResponse.json(
      { success: true, message: "Email verified successfully" },
      { status: 200 }
    );
  } catch (error) {
    console.error("verify-email:", error);
    return NextResponse.json(
      { message: "Internal Server Error", success: false },
      { status: 500 }
    );
  }
}
