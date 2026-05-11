"use client";

import { useState, useCallback, useRef } from "react";
import { useDispatch } from "react-redux";
import axios from "axios";
import {
  setSearchQuery,
  setSearchLoading,
  setSearchResults,
  setSearchError,
  clearSearch,
} from "@/redux/searchSlice";

export function useSearch() {
  const dispatch = useDispatch();
  const [localQuery, setLocalQuery] = useState("");
  const debounceTimer = useRef(null);

  const performSearch = useCallback(
    async (query) => {
      if (!query || query.trim().length < 2) {
        dispatch(clearSearch());
        return;
      }

      dispatch(setSearchLoading(true));
      dispatch(setSearchQuery(query));

      try {
        const response = await axios.get(
          `/api/search?q=${encodeURIComponent(query)}`
        );

        if (response.data.success) {
          dispatch(
            setSearchResults({
              results: response.data.results,
              source: response.data.source,
            })
          );
        } else {
          dispatch(setSearchError(response.data.message));
        }
      } catch (error) {
        dispatch(setSearchError("Search failed. Please try again."));
      }
    },
    [dispatch]
  );

  const handleInputChange = useCallback(
    (value) => {
      setLocalQuery(value);

      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      debounceTimer.current = setTimeout(() => {
        performSearch(value);
      }, 500);
    },
    [performSearch]
  );

  const handleSearchSubmit = useCallback(
    (query) => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      performSearch(query || localQuery);
    },
    [performSearch, localQuery]
  );

  const handleClear = useCallback(() => {
    setLocalQuery("");
    dispatch(clearSearch());
  }, [dispatch]);

  return {
    localQuery,
    setLocalQuery,
    handleInputChange,
    handleSearchSubmit,
    handleClear,
    performSearch,
  };
}
