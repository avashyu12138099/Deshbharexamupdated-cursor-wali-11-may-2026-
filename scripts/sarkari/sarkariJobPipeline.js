import "dotenv/config";
import { connectDB } from "../../src/lib/db.js";
import { runGeminiAgent } from "../../ai/geminiJobAgent.js";
import ScrapedJobMeta from "../../src/models/ScrapedJobMeta.js";
import ScrapedJobDetail from "../../src/models/ScrapedJobDetail.js";
import { scrapeSarkariListing } from "./scrapeSarkariListing.js";
import { scrapeSarkariJobDetail } from "./scrapeSarkariJobDetail.js";
import { delay } from "./utils/delay.js";

const SOURCE = "sarkariresult";

export async function runSarkariJobPipeline() {
  console.log("🚀 Sarkari JOB pipeline — start");

  await connectDB();
  console.log("✅ MongoDB connected (job pipeline).");

  console.log("🔍 Step 1 — scrapeSarkariListing()");
  const listing = await scrapeSarkariListing();
  const jobs = listing.jobs || [];
  console.log(`📄 Listing returned ${jobs.length} job URLs.`);

  console.log("🔍 Step 2 — load existing ScrapedJobMeta for dedupe");
  const existingJobs = await ScrapedJobMeta.find(
    { source: SOURCE },
    { url: 1 }
  ).lean();
  const existingUrlSet = new Set(existingJobs.map((j) => j.url));

  const newJobs = jobs.filter((j) => !existingUrlSet.has(j.url));
  console.log(
    newJobs.length
      ? `🆕 ${newJobs.length} new job URLs (not in meta)`
      : "✅ No new job URLs vs meta"
  );

  console.log("🔍 Step 3 — upsert ScrapedJobMeta for all listing jobs");
  for (const job of jobs) {
    try {
      await ScrapedJobMeta.updateOne(
        { url: job.url },
        {
          $set: {
            title: job.title,
            lastSeenAt: new Date(),
          },
          $setOnInsert: {
            firstSeenAt: new Date(),
            source: SOURCE,
          },
        },
        { upsert: true }
      );
    } catch (e) {
      console.error("❌ Meta upsert failed:", job.url, e.message);
    }
  }

  console.log("🔍 Step 4 — scrape NEW job details → ScrapedJobDetail");
  for (const job of newJobs) {
    try {
      const exists = await ScrapedJobDetail.exists({ url: job.url });
      if (exists) {
        console.log("⚠️ ScrapedJobDetail already exists:", job.url);
        await delay(1000);
        continue;
      }

      console.log("🔍 Scraping job detail:", job.title, job.url);
      const detail = await scrapeSarkariJobDetail(job.url);

      if (!detail?.rawContent?.length) {
        console.warn("⚠️ Empty rawContent, skipping save:", job.url);
        await delay(1000);
        continue;
      }

      await ScrapedJobDetail.create({
        url: detail.url,
        title: detail.title || job.title,
        rawContent: detail.rawContent,
        scrapedAt: detail.scrapedAt,
      });

      console.log("✅ ScrapedJobDetail saved:", job.url);
    } catch (err) {
      console.error("❌ Job detail pipeline error:", job.url, err.message);
    }

    await delay(1000);
  }

  console.log("🤖 Step 5 — runGeminiAgent() for unprocessed job rows");
  await runGeminiAgent();

  console.log("🚀 Sarkari JOB pipeline — completed");
}
