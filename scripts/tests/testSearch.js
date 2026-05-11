import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { connectDB } from "../../src/lib/db.js";
import { searchDatabase } from "../../src/lib/search/searchDatabase.js";
import { normalizeQuery } from "../../src/lib/search/normalizeQuery.js";
import mongoose from "mongoose";

async function testSearch() {
  console.log("\n=== SEARCH SYSTEM TEST ===\n");

  await connectDB();
  console.log("✅ DB connected");

  const testQueries = [
    "SSC CGL",
    "UP Police",
    "Railway RRB",
    "UPSC",
    "Bihar Police",
    "admit card 2025",
    "this query should not exist in db xyz123",
  ];

  for (const query of testQueries) {
    const normalized = normalizeQuery(query);
    console.log(`\nSearching: \"${query}\" (normalized: \"${normalized}\")`);

    const results = await searchDatabase(normalized);

    console.log(`  Jobs: ${results.jobs.length}`);
    console.log(`  Results: ${results.results.length}`);
    console.log(`  Admit Cards: ${results.admitCards.length}`);
    console.log(`  Total: ${results.totalCount}`);

    if (results.totalCount > 0) {
      console.log(`  ✅ DB search working`);
      if (results.jobs[0]) console.log(`  First job: ${results.jobs[0].title}`);
    } else {
      console.log(`  ℹ️ No results — would fall back to AI`);
    }
  }

  await mongoose.disconnect();
  console.log("\n✅ Search test completed");
}

testSearch().catch(console.error);

