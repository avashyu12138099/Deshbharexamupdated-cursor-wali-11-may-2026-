import { connectDB } from "@/lib/db";
import AiProcessedResult from "@/models/result/AiProcessedResult";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await connectDB();
    const results = await AiProcessedResult.find().sort({ createdAt: -1 });

    return NextResponse.json(
      {
        success: true,
        allResults: results || [],
        message: "All results fetched successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("getAllResults:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
