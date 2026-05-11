import mongoose from "mongoose";

const SearchCacheSchema = new mongoose.Schema(
  {
    query: {
      type: String,
      required: true,
      unique: true,
      index: true,
      lowercase: true,
      trim: true,
    },
    normalizedQuery: {
      type: String,
      required: true,
    },
    source: {
      type: String,
      enum: ["db", "ai", "cache"],
      required: true,
    },
    resultType: {
      type: String,
      enum: ["jobs", "results", "admitCards", "mixed", "ai_answer"],
      required: true,
    },
    dbResults: {
      jobs: [
        { type: mongoose.Schema.Types.ObjectId, ref: "AiProcessedJob" },
      ],
      results: [
        { type: mongoose.Schema.Types.ObjectId, ref: "AiProcessedResult" },
      ],
      admitCards: [
        { type: mongoose.Schema.Types.ObjectId, ref: "AiProcessedAdmitCard" },
      ],
    },
    aiAnswer: {
      type: String,
      default: null,
    },
    hits: {
      type: Number,
      default: 1,
    },
    lastSearchedAt: {
      type: Date,
      default: Date.now,
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    },
  },
  { timestamps: true }
);

SearchCacheSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.models.SearchCache ||
  mongoose.model("SearchCache", SearchCacheSchema);
