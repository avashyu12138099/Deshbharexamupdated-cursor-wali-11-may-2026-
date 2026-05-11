import "dotenv/config";
import { connectDB } from "../../src/lib/db.js";
import { runGeminiResultAgent } from "../../ai/geminiResultAgent.js";
import ScrapedResultMeta from "../../src/models/result/ScrapedResultMeta.js";
import ScrapeResultDetail from "../../src/models/result/ScrapeResultDetail.js";
import { scrapeSarkariListing } from "./scrapeSarkariListing.js";
import { scrapeSarkariResultDetail } from "./scrapeSarkariResultDetail.js";
import { delay } from "./utils/delay.js";

const SOURCE = "sarkariresult";

export async function runSarkariResultPipeline() {
  console.log("🚀 Sarkari RESULT pipeline — start");

  await connectDB();
  console.log("✅ MongoDB connected (result pipeline).");

  console.log("🔍 Step 1 — scrapeSarkariListing() (results slice)");
  const listing = await scrapeSarkariListing();
  const results = listing.results || [];
  console.log(`📄 Listing returned ${results.length} result URLs.`);

  console.log("🔍 Step 2 — load existing ScrapedResultMeta for dedupe");
  const existing = await ScrapedResultMeta.find(
    { source: SOURCE },
    { url: 1 }
  ).lean();
  const existingUrlSet = new Set(existing.map((r) => r.url));

  const newRows = results.filter((r) => !existingUrlSet.has(r.url));
  console.log(
    newRows.length
      ? `🆕 ${newRows.length} new result URLs (not in meta)`
      : "✅ No new result URLs vs meta"
  );

  console.log("🔍 Step 3 — upsert ScrapedResultMeta for all listing results");
  for (const row of results) {
    try {
      await ScrapedResultMeta.updateOne(
        { url: row.url },
        {
          $set: {
            title: row.title,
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
      console.error("❌ Result meta upsert failed:", row.url, e.message);
    }
  }

  console.log("🔍 Step 4 — scrape NEW result details → ScrapeResultDetail");
  for (const row of newRows) {
    try {
      const exists = await ScrapeResultDetail.exists({ url: row.url });
      if (exists) {
        console.log("⚠️ ScrapeResultDetail already exists:", row.url);
        await delay(1000);
        continue;
      }

      console.log("🔍 Scraping result detail:", row.title, row.url);
      const detail = await scrapeSarkariResultDetail(row.url);

      if (!detail?.rawContent?.length) {
        console.warn("⚠️ Empty rawContent, skipping save:", row.url);
        await delay(1000);
        continue;
      }

      await ScrapeResultDetail.create({
        url: detail.url,
        title: detail.title || row.title,
        rawContent: detail.rawContent,
        scrapedAt: detail.scrapedAt,
      });

      console.log("✅ ScrapeResultDetail saved:", row.url);
    } catch (err) {
      console.error("❌ Result detail pipeline error:", row.url, err.message);
    }

    await delay(1000);
  }

  console.log("🤖 Step 5 — runGeminiResultAgent()");
  await runGeminiResultAgent();

  console.log("🚀 Sarkari RESULT pipeline — completed");
}
