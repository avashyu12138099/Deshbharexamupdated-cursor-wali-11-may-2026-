import AiProcessedJob from "../../models/AiProcessedJob.js";
import AiProcessedResult from "../../models/result/AiProcessedResult.js";
import AiProcessedAdmitCard from "../../models/admitCard/AiProcessedAdmitCard.js";

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function searchDatabase(normalizedQuery) {
  const results = {
    jobs: [],
    results: [],
    admitCards: [],
    totalCount: 0,
    source: "db",
  };

  try {
    const textSearchQuery = { $text: { $search: normalizedQuery } };
    const textScoreProjection = { score: { $meta: "textScore" } };
    const textScoreSort = { score: { $meta: "textScore" } };

    let jobsText = [];
    let resultsText = [];
    let admitCardsText = [];

    try {
      [jobsText, resultsText, admitCardsText] = await Promise.all([
        AiProcessedJob.find(textSearchQuery, textScoreProjection)
          .sort(textScoreSort)
          .limit(5)
          .lean(),
        AiProcessedResult.find(textSearchQuery, textScoreProjection)
          .sort(textScoreSort)
          .limit(5)
          .lean(),
        AiProcessedAdmitCard.find(textSearchQuery, textScoreProjection)
          .sort(textScoreSort)
          .limit(5)
          .lean(),
      ]);
    } catch (textErr) {
      console.warn("Text search unavailable:", textErr.message);
    }

    results.jobs = jobsText;
    results.results = resultsText;
    results.admitCards = admitCardsText;
    results.totalCount =
      jobsText.length + resultsText.length + admitCardsText.length;

    if (results.totalCount === 0) {
      const words = normalizedQuery.split(" ").filter((w) => w.length > 2);
      if (words.length === 0) return results;

      const regexPattern = words.map((w) => `(?=.*${escapeRegex(w)})`).join("");
      const regex = new RegExp(regexPattern, "i");

      const regexQuery = {
        $or: [
          { title: { $regex: regex } },
          { description: { $regex: regex } },
        ],
      };

      const resultRegexQuery = {
        $or: [
          { examName: { $regex: regex } },
          { description: { $regex: regex } },
          { title: { $regex: regex } },
        ],
      };

      const [jobsRegex, resultsRegex, admitCardsRegex] = await Promise.all([
        AiProcessedJob.find(regexQuery).limit(5).lean(),
        AiProcessedResult.find(resultRegexQuery).limit(5).lean(),
        AiProcessedAdmitCard.find(regexQuery).limit(5).lean(),
      ]);

      results.jobs = jobsRegex;
      results.results = resultsRegex;
      results.admitCards = admitCardsRegex;
      results.totalCount =
        jobsRegex.length + resultsRegex.length + admitCardsRegex.length;
    }
  } catch (error) {
    console.error("DB search error:", error.message);
  }

  return results;
}
