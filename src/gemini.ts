export type GeminiHistory = {
  role: "user" | "model";
  text: string;
};

type GeminiArgs = {
  apiKey: string;
  prompt: string;
  lang: "en" | "ur";
  twin?: {
    name?: string;
    archetype?: string;
    note?: string;
  };
  history?: GeminiHistory[];
};

const MODEL = "gemini-3.8-flash";

export async function askGemini({
  apiKey,
  prompt,
  lang,
  twin,
  history = []
}: GeminiArgs): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error("Gemini API key is missing.");
  }

  const system = [
    "You are MIRROR X, a thoughtful personal AI companion.",
    "Be helpful, warm, clear, honest and practical.",
    "Never claim to predict the user's actual future.",
    lang === "ur"
      ? "Reply in natural Roman Urdu."
      : "Reply in English.",
    `Twin name: ${twin?.name || "Not provided"}.`,
    `Twin style: ${twin?.archetype || "The Explorer"}.`,
    `User goal: ${twin?.note || "Not provided"}.`,
    "Keep answers concise unless more detail is requested."
  ].join("\n");

  const contents = [
    ...history.slice(-10).map(item => ({
      role: item.role,
      parts: [{ text: item.text }]
    })),
    {
      role: "user",
      parts: [{ text: prompt }]
    }
  ];

  let response: Response;

  try {
    response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey.trim()
        },
        body: JSON.stringify({
          system_instruction: {
            parts: [{ text: system }]
          },
          contents,
          generationConfig: {
            temperature: 0.7,
            maxOutputTokens: 700
          }
        })
      }
    );
  } catch {
    throw new Error(
      "Network error. Check your internet connection and try again."
    );
  }

  const raw = await response.text();

  let data: any;

  try {
    data = JSON.parse(raw);
  } catch {
    throw new Error(
      `Google returned an unexpected response (HTTP ${response.status}).`
    );
  }

  if (!response.ok) {
    const googleMessage =
      data?.error?.message || "No detailed error provided.";

    const googleStatus =
      data?.error?.status || "UNKNOWN";

    throw new Error(
      `Google Gemini Error ${response.status} (${googleStatus}): ${googleMessage}`
    );
  }

  const answer = data?.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text || "")
    .join("")
    .trim();

  if (!answer) {
    const reason =
      data?.promptFeedback?.blockReason ||
      data?.candidates?.[0]?.finishReason ||
      "No response text";

    throw new Error(`Gemini returned no answer: ${reason}`);
  }

  return answer;
}
