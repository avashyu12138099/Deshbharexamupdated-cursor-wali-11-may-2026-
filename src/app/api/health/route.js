import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";

export async function GET() {
  const health = {
    status: "ok",
    timestamp: new Date().toISOString(),
    service: "Deshbhar Exam API",
    checks: {
      database: "unknown",
      environment: "unknown",
    },
  };

  try {
    await connectDB();
    health.checks.database = "connected";
  } catch (error) {
    health.checks.database = "failed";
    health.status = "degraded";
  }

  const requiredEnvVars = ["MONGO_URI", "GEMINI_API_KEY", "JWT_SECRET", "CRON_SECRET"];
  const missingVars = requiredEnvVars.filter((v) => !process.env[v]);

  if (missingVars.length > 0) {
    health.checks.environment = `missing: ${missingVars.join(", ")}`;
    health.status = "degraded";
  } else {
    health.checks.environment = "all required vars present";
  }

  const statusCode = health.status === "ok" ? 200 : 503;
  return NextResponse.json(health, { status: statusCode });
}

