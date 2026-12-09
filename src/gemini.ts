export type GeminiHistory = {
  role: "user" | "model";
  text: string;
};

export type FreeGeminiModel = {
  id: string;
  name: string;
};

export const FREE_GEMINI_MODELS: FreeGeminiModel[] = [
  { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash" },
  { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash" },
  { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite" },
  { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash-Lite" }
];

type GeminiArgs = {
  apiKey: string;
  prompt: string;
  lang: "en" | "ur";
  model?: string;
  twin?: {
    name?: string;
    archetype?: string;
    note?: string;
  };
  history?: GeminiHistory[];
};

export async function listFreeGeminiModels(
  apiKey: string
): Promise<FreeGeminiModel[]> {
  const response = await fetch(
    "https://generativelanguage.googleapis.com/v1beta/models?pageSize=1000",
    {
      headers: { "x-goog-api-key": apiKey }
    }
  );

  if (!response.ok) {
    throw new Error("Could not retrieve Gemini models. Check your API key.");
  }

  const data = await response.json();
  const available = new Set(
    (data.models || [])
      .filter((m: any) =>
        m.supportedGenerationMethods?.includes("generateContent")
      )
      .map((m: any) => m.name?.replace("models/", ""))
  );

  return FREE_GEMINI_MODELS.filter(m => available.has(m.id));
}

export async function askGemini({
  apiKey,
  prompt,
  lang,
  model,
  twin,
  history = []
}: GeminiArgs): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error("Add your Gemini API key in Settings first.");
  }

  const selected = FREE_GEMINI_MODELS.some(m => m.id === model)
    ? model!
    : FREE_GEMINI_MODELS[0].id;

  const candidates = [
    selected,
    ...FREE_GEMINI_MODELS
      .map(m => m.id)
      .filter(id => id !== selected)
  ];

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

  let lastError = "";

  for (let i = 0; i < candidates.length; i++) {
    const modelId = candidates[i];

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${modelId}:generateContent`,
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

    if (response.ok) {
      const answer = data?.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text || "")
        .join("")
        .trim();

      if (!answer) {
        throw new Error("Gemini returned an empty answer.");
      }

      return answer;
    }

    lastError = data?.error?.message || "Gemini request failed.";

    // Only retry another model when Google reports temporary overload.
    if (response.status === 503 && i < candidates.length - 1) {
      continue;
    }

    if (response.status === 429) {
      throw new Error(
        "Free quota limit reached. Wait for quota reset. No paid fallback used."
      );
    }

    if (response.status === 400 || response.status === 403) {
      throw new Error(
        "API key or model access problem. Check free-tier eligibility."
      );
    }

    throw new Error(lastError);
  }

  throw new Error(
    "All free models are temporarily busy. Please try again later."
  );
}
