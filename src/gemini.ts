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

export async function askGemini({
  apiKey,
  prompt,
  lang,
  twin,
  history = []
}: GeminiArgs): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error("Add your Gemini API key in Settings first.");
  }

  const language = lang === "ur"
    ? "Reply in natural Roman Urdu only."
    : "Reply in English.";

  const system = [
    "You are MIRROR X, a thoughtful personal AI companion.",
    "Be helpful, warm, clear, honest and practical.",
    "Never claim to predict the user's actual future.",
    "Do not invent personal facts.",
    language,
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

  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey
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

  const data = await response.json();

  if (!response.ok) {
    if (response.status === 429) {
      throw new Error("Free quota limit reached. Try again later. Do not enable billing.");
    }
    if (response.status === 400 || response.status === 403) {
      throw new Error("API key or model access problem. Check your key and free-tier access.");
    }
    throw new Error(data?.error?.message || "Gemini request failed.");
  }

  const answer = data?.candidates?.[0]?.content?.parts
    ?.map((part: { text?: string }) => part.text || "")
    .join("")
    .trim();

  if (!answer) {
    throw new Error("Gemini returned an empty answer. Please try again.");
  }

  return answer;
}
