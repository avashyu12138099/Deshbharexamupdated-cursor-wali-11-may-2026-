import "dotenv/config";
import { writeFile } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { scrapeSarkariListing } from "./scrapeSarkariListing.js";
import { scrapeSarkariJobDetail } from "./scrapeSarkariJobDetail.js";
import { delay } from "./utils/delay.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function preview(list, n = 3) {
  return list.slice(0, n).map((x) => ({ title: x.title, url: x.url }));
}

async function main() {
  console.log("🧪 testSarkariScraper — listing…");
  const listing = await scrapeSarkariListing();

  const jobs = listing.jobs || [];
  const results = listing.results || [];
  const admitCards = listing.admitCards || [];

  console.log(
    `📊 Counts — jobs: ${jobs.length}, results: ${results.length}, admitCards: ${admitCards.length}`
  );
  console.log("📌 First 3 jobs:", JSON.stringify(preview(jobs), null, 2));
  console.log(
    "📌 First 3 results:",
    JSON.stringify(preview(results), null, 2)
  );
  console.log(
    "📌 First 3 admitCards:",
    JSON.stringify(preview(admitCards), null, 2)
  );

  let firstJobSample = null;
  if (jobs[0]?.url) {
    console.log("🧪 Scraping first job detail:", jobs[0].url);
    await delay(1000);
    const detail = await scrapeSarkariJobDetail(jobs[0].url);
    firstJobSample = {
      url: detail.url,
      title: detail.title,
      rawContentLength: detail.rawContent?.length ?? 0,
      firstBlock: detail.rawContent?.[0] ?? null,
    };
    console.log(
      `📦 First job rawContent length: ${firstJobSample.rawContentLength}`
    );
    console.log(
      "📦 First content block:",
      JSON.stringify(firstJobSample.firstBlock, null, 2)
    );
  } else {
    console.warn("⚠️ No job URLs found — skipping detail scrape.");
  }

  const outPath = path.join(__dirname, "test-output.json");
  await writeFile(
    outPath,
    JSON.stringify(
      {
        counts: {
          jobs: jobs.length,
          results: results.length,
          admitCards: admitCards.length,
        },
        previewJobs: preview(jobs),
        previewResults: preview(results),
        previewAdmitCards: preview(admitCards),
        firstJobDetail: firstJobSample,
      },
      null,
      2
    ),
    "utf8"
  );

  console.log("💾 Wrote:", outPath);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
