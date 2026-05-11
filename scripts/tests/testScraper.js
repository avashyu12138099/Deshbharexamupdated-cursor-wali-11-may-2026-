import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { scrapeSarkariListing } from "../sarkari/scrapeSarkariListing.js";
import { scrapeSarkariJobDetail } from "../sarkari/scrapeSarkariJobDetail.js";
import { scrapeSarkariResultDetail } from "../sarkari/scrapeSarkariResultDetail.js";
import { scrapeSarkariAdmitCardDetail } from "../sarkari/scrapeSarkariAdmitCardDetail.js";
import fs from "fs";

async function testScraper() {
  console.log("\n=== SCRAPER TEST ===\n");

  // Test 1: Listing page
  console.log("Testing listing scraper...");
  const listing = await scrapeSarkariListing();
  console.log(`✅ Jobs found: ${listing.jobs.length}`);
  console.log(`✅ Results found: ${listing.results.length}`);
  console.log(`✅ Admit Cards found: ${listing.admitCards.length}`);

  if (listing.jobs.length === 0 && listing.results.length === 0) {
    console.log("❌ CRITICAL: No data scraped from listing page");
    console.log("This means CSS selectors are wrong for sarkariresult.com.cm");
    return;
  }

  // Print first 3 of each
  console.log("\nFirst 3 Jobs:");
  listing.jobs.slice(0, 3).forEach((j) => console.log(" -", j.title, "|", j.url));

  console.log("\nFirst 3 Results:");
  listing.results
    .slice(0, 3)
    .forEach((r) => console.log(" -", r.title, "|", r.url));

  console.log("\nFirst 3 Admit Cards:");
  listing.admitCards
    .slice(0, 3)
    .forEach((a) => console.log(" -", a.title, "|", a.url));

  // Test 2: Job detail page
  if (listing.jobs.length > 0) {
    console.log("\nTesting job detail scraper...");
    const jobDetail = await scrapeSarkariJobDetail(listing.jobs[0].url);
    console.log(`✅ Job title: ${jobDetail.title}`);
    console.log(`✅ Raw content blocks: ${jobDetail.rawContent.length}`);
    if (jobDetail.rawContent.length === 0) {
      console.log("❌ WARNING: Empty rawContent — detail page selector may be wrong");
    }
  }

  // Test 3: Result detail page
  if (listing.results.length > 0) {
    console.log("\nTesting result detail scraper...");
    const resultDetail = await scrapeSarkariResultDetail(listing.results[0].url);
    console.log(`✅ Result title: ${resultDetail.title}`);
    console.log(`✅ Raw content blocks: ${resultDetail.rawContent.length}`);
  }

  // Test 4: Admit card detail page
  if (listing.admitCards.length > 0) {
    console.log("\nTesting admit card detail scraper...");
    const cardDetail = await scrapeSarkariAdmitCardDetail(listing.admitCards[0].url);
    console.log(`✅ Admit card title: ${cardDetail.title}`);
    console.log(`✅ Raw content blocks: ${cardDetail.rawContent.length}`);
  }

  // Save full output
  fs.writeFileSync(
    "scripts/tests/scraper-test-output.json",
    JSON.stringify(listing, null, 2)
  );
  console.log("\n✅ Full output saved to scripts/tests/scraper-test-output.json");
}

testScraper().catch(console.error);

