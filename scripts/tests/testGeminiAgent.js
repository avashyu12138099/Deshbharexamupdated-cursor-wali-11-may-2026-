import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });

import { scrapeSarkariListing } from "../sarkari/scrapeSarkariListing.js";
import { scrapeSarkariJobDetail } from "../sarkari/scrapeSarkariJobDetail.js";
import { flattenRawContent } from "../../src/lib/flattenRawContent.js";

async function testGeminiAgent() {
  console.log("\n=== GEMINI AGENT TEST ===\n");

  console.log("GEMINI_API_KEY present:", !!process.env.GEMINI_API_KEY);

  if (!process.env.GEMINI_API_KEY) {
    console.log("❌ GEMINI_API_KEY missing in .env.local");
    return;
  }

  // Get a real job from live site
  console.log("Fetching live job listing...");
  const listing = await scrapeSarkariListing();

  if (listing.jobs.length === 0) {
    console.log("❌ No jobs found to test with");
    return;
  }

  const firstJob = listing.jobs[0];
  console.log(`Testing with job: ${firstJob.title}`);

  const detail = await scrapeSarkariJobDetail(firstJob.url);
  const cleanText = flattenRawContent(detail.rawContent);

  console.log(`Clean text length: ${cleanText.length} characters`);

  // Call Gemini directly
  const API_KEY = process.env.GEMINI_API_KEY;

  const prompt = `
Extract structured data from this government job posting.
Return ONLY valid JSON with these fields:
{
  "title": "string or null",
  "description": "string or null",
  "totalPost": "number or null",
  "importantDates": {
    "applicationDeadline": "string or null",
    "examDate": "string or null"
  },
  "importantLinks": {
    "applyOnline": "string or null",
    "officialWebsite": "string or null"
  }
}

TEXT:
${cleanText.substring(0, 3000)}
`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.1 },
        }),
      }
    );

    const data = await response.json();

    if (data.error) {
      console.log("❌ Gemini API error:", data.error.message);
      return;
    }

    const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    console.log("\n✅ Gemini responded successfully");
    console.log("Raw response preview:", text?.substring(0, 500));

    // Try to parse
    let parsed = null;
    try {
      parsed = JSON.parse(text);
    } catch {
      const match = text?.match(/\{[\s\S]*\}/);
      if (match) parsed = JSON.parse(match[0]);
    }

    if (parsed) {
      console.log("\n✅ JSON parsed successfully");
      console.log("Title:", parsed.title);
      console.log("Total Posts:", parsed.totalPost);
      console.log("Application Deadline:", parsed.importantDates?.applicationDeadline);
      console.log("Apply Link:", parsed.importantLinks?.applyOnline);
    } else {
      console.log("❌ JSON parsing failed");
    }
  } catch (error) {
    console.log("❌ Gemini call failed:", error.message);
  }
}

testGeminiAgent().catch(console.error);

