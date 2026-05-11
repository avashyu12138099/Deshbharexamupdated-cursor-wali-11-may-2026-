"use client";

import React, { Suspense } from "react";
import SearchResults from "@/components/Search/SearchResults";
import { useSearch } from "@/hooks/search/useSearch";
import { Search, X, Sparkles } from "lucide-react";

const PRIMARY = "#6ec1d1";

function SearchPageContent() {
  const { localQuery, handleInputChange, handleSearchSubmit, handleClear } =
    useSearch();

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <h1 className="text-2xl font-bold text-neutral-900 mb-2">Search</h1>

      <p className="text-sm text-neutral-500 mb-6 flex items-center gap-1">
        <Sparkles size={14} style={{ color: PRIMARY }} />
        Searches database first. AI answers when needed.
      </p>

      <div className="relative mb-8">
        <div
          className="flex items-center border-2 rounded-xl overflow-hidden"
          style={{ borderColor: PRIMARY }}
        >
          <Search size={18} className="ml-4 text-neutral-400 shrink-0" />
          <input
            type="text"
            value={localQuery}
            onChange={(e) => handleInputChange(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearchSubmit()}
            placeholder="Search jobs, results, admit cards..."
            className="flex-1 px-3 py-3 text-sm outline-none bg-transparent"
            autoFocus
          />
          {localQuery && (
            <button
              type="button"
              onClick={handleClear}
              className="p-2 text-neutral-400 hover:text-neutral-600"
            >
              <X size={18} />
            </button>
          )}
          <button
            type="button"
            onClick={() => handleSearchSubmit()}
            className="px-5 py-3 text-white text-sm font-medium"
            style={{ backgroundColor: PRIMARY }}
          >
            Search
          </button>
        </div>
      </div>

      <SearchResults />
    </div>
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="p-8 text-center">Loading...</div>}>
      <SearchPageContent />
    </Suspense>
  );
}
