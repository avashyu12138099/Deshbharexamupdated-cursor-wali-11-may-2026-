import mongoose, { Schema } from "mongoose";

const importantLinkItemSchema = new Schema(
  {
    downloadResult: { type: String },
    downloadNotification: { type: String },
    officialWebsite: { type: String },
    downloadAdmitCard: { type: String },
    downloadExamNotice: { type: String },
    downloadInterviewLetter: { type: String },
    downloadAnswerKey: { type: String },
    downloadPreResult: { type: String },
    downloadMainResult: { type: String },
    downloadMeritList: { type: String },
  },
  { _id: false }
);

const AiProcessedResultSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
    },
    description: {
      type: String,
      required: true,
    },

    examName: {
      type: String,
      required: true,
    },

    resultDate: String,

    location: {
      city: String,
      state: String,
    },

    resultType: String,

    importantDates: [
      {
        examDate: String,
        resultDate: String,
        admitCardsDate: String,
        applicationDeadline: String,
        lastDateToPayFees: String,
      },
    ],

    importantLinks: [importantLinkItemSchema],

    otherLinks: [
      {
        linkName: String,
        linkUrl: String,
      },
    ],

    otherDates: [
      {
        linkName: String,
        linkUrl: String,
      },
    ],

    sourceUrl: {
      type: String,
      required: true,
      unique: true,
    },

    aiProcessedAt: Date,
  },
  { timestamps: true }
);

AiProcessedResultSchema.index({
  examName: "text",
  description: "text",
  title: "text",
});

export default mongoose.models.AiProcessedResult ||
  mongoose.model("AiProcessedResult", AiProcessedResultSchema);
