import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import AiProcessedJob from "@/models/AiProcessedJob";
import { NextResponse } from "next/server";

export async function GET(request, { params }) {
  try {
    await connectDB();

    const { id } = await params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return NextResponse.json(
        { success: false, message: "Invalid job ID" },
        { status: 400 }
      );
    }

    const selectedJob = await AiProcessedJob.findById(id);

    if (!selectedJob) {
      return NextResponse.json(
        { success: false, message: "Job not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        job: selectedJob,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("getSingleJob:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
