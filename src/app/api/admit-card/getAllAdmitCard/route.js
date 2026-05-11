import { connectDB } from "@/lib/db";
import AiProcessedAdmitCard from "@/models/admitCard/AiProcessedAdmitCard";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await connectDB();
    const cards = await AiProcessedAdmitCard.find().sort({ createdAt: -1 });

    return NextResponse.json(
      {
        success: true,
        allAdmitCards: cards || [],
        message: "All admit cards fetched successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("getAllAdmitCard:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
