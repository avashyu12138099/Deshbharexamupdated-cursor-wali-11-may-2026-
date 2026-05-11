import { createSlice } from "@reduxjs/toolkit";

const initialState = {
  query: "",
  results: {
    jobs: [],
    results: [],
    admitCards: [],
    aiAnswer: null,
  },
  source: null,
  isLoading: false,
  error: null,
  hasSearched: false,
};

const searchSlice = createSlice({
  name: "search",
  initialState,
  reducers: {
    setSearchQuery: (state, action) => {
      state.query = action.payload;
    },
    setSearchLoading: (state, action) => {
      state.isLoading = action.payload;
    },
    setSearchResults: (state, action) => {
      state.results = action.payload.results;
      state.source = action.payload.source;
      state.hasSearched = true;
      state.error = null;
      state.isLoading = false;
    },
    setSearchError: (state, action) => {
      state.error = action.payload;
      state.isLoading = false;
    },
    clearSearch: (state) => {
      state.query = "";
      state.results = {
        jobs: [],
        results: [],
        admitCards: [],
        aiAnswer: null,
      };
      state.source = null;
      state.hasSearched = false;
      state.error = null;
      state.isLoading = false;
    },
  },
});

export const {
  setSearchQuery,
  setSearchLoading,
  setSearchResults,
  setSearchError,
  clearSearch,
} = searchSlice.actions;

export default searchSlice.reducer;
