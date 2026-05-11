import "dotenv/config";

import { flattenRawContent } from "../src/lib/flattenRawContent.js";
import ScrapeResultDetail from "../src/models/result/ScrapeResultDetail.js";
import AiProcessedResult from "../src/models/result/AiProcessedResult.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const API_KEY = process.env.GEMINI_API_KEY_RESULT;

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

function isValidUrl(url) {
  if (!url || typeof url !== "string") return false;
  const lower = url.toLowerCase();
  return !bannedDomains.some((d) => lower.includes(d));
}

function filterLinks(data) {
  if (!data) return data;

  if (Array.isArray(data.importantLinks)) {
    data.importantLinks = data.importantLinks.filter(
      (l) => l && typeof l === "object" && isValidUrl(l.linkUrl)
    );
  }

  if (Array.isArray(data.otherLinks)) {
    data.otherLinks = data.otherLinks.filter(
      (l) => l && typeof l === "object" && isValidUrl(l.linkUrl)
    );
  }

  if (Array.isArray(data.importantDates)) {
    data.importantDates = data.importantDates.filter(
      (d) => d && typeof d === "object" && isValidUrl(d.linkUrl)
    );
  }

  if (Array.isArray(data.otherDates)) {
    data.otherDates = data.otherDates.filter(
      (d) => d && typeof d === "object" && isValidUrl(d.linkUrl)
    );
  }

  return data;
}

/**
 * Maps Gemini link rows into the driver's nested shape (single object in array).
 * Priority matches task spec; remaining rows go to otherLinks.
 */
function normalizeData(parsed) {
  const result = {
    importantDates: [{}],
    importantLinks: [{}],
    otherLinks: [],
    otherDates: [],
  };

  const dateObj = {};
  const linkObj = {};

  const dates = parsed.importantDates || [];
  const links = parsed.importantLinks || [];

  for (const d of dates) {
    if (!d || typeof d !== "object") continue;
    const name = (d.linkName || "").toLowerCase();

    if (name.includes("exam")) dateObj.examDate = d.linkUrl;
    else if (name.includes("result")) dateObj.resultDate = d.linkUrl;
    else if (name.includes("admit")) dateObj.admitCardsDate = d.linkUrl;
    else if (name.includes("last date")) dateObj.applicationDeadline = d.linkUrl;
    else if (name.includes("fee")) dateObj.lastDateToPayFees = d.linkUrl;
    else result.otherDates.push(d);
  }

  for (const l of links) {
    if (!l || typeof l !== "object") continue;
    const name = (l.linkName || "").toLowerCase();

    if (name.includes("download result")) linkObj.downloadResult = l.linkUrl;
    else if (name.includes("notification"))
      linkObj.downloadNotification = l.linkUrl;
    else if (name.includes("admit card")) linkObj.downloadAdmitCard = l.linkUrl;
    else if (name.includes("official")) linkObj.officialWebsite = l.linkUrl;
    else if (name.includes("answer key")) linkObj.downloadAnswerKey = l.linkUrl;
    else if (name.includes("interview"))
      linkObj.downloadInterviewLetter = l.linkUrl;
    else if (name.includes("merit")) linkObj.downloadMeritList = l.linkUrl;
    else if (name.includes("exam notice"))
      linkObj.downloadExamNotice = l.linkUrl;
    else if (name.includes("pre result"))
      linkObj.downloadPreResult = l.linkUrl;
    else if (name.includes("main result"))
      linkObj.downloadMainResult = l.linkUrl;
    else result.otherLinks.push(l);
  }

  result.importantDates = [dateObj];
  result.importantLinks = [linkObj];

  return {
    ...parsed,
    ...result,
  };
}

async function callGemini(prompt) {
  if (!API_KEY) {
    throw new Error("GEMINI_API_KEY_RESULT is not set");
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.2,
        },
      }),
    }
  );

  const data = await res.json();
  if (data.error) throw new Error(data.error.message);

  return data.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
}

function buildPrompt(cleanText) {
  return `
Extract structured data for a government exam RESULT page.

--------------------------------
OUTPUT RULES (CRITICAL):
--------------------------------
1. Return ONLY valid JSON. No markdown, no code fences, no backticks, no commentary.
2. If a field is not clearly in the text, use null (use [] only for empty arrays).
3. DO NOT invent or guess values.
4. Ignore Telegram, WhatsApp, t.me, wa.me, and social / aggregator links (sarkariresult, rojgarresult, facebook, twitter, instagram, youtube).

--------------------------------
REQUIRED & RESULT-SPECIFIC FIELDS:
--------------------------------
- examName (required string when present in page — must reflect the official exam name from the text)
- resultDate
- resultType (e.g. "Final Result", "Mains Result", "Written Test Result") — or null
- description
- title
- location: { city, state }
- importantDates: [ { linkName, linkUrl } ]
- importantLinks: [ { linkName, linkUrl } ]
- otherLinks: [ { linkName, linkUrl } ]
- otherDates: [ { linkName, linkUrl } ]

--------------------------------
TARGET JSON SHAPE:
--------------------------------
{
  "title": null,
  "description": null,
  "examName": null,
  "resultDate": null,
  "resultType": null,
  "location": { "city": null, "state": null },
  "importantDates": [],
  "importantLinks": [],
  "otherLinks": [],
  "otherDates": []
}

TEXT:

${cleanText}

Return ONLY the JSON object.
`;
}

export async function runGeminiResultAgent() {
  console.log("🤖 Gemini RESULT batch start");

  const results = await ScrapeResultDetail.find({
    isProcessed: false,
  })
    .sort({ scrapedAt: 1 })
    .limit(4);

  for (const result of results) {
    console.log("🤖 Processing:", result.url);

    try {
      const cleanText = flattenRawContent(result.rawContent);

      const prompt = buildPrompt(cleanText);

      let responseText;
      try {
        responseText = await callGemini(prompt);
      } catch (geminiErr) {
        console.error("⚠️ Gemini API failed:", result.url, geminiErr.message);
        result.aiFailedAt = new Date();
        result.aiError = geminiErr.message || String(geminiErr);
        try {
          await result.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapeResultDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      const parsed = safeJsonParse(responseText);

      if (!parsed) {
        result.aiFailedAt = new Date();
        result.aiError = "Invalid JSON from Gemini";
        try {
          await result.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapeResultDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      try {
        if (!parsed.examName) {
          throw new Error("Gemini returned empty result data - no examName");
        }
      } catch (validationErr) {
        result.aiFailedAt = new Date();
        result.aiError = validationErr.message;
        try {
          await result.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapeResultDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      let cleanData = filterLinks(parsed);

      cleanData = normalizeData(cleanData);

      try {
        await AiProcessedResult.updateOne(
          { sourceUrl: result.url },
          {
            $set: {
              ...cleanData,
              sourceUrl: result.url,
              aiProcessedAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch (dbErr) {
        console.error("⚠️ AiProcessedResult upsert failed:", result.url, dbErr.message);
        result.aiFailedAt = new Date();
        result.aiError = dbErr.message || String(dbErr);
        try {
          await result.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapeResultDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      result.isProcessed = true;
      result.aiProcessedAt = new Date();
      try {
        await result.save();
      } catch (saveErr) {
        console.error("⚠️ Failed to mark ScrapeResultDetail processed:", saveErr.message);
      }

      console.log("✅ AI success:", result.url);
    } catch (err) {
      console.error("⚠️ AI failed:", result.url);
      console.error(err.message);

      result.aiFailedAt = new Date();
      result.aiError = err.message || String(err);
      try {
        await result.save();
      } catch (saveErr) {
        console.error("⚠️ Failed to save ScrapeResultDetail after error:", saveErr.message);
      }
    }

    await sleep(2000);
  }

  console.log("🤖 Gemini RESULT batch completed");
}
