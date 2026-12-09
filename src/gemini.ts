export type GeminiHistory = {
  role: "user" | "model";
  text: string;
};

export type FreeGeminiModel = {
  id: string;
  name: string;
};

/*
 * Free-tier allowlist.
 * The app will only select models listed here AND returned by the API.
 * Google can change model availability and free-tier eligibility.
 */
export const FREE_GEMINI_MODELS: FreeGeminiModel[] = [
  { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash" },
  { id: "gemini-3.7-flash", name: "Gemini 3.7 Flash" },
  { id: "gemini-3.6-flash", name: "Gemini 3.6 Flash" },
  { id: "gemini-3.5-flash", name: "Gemini 3.5 Flash" },
  { id: "gemini-3-flash-preview", name: "Gemini 3 Flash Preview" },
  { id: "gemini-3.5-flash-lite", name: "Gemini 3.5 Flash-Lite" },
  { id: "gemini-3.1-flash-lite", name: "Gemini 3.1 Flash-Lite" },
  { id: "gemini-2.5-flash", name: "Gemini 2.5 Flash" },
  { id: "gemini-2.5-flash-lite", name: "Gemini 2.5 Flash-Lite" }
];

type TwinContext = {
  name?: string;
  archetype?: string;
  note?: string;
};

type GeminiArgs = {
  apiKey: string;
  prompt: string;
  lang: "en" | "ur";
  model?: string;
  twin?: TwinContext;
  history?: GeminiHistory[];
};

type ApiModel = {
  name?: string;
  displayName?: string;
  supportedGenerationMethods?: string[];
};

type ModelsResponse = {
  models?: ApiModel[];
  error?: {
    message?: string;
  };
};

type GeminiResponse = {
  error?: {
    message?: string;
  };
  candidates?: Array<{
    content?: {
      parts?: Array<{
        text?: string;
      }>;
    };
  }>;
};

type RequestResult = {
  answer: string;
  status: number;
  message: string;
};

const API_BASE =
  "https://generativelanguage.googleapis.com/v1beta";

async function readJson<T>(response: Response): Promise<T> {
  return response.json().catch(() => ({} as T));
}

/*
 * Ask Google's API which allowlisted models this key can access.
 * This checks model availability, not your personal quota.
 */
export async function listFreeGeminiModels(
  apiKey: string
): Promise<FreeGeminiModel[]> {
  if (!apiKey.trim()) {
    throw new Error("Add your Gemini API key first.");
  }

  const response = await fetch(`${API_BASE}/models`, {
    method: "GET",
    headers: {
      "x-goog-api-key": apiKey.trim()
    }
  });

  const data = await readJson<ModelsResponse>(response);

  if (!response.ok) {
    throw new Error(
      data.error?.message || "Could not load Gemini models. Check your API key."
    );
  }

  const availableIds = new Set(
    (data.models || [])
      .filter(model =>
        model.supportedGenerationMethods?.includes("generateContent")
      )
      .map(model => (model.name || "").replace(/^models\//, ""))
  );

  return FREE_GEMINI_MODELS.filter(model =>
    availableIds.has(model.id)
  );
}

async function requestModel(
  apiKey: string,
  model: string,
  system: string,
  contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }>
): Promise<RequestResult> {
  const response = await fetch(
    `${API_BASE}/models/${encodeURIComponent(model)}:generateContent`,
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

  const data = await readJson<GeminiResponse>(response);

  if (!response.ok) {
    return {
      answer: "",
      status: response.status,
      message: data.error?.message || "Gemini request failed."
    };
  }

  const answer = (data.candidates?.[0]?.content?.parts || [])
    .map(part => part.text || "")
    .join("")
    .trim();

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
  const key = apiKey.trim();

  if (!key) {
    throw new Error("Add your Gemini API key in Settings first.");
  }

  /*
   * Never send a model outside the app's explicit allowlist.
   */
  const selectedModel = FREE_GEMINI_MODELS.find(
    item => item.id === model
  );

  if (!selectedModel) {
    throw new Error("Selected model is not in the free-model allowlist.");
  }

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

  /*
   * Discover the models accessible to this key.
   * If discovery fails, do not silently try an unknown model.
   */
  const availableModels = await listFreeGeminiModels(key);

  if (!availableModels.some(item => item.id === selectedModel.id)) {
    throw new Error(
      "This model is not currently available for your API key. Choose another listed model."
    );
  }

  /*
   * Only try models that are both allowlisted and returned by Google's API.
   * A 503 may try another free-allowlisted model.
   * A 429 stops immediately. There is no paid-model fallback.
   */
  const modelsToTry = [
    selectedModel,
    ...availableModels.filter(item => item.id !== selectedModel.id)
  ];

  let lastMessage =
    "All available free-allowlisted Gemini models are temporarily unavailable.";

  for (const currentModel of modelsToTry) {
    let result: RequestResult;

    try {
      result = await requestModel(
        key,
        currentModel.id,
        system,
        contents
      );
    } catch {
      throw new Error(
        "Network error. Check your internet connection and try again."
      );
    }

    if (result.status >= 200 && result.status < 300 && result.answer) {
      return result.answer;
    }

    if (result.status === 503) {
      lastMessage =
        "Gemini is busy. Trying another available free-allowlisted model...";
      continue;
    }

    if (result.status === 429) {
      throw new Error(
        "Gemini free-tier quota reached. Please try again later. No paid fallback was used."
      );
    }

    if (
      result.status === 400 ||
      result.status === 401 ||
      result.status === 403 ||
      result.status === 404
    ) {
      throw new Error(
        result.message ||
        "Gemini key or model access problem. Check your API key and model access."
      );
    }

    if (result.status >= 200 && result.status < 300) {
      throw new Error(
        "Gemini returned an empty answer. Please try again."
      );
    }

    throw new Error(
      result.message || "Gemini request failed."
    );
  }

  throw new Error(lastMessage);
}
