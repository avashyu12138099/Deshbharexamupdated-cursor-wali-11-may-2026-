"use client";

import React from "react";
import Link from "next/link";
import { useSelector } from "react-redux";
import {
  Briefcase,
  CheckSquare,
  FileText,
  Sparkles,
  Loader2,
} from "lucide-react";

const PRIMARY = "#6ec1d1";

export default function SearchResults() {
  const { results, source, isLoading, error, hasSearched, query } = useSelector(
    (store) => store.search
  );

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <Loader2 className="animate-spin text-[#6ec1d1]" size={32} />
        <span className="ml-3 text-neutral-600">Searching...</span>
      </div>
    );
  }

  if (error) {
    return <div className="text-center py-8 text-red-500">{error}</div>;
  }

  if (!hasSearched) return null;

  const hasDbResults =
    results.jobs.length > 0 ||
    results.results.length > 0 ||
    results.admitCards.length > 0;

  const showAiBadge =
    source === "ai" || (source === "cache" && results.aiAnswer);

  return (
    <div className="max-w-4xl mx-auto px-4 py-6">
      <div className="flex items-center gap-2 mb-4">
        {showAiBadge ? (
          <span
            className="flex items-center gap-1 px-3 py-1 rounded-full text-xs font-semibold text-white"
            style={{ backgroundColor: PRIMARY }}
          >
            <Sparkles size={12} />
            AI Search Result
          </span>
        ) : (
          <span className="px-3 py-1 rounded-full text-xs font-semibold bg-green-100 text-green-700">
            Database Result
          </span>
        )}
        <span className="text-sm text-neutral-500">for &quot;{query}&quot;</span>
      </div>

      {results.aiAnswer && (
        <div
          className="rounded-xl border-2 p-5 mb-6"
          style={{ borderColor: PRIMARY, backgroundColor: `${PRIMARY}11` }}
        >
          <div className="flex items-center gap-2 mb-3">
            <Sparkles size={16} style={{ color: PRIMARY }} />
            <span className="font-semibold text-sm" style={{ color: PRIMARY }}>
              AI Search Answer
            </span>
          </div>
          <p className="text-neutral-700 text-sm leading-relaxed">
            {results.aiAnswer}
          </p>
          <p className="text-xs text-neutral-400 mt-3">
            AI answers are informational only. Always verify from official
            sources.
          </p>
        </div>
      )}

      {hasDbResults && (
        <div className="space-y-6">
          {results.jobs.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <Briefcase size={16} style={{ color: PRIMARY }} />
                <h3 className="font-semibold text-neutral-800">Jobs</h3>
                <span className="text-xs text-neutral-500">
                  ({results.jobs.length} found)
                </span>
              </div>
              <div className="space-y-2">
                {results.jobs.map((job) => (
                  <Link
                    key={job._id}
                    href={`/job/${job._id}`}
                    className="block p-3 rounded-lg border border-neutral-200 
                    hover:border-[#6ec1d1] hover:bg-[#6ec1d1]/5 transition"
                  >
                    <p className="font-medium text-sm text-neutral-800 line-clamp-1">
                      {job.title}
                    </p>
                    {job.importantDates?.applicationDeadline && (
                      <p className="text-xs text-neutral-500 mt-1">
                        Last Date: {job.importantDates.applicationDeadline}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {results.results.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <CheckSquare size={16} className="text-green-500" />
                <h3 className="font-semibold text-neutral-800">Results</h3>
                <span className="text-xs text-neutral-500">
                  ({results.results.length} found)
                </span>
              </div>
              <div className="space-y-2">
                {results.results.map((result) => (
                  <Link
                    key={result._id}
                    href={`/result/${result._id}`}
                    className="block p-3 rounded-lg border border-neutral-200 
                    hover:border-[#6ec1d1] hover:bg-[#6ec1d1]/5 transition"
                  >
                    <p className="font-medium text-sm text-neutral-800 line-clamp-1">
                      {result.examName}
                    </p>
                    {result.resultDate && (
                      <p className="text-xs text-neutral-500 mt-1">
                        Result Date: {result.resultDate}
                      </p>
                    )}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {results.admitCards.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-3">
                <FileText size={16} className="text-purple-500" />
                <h3 className="font-semibold text-neutral-800">Admit Cards</h3>
                <span className="text-xs text-neutral-500">
                  ({results.admitCards.length} found)
                </span>
              </div>
              <div className="space-y-2">
                {results.admitCards.map((card) => (
                  <Link
                    key={card._id}
                    href={`/admit-card/${card._id}`}
                    className="block p-3 rounded-lg border border-neutral-200 
                    hover:border-[#6ec1d1] hover:bg-[#6ec1d1]/5 transition"
                  >
                    <p className="font-medium text-sm text-neutral-800 line-clamp-1">
                      {card.title}
                    </p>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {!hasDbResults && !results.aiAnswer && (
        <div className="text-center py-10 text-neutral-500">
          <p className="text-lg font-medium mb-1">No results found</p>
          <p className="text-sm">Try different keywords or check spelling</p>
        </div>
      )}
    </div>
  );
}
