import { NextResponse } from "next/server";
import { connectDB } from "@/lib/db";
import AiProcessedJob from "@/models/AiProcessedJob";
import AiProcessedResult from "@/models/result/AiProcessedResult";
import AiProcessedAdmitCard from "@/models/admitCard/AiProcessedAdmitCard";
import {
  normalizeQuery,
  isQueryTooShort,
  isQueryTooLong,
} from "@/lib/search/normalizeQuery";
import { searchDatabase } from "@/lib/search/searchDatabase";
import { searchWithAI } from "@/lib/search/searchWithAI";
import { getFromCache, saveToCache } from "@/lib/search/searchCache";

export async function GET(req) {
  try {
    const { searchParams } = new URL(req.url);
    const rawQuery = searchParams.get("q") || "";

    if (isQueryTooShort(rawQuery)) {
      return NextResponse.json(
        { success: false, message: "Please enter at least 2 characters" },
        { status: 400 }
      );
    }

    if (isQueryTooLong(rawQuery)) {
      return NextResponse.json(
        { success: false, message: "Query is too long" },
        { status: 400 }
      );
    }

    const normalized = normalizeQuery(rawQuery);
    if (!normalized || normalized.length < 2) {
      return NextResponse.json(
        { success: false, message: "Please enter at least 2 characters" },
        { status: 400 }
      );
    }

    await connectDB();

    const cached = await getFromCache(normalized);
    if (cached) {
      const jobIds = cached.dbResults?.jobs || [];
      const resultIds = cached.dbResults?.results || [];
      const admitIds = cached.dbResults?.admitCards || [];

      const [jobs, results, admitCards] = await Promise.all([
        jobIds.length
          ? AiProcessedJob.find({ _id: { $in: jobIds } }).lean()
          : [],
        resultIds.length
          ? AiProcessedResult.find({ _id: { $in: resultIds } }).lean()
          : [],
        admitIds.length
          ? AiProcessedAdmitCard.find({ _id: { $in: admitIds } }).lean()
          : [],
      ]);

      return NextResponse.json({
        success: true,
        source: "cache",
        query: rawQuery,
        results: {
          jobs,
          results,
          admitCards,
          aiAnswer: cached.aiAnswer || null,
        },
        message: "Results from cache",
      });
    }

    const dbSearchResults = await searchDatabase(normalized);

    if (dbSearchResults.totalCount >= 2) {
      saveToCache({
        query: normalized,
        normalizedQuery: normalized,
        source: "db",
        resultType: "mixed",
        dbResults: {
          jobs: dbSearchResults.jobs.map((j) => j._id),
          results: dbSearchResults.results.map((r) => r._id),
          admitCards: dbSearchResults.admitCards.map((a) => a._id),
        },
        aiAnswer: null,
      });

      return NextResponse.json({
        success: true,
        source: "db",
        query: rawQuery,
        results: {
          jobs: dbSearchResults.jobs,
          results: dbSearchResults.results,
          admitCards: dbSearchResults.admitCards,
          aiAnswer: null,
        },
        message: `Found ${dbSearchResults.totalCount} results`,
      });
    }

    const aiAnswer = await searchWithAI(rawQuery);

    saveToCache({
      query: normalized,
      normalizedQuery: normalized,
      source: aiAnswer ? "ai" : "db",
      resultType: aiAnswer ? "ai_answer" : "mixed",
      dbResults: {
        jobs: dbSearchResults.jobs.map((j) => j._id),
        results: dbSearchResults.results.map((r) => r._id),
        admitCards: dbSearchResults.admitCards.map((a) => a._id),
      },
      aiAnswer: aiAnswer || null,
    });

    return NextResponse.json({
      success: true,
      source: aiAnswer ? "ai" : "db",
      query: rawQuery,
      results: {
        jobs: dbSearchResults.jobs,
        results: dbSearchResults.results,
        admitCards: dbSearchResults.admitCards,
        aiAnswer: aiAnswer || null,
      },
      message: aiAnswer ? "AI Search result" : "Limited results found",
    });
  } catch (error) {
    console.error("Search API error:", error);
    return NextResponse.json(
      { success: false, message: "Search failed. Please try again." },
      { status: 500 }
    );
  }
}
