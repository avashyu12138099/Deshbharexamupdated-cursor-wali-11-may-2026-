import { connectDB } from "@/lib/db";
import AiProcessedJob from "@/models/AiProcessedJob";
import { NextResponse } from "next/server";

export async function GET() {
  try {
    await connectDB();
    const allJobs = await AiProcessedJob.find().sort({ createdAt: -1 });

    if (!allJobs || allJobs.length === 0) {
      return NextResponse.json(
        {
          success: false,
          jobs: [],
          message: "No jobs found",
        },
        { status: 200 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        jobs: allJobs,
        message: "All jobs fetched successfully",
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("getAllJobs:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
