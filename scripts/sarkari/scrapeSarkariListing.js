import axios from "axios";
import { load } from "cheerio";
import {
  SARKARI_AXIOS_HEADERS,
  SARKARI_BASE_URL,
} from "./utils/sarkariHttp.js";

const HOMEPAGE_URL = `${SARKARI_BASE_URL}/`;

function normalizeUrl(href) {
  try {
    const u = new URL(href, HOMEPAGE_URL);
    return u.href.replace(/\/$/, "");
  } catch {
    return null;
  }
}

function isSkippableHref(href) {
  if (!href) return true;
  const h = href.trim().toLowerCase();
  return (
    h.startsWith("#") ||
    h.startsWith("javascript:") ||
    h.startsWith("mailto:") ||
    h.startsWith("tel:")
  );
}

function isSameSite(urlStr) {
  try {
    const u = new URL(urlStr);
    const h = u.hostname.toLowerCase();
    return (
      h === "www.sarkariresult.com.cm" ||
      h === "sarkariresult.com.cm" ||
      h.endsWith("sarkariresult.com.cm")
    );
  } catch {
    return false;
  }
}

/** Heuristic triage for homepage links (multiple signals). */
function guessCategory(title, href) {
  let pathname = "";
  try {
    pathname = new URL(href, HOMEPAGE_URL).pathname.toLowerCase();
  } catch {
    pathname = "";
  }

  /* Never put full URL in regex blob — hostnames like sarkariresult.com.cm contain "result". */
  const blob = `${title || ""} ${pathname}`.toLowerCase();

  if (
    /admit|call\s*letter|hall\s*ticket|e-?admit|download\s*admit/.test(blob)
  ) {
    return "admitCards";
  }
  if (
    /(^|[^a-z])results?([^a-z]|$)|score\s*card|cut[\s-]*off|merit\s*list|final\s*list|answer\s*key|written\s*result|main\s*result|provisional\s*result|declared|cutoff/.test(
      blob
    )
  ) {
    return "results";
  }
  if (
    /vacancy|recruitment|notification|apply|online\s*form|\bform\b|last\s*date|age\s*limit|exam\s*date|syllabus|govt|government|\bjob\b|posts?|form\s*fill|registration|constable|ssc|bpsc|upsc|railway|bank|teacher|defence/.test(
      blob
    )
  ) {
    return "jobs";
  }

  if (pathname.includes("admit")) return "admitCards";
  if (pathname.includes("result")) return "results";
  if (pathname.includes("latest") || pathname.includes("job") || pathname.includes("vacancy")) {
    return "jobs";
  }

  return null;
}

function mergeUnique(targetMap, title, url) {
  if (!title || !url) return;
  if (!targetMap.has(url)) targetMap.set(url, title);
}

/**
 * Collect anchors using a selector; failures are swallowed (fallback chain).
 */
function collectWithSelector($, selector, acc) {
  try {
    $(selector).each((_, el) => {
      const title = $(el).text().replace(/\s+/g, " ").trim();
      const rawHref = $(el).attr("href");
      if (isSkippableHref(rawHref)) return;
      const url = normalizeUrl(rawHref);
      if (!url || !isSameSite(url)) return;
      const cat = guessCategory(title, url);
      if (cat === "jobs") mergeUnique(acc.jobs, title, url);
      else if (cat === "results") mergeUnique(acc.results, title, url);
      else if (cat === "admitCards") mergeUnique(acc.admitCards, title, url);
    });
  } catch (e) {
    console.warn(`⚠️ Listing selector failed (${selector}):`, e.message);
  }
}

/**
 * Walk headings and pull only links *after* the heading until the next heading.
 * Uses guessCategory first; section label is only a fallback when heuristics are null
 * (avoids putting every homepage link into "results" when the wrapper is too large).
 */
function collectFromSectionHeadings($, acc) {
  try {
    const headingSelector = "h1, h2, h3, h4, .widget-title";

    $(headingSelector).each((_, el) => {
      const headingText = $(el).text().toLowerCase();
      let section = null;
      if (
        /latest\s*jobs|latest\s*job|govt\s*jobs|vacancy|recruitment/.test(
          headingText
        ) &&
        !/result/.test(headingText)
      ) {
        section = "jobs";
      } else if (
        /latest\s*results|result\s*declared|\bresults?\b/.test(headingText) &&
        !/admit/.test(headingText)
      ) {
        section = "results";
      } else if (/admit\s*card|call\s*letter|hall\s*ticket/.test(headingText)) {
        section = "admitCards";
      }
      if (!section) return;

      let $block = $(el).next();
      let depth = 0;
      while ($block.length && depth < 25) {
        if ($block.is("h1, h2, h3, h4")) break;

        $block.find("a[href]").each((__, a) => {
          const title = $(a).text().replace(/\s+/g, " ").trim();
          const rawHref = $(a).attr("href");
          if (isSkippableHref(rawHref)) return;
          const url = normalizeUrl(rawHref);
          if (!url || !isSameSite(url)) return;

          const guessed = guessCategory(title, url);
          const cat = guessed || section;

          if (cat === "admitCards") mergeUnique(acc.admitCards, title, url);
          else if (cat === "results") mergeUnique(acc.results, title, url);
          else mergeUnique(acc.jobs, title, url);
        });

        $block = $block.next();
        depth += 1;
      }
    });
  } catch (e) {
    console.warn("⚠️ Section heading scrape failed:", e.message);
  }
}

/** Last resort: all anchors on page, bucket by URL/title heuristics. */
function collectAllAnchorsFallback($, acc) {
  try {
    $("a[href]").each((_, el) => {
      const title = $(el).text().replace(/\s+/g, " ").trim();
      const rawHref = $(el).attr("href");
      if (isSkippableHref(rawHref)) return;
      const url = normalizeUrl(rawHref);
      if (!url || !isSameSite(url)) return;
      if (title.length < 4) return;

      const cat = guessCategory(title, url);
      if (cat === "jobs") mergeUnique(acc.jobs, title, url);
      else if (cat === "results") mergeUnique(acc.results, title, url);
      else if (cat === "admitCards") mergeUnique(acc.admitCards, title, url);
    });
  } catch (e) {
    console.warn("⚠️ Anchor fallback failed:", e.message);
  }
}

function mapsToLists(acc) {
  const toArr = (m) => [...m.entries()].map(([url, title]) => ({ title, url }));
  return {
    jobs: toArr(acc.jobs),
    results: toArr(acc.results),
    admitCards: toArr(acc.admitCards),
  };
}

export async function scrapeSarkariListing() {
  const empty = { jobs: [], results: [], admitCards: [] };

  try {
    const { data: html } = await axios.get(HOMEPAGE_URL, {
      headers: SARKARI_AXIOS_HEADERS,
      timeout: 45000,
      maxRedirects: 5,
      responseType: "text",
    });

    const $ = load(html);
    const acc = {
      jobs: new Map(),
      results: new Map(),
      admitCards: new Map(),
    };

    const selectors = [
      "table.table-striped td a",
      ".latest-jobs a",
      "#content a",
      "div#post a",
      "table a",
      ".latest-jobs-section a",
      ".entry-content a",
      "#post a",
      "ul li a",
    ];

    for (const sel of selectors) {
      collectWithSelector($, sel, acc);
    }

    collectFromSectionHeadings($, acc);

    if (
      acc.jobs.size + acc.results.size + acc.admitCards.size <
      5
    ) {
      console.log(
        "ℹ️ Few listings from primary selectors — running full-page anchor fallback."
      );
      collectAllAnchorsFallback($, acc);
    }

    const out = mapsToLists(acc);

    console.log(
      `📋 Sarkari homepage parsed — jobs: ${out.jobs.length}, results: ${out.results.length}, admitCards: ${out.admitCards.length}`
    );

    return out;
  } catch (err) {
    console.error("❌ scrapeSarkariListing failed:", err.message || err);
    return empty;
  }
}
