import axios from "axios";
import { load } from "cheerio";
import { SARKARI_AXIOS_HEADERS } from "./utils/sarkariHttp.js";
import { extractTitleAndRawContent } from "./utils/extractDetailPage.js";

export async function scrapeSarkariAdmitCardDetail(url) {
  try {
    const { data: html } = await axios.get(url, {
      headers: SARKARI_AXIOS_HEADERS,
      timeout: 45000,
      maxRedirects: 5,
      responseType: "text",
    });

    const $ = load(html);
    const { title, rawContent } = extractTitleAndRawContent($);

    return {
      url,
      title,
      rawContent,
      scrapedAt: new Date(),
    };
  } catch (err) {
    console.error(
      "❌ scrapeSarkariAdmitCardDetail failed:",
      url,
      err.message || err
    );
    return {
      url,
      title: null,
      rawContent: [],
      scrapedAt: new Date(),
    };
  }
}
