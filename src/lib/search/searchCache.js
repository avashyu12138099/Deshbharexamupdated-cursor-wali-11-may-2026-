import SearchCache from "../../models/SearchCache.js";

export async function getFromCache(normalizedQuery) {
  try {
    const cached = await SearchCache.findOne({ query: normalizedQuery });
    if (!cached) return null;

    await SearchCache.updateOne(
      { query: normalizedQuery },
      {
        $inc: { hits: 1 },
        $set: { lastSearchedAt: new Date() },
      }
    );

    return cached;
  } catch (error) {
    console.error("Cache read error:", error.message);
    return null;
  }
}

export async function saveToCache({
  query,
  normalizedQuery,
  source,
  resultType,
  dbResults,
  aiAnswer,
}) {
  try {
    await SearchCache.findOneAndUpdate(
      { query: normalizedQuery },
      {
        $set: {
          query: normalizedQuery,
          normalizedQuery,
          source,
          resultType,
          dbResults: dbResults || { jobs: [], results: [], admitCards: [] },
          aiAnswer: aiAnswer || null,
          lastSearchedAt: new Date(),
          expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
        },
        $inc: { hits: 1 },
      },
      { upsert: true, new: true }
    );
  } catch (error) {
    console.error("Cache write error:", error.message);
  }
}
