import "dotenv/config";
import ScrapedJobDetail from "../src/models/ScrapedJobDetail.js";
import AiProcessedJob from "../src/models/AiProcessedJob.js";
import { flattenRawContent } from "../src/lib/flattenRawContent.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const API_KEY = process.env.GEMINI_API_KEY;

const bannedDomains = [
  "telegram",
  "whatsapp",
  "t.me",
  "wa.me",
  "sarkariresult",
  "rojgarresult",
  "facebook",
  "twitter",
  "instagram",
  "youtube",
  "youtu.be",
];

function isBannedUrl(url) {
  if (!url || typeof url !== "string") return true;
  const lower = url.toLowerCase();
  return bannedDomains.some((d) => lower.includes(d));
}

/** Strip banned domains from importantLinks (object) and otherLinks (array). */
function filterJobLinks(data) {
  if (!data || typeof data !== "object") return data;

  if (data.importantLinks && typeof data.importantLinks === "object") {
    for (const key of Object.keys(data.importantLinks)) {
      const v = data.importantLinks[key];
      if (isBannedUrl(v)) {
        data.importantLinks[key] = null;
      }
    }
  }

  if (Array.isArray(data.otherLinks)) {
    data.otherLinks = data.otherLinks.filter(
      (l) =>
        l &&
        typeof l === "object" &&
        typeof l.linkUrl === "string" &&
        !isBannedUrl(l.linkUrl)
    );
  } else {
    data.otherLinks = [];
  }

  return data;
}

function safeJsonParse(text) {
  try {
    return JSON.parse(text);
  } catch {}

  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;

  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}

async function callGemini(prompt) {
  if (!API_KEY) {
    throw new Error("GEMINI_API_KEY is not set");
  }

  const res = await fetch(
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

  const data = await res.json();
  if (data.error) throw new Error(data.error.message);

  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

function buildPrompt(cleanText) {
  return `
You are a STRICT data extraction engine for government job notifications.

Extract information from the RAW TEXT below into ONE JSON object.

--------------------------------
OUTPUT RULES (CRITICAL):
--------------------------------
1. Return ONLY valid JSON. No markdown, no code fences, no backticks, no commentary.
2. If a field is not clearly present in the text, use null (use [] only where the schema expects an array).
3. DO NOT invent, guess, or infer missing values.
4. Ignore Telegram, WhatsApp, social media, and any links containing:
   telegram, whatsapp, t.me, wa.me, facebook, twitter, instagram, youtube, youtu.be,
   sarkariresult, rojgarresult (aggregator / internal mirrors).

--------------------------------
FIELDS TO EXTRACT:
--------------------------------
- title
- description
- location: { city, state }
- importantDates: {
    applicationDeadline,
    lastDateToPayFees,
    examDate,
    admitCardsDate
  }
- importantLinks: {
    applyOnline,
    officialNotification,
    officialWebsite
  }
- applicationFees: { General, OBC, SC_ST }
- ageLimit: {
    lowerLimit: { General, OBC, SC_ST },
    upperLimit: { General, OBC, SC_ST }
  }
- totalPost (number or null)
- postClassification: [
    { postName, numberOfPosts, eligibilityCriteria: [string] }
  ]
- fillingProcedure: [ string ]
- otherLinks: [ { linkName, linkUrl } ]

You may rewrite "description" in clear professional language ONLY when it summarizes text that is actually present.

--------------------------------
TARGET JSON SHAPE:
--------------------------------
{
  "title": null,
  "description": null,
  "location": { "city": null, "state": null },
  "importantDates": {
    "applicationDeadline": null,
    "lastDateToPayFees": null,
    "examDate": null,
    "admitCardsDate": null
  },
  "importantLinks": {
    "applyOnline": null,
    "officialNotification": null,
    "officialWebsite": null
  },
  "otherLinks": [],
  "applicationFees": { "General": null, "OBC": null, "SC_ST": null },
  "ageLimit": {
    "lowerLimit": { "General": null, "OBC": null, "SC_ST": null },
    "upperLimit": { "General": null, "OBC": null, "SC_ST": null }
  },
  "totalPost": null,
  "postClassification": [],
  "fillingProcedure": []
}

--------------------------------
RAW RECRUITMENT TEXT:
--------------------------------
${cleanText}

--------------------------------
Return ONLY the JSON object.
`;
}

export async function runGeminiAgent() {
  console.log("🤖 Gemini batch start");

  const jobs = await ScrapedJobDetail.find({
    isProcessed: false,
  })
    .sort({ scrapedAt: 1 })
    .limit(4);

  for (const job of jobs) {
    console.log("🤖 Processing:", job.url);

    try {
      const cleanText = flattenRawContent(job.rawContent);
      const prompt = buildPrompt(cleanText);

      let responseText;
      try {
        responseText = await callGemini(prompt);
      } catch (geminiErr) {
        console.error("⚠️ Gemini API failed:", job.url, geminiErr.message);
        job.aiFailedAt = new Date();
        job.aiError = geminiErr.message || String(geminiErr);
        try {
          await job.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapedJobDetail after API error:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      const parsed = safeJsonParse(responseText);

      if (!parsed) {
        job.aiFailedAt = new Date();
        job.aiError = "Invalid JSON from Gemini";
        try {
          await job.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapedJobDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      try {
        if (!parsed.title && !parsed.description) {
          throw new Error("Gemini returned empty job data");
        }
      } catch (validationErr) {
        job.aiFailedAt = new Date();
        job.aiError = validationErr.message;
        try {
          await job.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapedJobDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      filterJobLinks(parsed);

      try {
        await AiProcessedJob.updateOne(
          { sourceUrl: job.url },
          {
            $set: {
              ...parsed,
              sourceUrl: job.url,
              aiProcessedAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch (dbErr) {
        console.error("⚠️ AiProcessedJob upsert failed:", job.url, dbErr.message);
        job.aiFailedAt = new Date();
        job.aiError = dbErr.message || String(dbErr);
        try {
          await job.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapedJobDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      job.isProcessed = true;
      job.aiProcessedAt = new Date();
      try {
        await job.save();
      } catch (saveErr) {
        console.error("⚠️ Failed to mark ScrapedJobDetail processed:", saveErr.message);
      }

      console.log("✅ AI success:", job.url);
    } catch (err) {
      console.error("⚠️ AI failed:", job.url);
      console.error(err.message);

      job.aiFailedAt = new Date();
      job.aiError = err.message || String(err);
      try {
        await job.save();
      } catch (saveErr) {
        console.error("⚠️ Failed to save ScrapedJobDetail after error:", saveErr.message);
      }
    }

    await sleep(2000);
  }

  console.log("🤖 Gemini batch completed");
}
