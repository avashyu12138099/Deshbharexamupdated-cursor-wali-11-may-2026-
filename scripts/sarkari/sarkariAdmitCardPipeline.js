import "dotenv/config";
import { connectDB } from "../../src/lib/db.js";
import { runGeminiAdmitCardAgent } from "../../ai/geminiAdmitCardAgent.js";
import ScrapedAdmitCardMeta from "../../src/models/admitCard/ScrapeAdmitCardMeta.js";
import ScrapedAdmitCardDetail from "../../src/models/admitCard/ScrapedAdmitCardDetail.js";
import { scrapeSarkariListing } from "./scrapeSarkariListing.js";
import { scrapeSarkariAdmitCardDetail } from "./scrapeSarkariAdmitCardDetail.js";
import { delay } from "./utils/delay.js";

const SOURCE = "sarkariresult";

export async function runSarkariAdmitCardPipeline() {
  console.log("🚀 Sarkari ADMIT CARD pipeline — start");

  await connectDB();
  console.log("✅ MongoDB connected (admit card pipeline).");

  console.log("🔍 Step 1 — scrapeSarkariListing() (admit cards slice)");
  const listing = await scrapeSarkariListing();
  const admitCards = listing.admitCards || [];
  console.log(`📄 Listing returned ${admitCards.length} admit card URLs.`);

  console.log("🔍 Step 2 — load existing ScrapedAdmitCardMeta for dedupe");
  const existing = await ScrapedAdmitCardMeta.find(
    { source: SOURCE },
    { url: 1 }
  ).lean();
  const existingUrlSet = new Set(existing.map((c) => c.url));

  const newRows = admitCards.filter((c) => !existingUrlSet.has(c.url));
  console.log(
    newRows.length
      ? `🆕 ${newRows.length} new admit card URLs (not in meta)`
      : "✅ No new admit card URLs vs meta"
  );

  console.log("🔍 Step 3 — upsert ScrapedAdmitCardMeta for all listing rows");
  for (const row of admitCards) {
    try {
      await ScrapedAdmitCardMeta.updateOne(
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
      console.error("❌ Admit meta upsert failed:", row.url, e.message);
    }
  }

  console.log(
    "🔍 Step 4 — scrape NEW admit card details → ScrapedAdmitCardDetail"
  );
  for (const row of newRows) {
    try {
      const exists = await ScrapedAdmitCardDetail.exists({ url: row.url });
      if (exists) {
        console.log("⚠️ ScrapedAdmitCardDetail already exists:", row.url);
        await delay(1000);
        continue;
      }

      console.log("🔍 Scraping admit card detail:", row.title, row.url);
      const detail = await scrapeSarkariAdmitCardDetail(row.url);

      if (!detail?.rawContent?.length) {
        console.warn("⚠️ Empty rawContent, skipping save:", row.url);
        await delay(1000);
        continue;
      }

      await ScrapedAdmitCardDetail.create({
        url: detail.url,
        title: detail.title || row.title,
        rawContent: detail.rawContent,
        scrapedAt: detail.scrapedAt,
      });

      console.log("✅ ScrapedAdmitCardDetail saved:", row.url);
    } catch (err) {
      console.error(
        "❌ Admit card detail pipeline error:",
        row.url,
        err.message
      );
    }

    await delay(1000);
  }

  console.log("🤖 Step 5 — runGeminiAdmitCardAgent()");
  await runGeminiAdmitCardAgent();

  console.log("🚀 Sarkari ADMIT CARD pipeline — completed");
}
