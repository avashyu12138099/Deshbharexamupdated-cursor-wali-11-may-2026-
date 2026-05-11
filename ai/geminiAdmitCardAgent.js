import "dotenv/config";

import { flattenRawContent } from "../src/lib/flattenRawContent.js";

import ScrapedAdmitCardDetail from "../src/models/admitCard/ScrapedAdmitCardDetail.js";
import AiProcessedAdmitCard from "../src/models/admitCard/AiProcessedAdmitCard.js";

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const API_KEY = process.env.GEMINI_API_KEY_ADMITCARD;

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

/**
 * Gemini returns importantLinks / importantDates as arrays; after normalize they become objects.
 * Filter both shapes for banned domains.
 */
function filterLinks(data) {
  if (!data) return data;

  if (Array.isArray(data.importantLinks)) {
    data.importantLinks = data.importantLinks.filter(
      (l) => l && typeof l === "object" && isValidUrl(l.linkUrl)
    );
  } else if (data.importantLinks && typeof data.importantLinks === "object") {
    Object.keys(data.importantLinks).forEach((key) => {
      if (!isValidUrl(data.importantLinks[key])) {
        data.importantLinks[key] = null;
      }
    });
  }

  if (Array.isArray(data.otherLinks)) {
    data.otherLinks = data.otherLinks.filter(
      (l) =>
        l &&
        typeof l === "object" &&
        typeof l.linkUrl === "string" &&
        isValidUrl(l.linkUrl)
    );
  } else {
    data.otherLinks = [];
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

function normalizeData(parsed) {
  const result = {
    importantLinks: {},
    importantDates: {},
    otherLinks: [],
    otherDates: [],
  };

  const links = Array.isArray(parsed.importantLinks)
    ? parsed.importantLinks
    : [];

  const dates = Array.isArray(parsed.importantDates)
    ? parsed.importantDates
    : [];

  for (const l of links) {
    if (!l || typeof l !== "object") continue;

    const name = (l.linkName || "").toLowerCase();
    const url = l.linkUrl || null;

    if (!url) continue;

    if (name.includes("admit card"))
      result.importantLinks.downloadAdmitCard = url;
    else if (name.includes("exam city"))
      result.importantLinks.checkExamCity = url;
    else if (name.includes("official"))
      result.importantLinks.officialWebsite = url;
    else if (name.includes("notification"))
      result.importantLinks.downloadNotification = url;
    else if (name.includes("syllabus"))
      result.importantLinks.downloadSyllabus = url;
    else if (name.includes("answer key"))
      result.importantLinks.downloadAnswerKey = url;
    else if (name.includes("exam notice"))
      result.importantLinks.downloadExamNotice = url;
    else if (name.includes("interview"))
      result.importantLinks.downloadInterviewLetter = url;
    else if (name.includes("pre result"))
      result.importantLinks.downloadPreResult = url;
    else if (name.includes("mains"))
      result.importantLinks.downloadMainsNotice = url;
    else result.otherLinks.push(l);
  }

  for (const d of dates) {
    if (!d || typeof d !== "object") continue;

    const name = (d.linkName || "").toLowerCase();
    const value = d.linkUrl || null;

    if (!value) continue;

    if (name.includes("exam")) result.importantDates.examDate = value;
    else if (name.includes("admit"))
      result.importantDates.admitCardsDate = value;
    else if (name.includes("last date"))
      result.importantDates.applicationDeadline = value;
    else if (name.includes("fee"))
      result.importantDates.lastDateToPayFees = value;
    else result.otherDates.push(d);
  }

  return {
    ...parsed,
    ...result,
  };
}

async function callGemini(prompt) {
  if (!API_KEY) {
    throw new Error("GEMINI_API_KEY_ADMITCARD is not set");
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${API_KEY}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: { temperature: 0.2 },
      }),
    }
  );

  const data = await res.json();
  if (data.error) throw new Error(data.error.message);

  return data.candidates?.[0]?.content?.parts?.[0]?.text || "";
}

function buildPrompt(cleanText) {
  return `
Extract structured data from a government exam ADMIT CARD page.

--------------------------------
OUTPUT RULES (CRITICAL):
--------------------------------
1. Return ONLY valid JSON. No markdown, no code fences, no backticks, no commentary.
2. If a field is not clearly in the text, use null (use [] only for empty arrays).
3. DO NOT invent or guess values.
4. Ignore Telegram, WhatsApp, t.me, wa.me, and social / aggregator links (sarkariresult, rojgarresult, facebook, twitter, instagram, youtube).

--------------------------------
ADMIT CARD FIELDS:
--------------------------------
- title (required when derivable from page — official heading / exam name)
- description
- location: { city, state }
- importantDates: [ { linkName, linkUrl } ]
- importantLinks: [ { linkName, linkUrl } ]
- otherLinks: [ { linkName, linkUrl } ]
- otherDates: [ { linkName, linkUrl } ]
- applicationFees: { General, OBC, SC_ST }
- ageLimit: {
    lowerLimit: { General, OBC, SC_ST },
    upperLimit: { General, OBC, SC_ST }
  }
- totalPost (number or null)

--------------------------------
TARGET JSON SHAPE:
--------------------------------
{
  "title": null,
  "description": null,
  "location": { "city": null, "state": null },
  "importantDates": [],
  "importantLinks": [],
  "otherLinks": [],
  "otherDates": [],
  "applicationFees": { "General": null, "OBC": null, "SC_ST": null },
  "ageLimit": {
    "lowerLimit": { "General": null, "OBC": null, "SC_ST": null },
    "upperLimit": { "General": null, "OBC": null, "SC_ST": null }
  },
  "totalPost": null
}

TEXT:

${cleanText}

Return ONLY the JSON object.
`;
}

export async function runGeminiAdmitCardAgent() {
  console.log("🤖 Gemini ADMIT CARD batch start");

  const cards = await ScrapedAdmitCardDetail.find({
    isProcessed: false,
  })
    .sort({ scrapedAt: 1 })
    .limit(4);

  for (const card of cards) {
    console.log("🤖 Processing:", card.url);

    try {
      const cleanText = flattenRawContent(card.rawContent);

      const prompt = buildPrompt(cleanText);

      let responseText;
      try {
        responseText = await callGemini(prompt);
      } catch (geminiErr) {
        console.error("⚠️ Gemini API failed:", card.url, geminiErr.message);
        card.aiFailedAt = new Date();
        card.aiError = geminiErr.message || String(geminiErr);
        try {
          await card.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapedAdmitCardDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      const parsed = safeJsonParse(responseText);

      if (!parsed) {
        card.aiFailedAt = new Date();
        card.aiError = "Invalid JSON from Gemini";
        try {
          await card.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapedAdmitCardDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      try {
        if (!parsed.title) {
          throw new Error("Gemini returned empty admit card data - no title");
        }
      } catch (validationErr) {
        card.aiFailedAt = new Date();
        card.aiError = validationErr.message;
        try {
          await card.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapedAdmitCardDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      let cleanData = filterLinks(parsed);

      cleanData = normalizeData(cleanData);

      try {
        await AiProcessedAdmitCard.updateOne(
          { sourceUrl: card.url },
          {
            $set: {
              ...cleanData,
              sourceUrl: card.url,
              aiProcessedAt: new Date(),
            },
          },
          { upsert: true }
        );
      } catch (dbErr) {
        console.error(
          "⚠️ AiProcessedAdmitCard upsert failed:",
          card.url,
          dbErr.message
        );
        card.aiFailedAt = new Date();
        card.aiError = dbErr.message || String(dbErr);
        try {
          await card.save();
        } catch (saveErr) {
          console.error("⚠️ Failed to save ScrapedAdmitCardDetail:", saveErr.message);
        }
        await sleep(2000);
        continue;
      }

      card.isProcessed = true;
      card.aiProcessedAt = new Date();

      try {
        await card.save();
      } catch (saveErr) {
        console.error(
          "⚠️ Failed to mark ScrapedAdmitCardDetail processed:",
          saveErr.message
        );
      }

      console.log("✅ AI success:", card.url);
    } catch (err) {
      console.error("⚠️ AI failed:", card.url);
      console.error(err.message);

      card.aiFailedAt = new Date();
      card.aiError = err.message || String(err);
      try {
        await card.save();
      } catch (saveErr) {
        console.error(
          "⚠️ Failed to save ScrapedAdmitCardDetail after error:",
          saveErr.message
        );
      }
    }

    await sleep(2000);
  }

  console.log("🤖 Gemini ADMIT CARD batch completed");
}
