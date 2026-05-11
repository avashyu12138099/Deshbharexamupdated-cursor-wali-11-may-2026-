const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

export async function searchWithAI(originalQuery) {
  if (!GEMINI_API_KEY) {
    console.error("GEMINI_API_KEY not set for search");
    return null;
  }

  const prompt = `
You are a helpful assistant for an Indian government job portal called "Deshbhar Exam".
A user has searched for: "${originalQuery}"

Answer their query about Indian government jobs, exam results, admit cards, 
or any government recruitment related information.

Rules:
- Answer in simple, clear English
- Keep answer under 200 words
- If you know specific details about this exam/job, share them
- If you do not know, say "Please check the official website for latest updates"
- Do not make up fake dates, vacancies, or links
- Format: plain text only, no markdown, no bullet symbols
- Focus on: eligibility, important dates, how to apply, exam pattern if known
`;

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${GEMINI_API_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.3, maxOutputTokens: 300 },
        }),
      }
    );

    const data = await response.json();

    if (data.error) {
      console.error("Gemini search error:", data.error.message);
      return null;
    }

    const answer = data?.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!answer || answer.trim().length < 10) return null;

    return answer.trim();
  } catch (error) {
    console.error("AI search failed:", error.message);
    return null;
  }
}
