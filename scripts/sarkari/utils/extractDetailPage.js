const MAIN_CONTENT_SELECTORS = [
  ".entry-content",
  "#post-content",
  ".post-content",
  "article .entry-content",
  "main",
  "#content",
  "div#post",
  "article",
  ".entry",
  ".td-post-content",
];

/**
 * Build rawContent blocks matching scripts/scrapeRojgarJobDetail.js shape:
 * [{ tag, text, links: [{ label, href }] }]
 */
function buildRawContentFromRoot($, root) {
  const rawContent = [];

  root.children().each((_, el) => {
    const tag = el.tagName?.toLowerCase() || null;
    const text = $(el).text().trim();
    const links = [];

    $(el)
      .find("a")
      .each((_, a) => {
        const href = $(a).attr("href");
        const label = $(a).text().trim();
        if (href) links.push({ label, href });
      });

    if (text || links.length) {
      rawContent.push({ tag, text, links });
    }
  });

  return rawContent;
}

/**
 * Extract title + rawContent from a loaded cheerio document.
 */
export function extractTitleAndRawContent($) {
  const title =
    $("h1").first().text().trim() ||
    $("h2").first().text().trim() ||
    $("title").first().text().trim() ||
    null;

  for (const sel of MAIN_CONTENT_SELECTORS) {
    const root = $(sel).first();
    if (!root.length) continue;
    const rawContent = buildRawContentFromRoot($, root);
    if (rawContent.length) {
      return { title, rawContent };
    }
  }

  /* Last resort: first <main> or <body> shallow blocks */
  const fallbackRoot = $("main").first().length
    ? $("main").first()
    : $("body").first();

  const rawContent = buildRawContentFromRoot($, fallbackRoot);
  return { title, rawContent };
}
