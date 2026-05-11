import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import AiProcessedResult from "@/models/result/AiProcessedResult";
import { NextResponse } from "next/server";

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid ID format" },
        { status: 400 }
      );
    }

    const selectedResult = await AiProcessedResult.findById(id);

    if (!selectedResult) {
      return NextResponse.json(
        { success: false, message: "Result not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        result: selectedResult,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("getSingleResult:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
