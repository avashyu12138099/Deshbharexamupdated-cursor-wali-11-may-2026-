import mongoose from "mongoose";
import { connectDB } from "@/lib/db";
import AiProcessedAdmitCard from "@/models/admitCard/AiProcessedAdmitCard";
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

    const selectedAdmitCard = await AiProcessedAdmitCard.findById(id);

    if (!selectedAdmitCard) {
      return NextResponse.json(
        { success: false, message: "Admit card not found" },
        { status: 404 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        admitCard: selectedAdmitCard,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("getSingleAdmitCard:", error);
    return NextResponse.json(
      { success: false, message: "Internal Server Error" },
      { status: 500 }
    );
  }
}
