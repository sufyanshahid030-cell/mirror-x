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
  { id: "gemini-3.7-flash", name: "Gemini 3.7 Flash" },
  { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash" },
  { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash-Lite" },
  { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash" },
  { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash-Lite" }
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

type GeminiResponse = {
  error?: { message?: string };
  candidates?: Array<{
    content?: {
      parts?: Array<{ text?: string }>;
    };
  }>;
};

async function requestModel(
  apiKey: string,
  model: string,
  system: string,
  contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }>
): Promise<{ answer: string; status: number; message: string }> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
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

  const data = await response.json().catch(() => ({})) as GeminiResponse;

  if (!response.ok) {
    return {
      answer: "",
      status: response.status,
      message: data.error?.message || "Gemini request failed."
    };
  }

  const answer = data.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("")
    .trim() || "";

  return {
    answer,
    status: response.status,
    message: ""
  };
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

  const selectedModel = FREE_GEMINI_MODELS.some(item => item.id === model)
    ? model!
    : FREE_GEMINI_MODELS[0].id;

  const system = [
    "You are MIRROR X, a thoughtful personal AI companion.",
    "Be helpful, warm, clear, honest and practical.",
    "Never claim to predict the user's actual future.",
    "Do not invent personal facts.",
    lang === "ur"
      ? "Reply in natural Roman Urdu only."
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
      role: "user" as const,
      parts: [{ text: prompt }]
    }
  ];

  const modelsToTry = [
    selectedModel,
    ...FREE_GEMINI_MODELS
      .map(item => item.id)
      .filter(id => id !== selectedModel)
  ];

  let lastMessage = "All available free Gemini models are temporarily unavailable.";

  for (const currentModel of modelsToTry) {
    let result: Awaited<ReturnType<typeof requestModel>>;

    try {
      result = await requestModel(
        apiKey,
        currentModel,
        system,
        contents
      );
    } catch {
      throw new Error("Network error. Check your internet connection.");
    }

    if (result.status === 200 && result.answer) {
      return result.answer;
    }

    if (result.status === 503) {
      lastMessage = "Gemini model is busy. Trying another free model...";
      continue;
    }

    if (result.status === 429) {
      throw new Error(
        "Free Gemini quota reached. Please try again later. No paid fallback was used."
      );
    }

    if (result.status === 400 || result.status === 403 || result.status === 404) {
      throw new Error(
        "API key or model access problem. Check your Gemini key and model access."
      );
    }

    if (result.status !== 200) {
      throw new Error(result.message || "Gemini request failed.");
    }

    throw new Error("Gemini returned an empty answer. Please try again.");
  }

  throw new Error(lastMessage);
}
