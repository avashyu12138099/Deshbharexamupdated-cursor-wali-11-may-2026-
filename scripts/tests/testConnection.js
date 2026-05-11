import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import mongoose from "mongoose";

async function testConnection() {
  console.log("Testing MongoDB connection...");
  console.log("MONGO_URI present:", !!process.env.MONGO_URI);

  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("✅ MongoDB connected successfully");

    const collections = await mongoose.connection.db.listCollections().toArray();
    console.log("Collections in DB:");
    collections.forEach((c) => console.log(" -", c.name));

    await mongoose.disconnect();
    console.log("✅ Disconnected cleanly");
  } catch (error) {
    console.error("❌ Connection failed:", error.message);
  }
}

testConnection();

