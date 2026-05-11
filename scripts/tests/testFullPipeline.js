import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import mongoose from "mongoose";
import { connectDB } from "../../src/lib/db.js";
import { scrapeSarkariListing } from "../sarkari/scrapeSarkariListing.js";
import { scrapeSarkariJobDetail } from "../sarkari/scrapeSarkariJobDetail.js";
import ScrapedJobMeta from "../../src/models/ScrapedJobMeta.js";
import ScrapedJobDetail from "../../src/models/ScrapedJobDetail.js";
import AiProcessedJob from "../../src/models/AiProcessedJob.js";

async function testFullPipeline() {
  console.log("\n=== FULL PIPELINE TEST ===\n");

  await connectDB();
  console.log("✅ DB connected");

  const existingJobs = await AiProcessedJob.countDocuments();
  const existingMeta = await ScrapedJobMeta.countDocuments();
  const existingDetails = await ScrapedJobDetail.countDocuments();

  console.log(`Existing AiProcessedJob count: ${existingJobs}`);
  console.log(`Existing ScrapedJobMeta count: ${existingMeta}`);
  console.log(`Existing ScrapedJobDetail count: ${existingDetails}`);

  console.log("\nScraping listing page...");
  const listing = await scrapeSarkariListing();

  if (listing.jobs.length === 0) {
    console.log("❌ No jobs to test pipeline with");
    await mongoose.disconnect();
    return;
  }

  const testJob = listing.jobs[0];
  console.log(`Testing with: ${testJob.title}`);

  await ScrapedJobMeta.updateOne(
    { url: testJob.url },
    {
      $set: { title: testJob.title, lastSeenAt: new Date() },
      $setOnInsert: { firstSeenAt: new Date(), source: "sarkariresult" },
    },
    { upsert: true }
  );
  console.log("✅ ScrapedJobMeta saved");

  const detailExists = await ScrapedJobDetail.exists({ url: testJob.url });

  if (!detailExists) {
    const detail = await scrapeSarkariJobDetail(testJob.url);
    await ScrapedJobDetail.create({
      url: detail.url,
      title: detail.title,
      rawContent: detail.rawContent,
      scrapedAt: detail.scrapedAt,
      isProcessed: false,
    });
    console.log("✅ ScrapedJobDetail saved");
  } else {
    console.log("ℹ️ Detail already exists in DB — skipping");
  }

  const unprocessed = await ScrapedJobDetail.countDocuments({ isProcessed: false });
  console.log(`\nUnprocessed jobs waiting for AI: ${unprocessed}`);

  if (unprocessed > 0) {
    console.log("✅ Pipeline ready — Gemini agent will process these on next cron run");
  }

  const finalMeta = await ScrapedJobMeta.countDocuments();
  const finalDetails = await ScrapedJobDetail.countDocuments();

  console.log(`\nFinal ScrapedJobMeta count: ${finalMeta}`);
  console.log(`Final ScrapedJobDetail count: ${finalDetails}`);

  await mongoose.disconnect();
  console.log("\n✅ Full pipeline test completed");
}

testFullPipeline().catch(console.error);

