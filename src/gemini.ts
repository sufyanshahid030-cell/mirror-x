export type GeminiHistory = {
  role: "user" | "model";
  text: string;
};

export type FreeGeminiModel = {
  id: string;
  name: string;
};

export const FREE_GEMINI_MODELS: FreeGeminiModel[] = [
  {
    id: "gemini-3.8-flash",
    name: "Gemini 3.8 Flash"
  },
  {
    id: "gemini-3.5-flash-lite",
    name: "Gemini 3.5 Flash-Lite"
  }
];

type GeminiArgs = {
  apiKey: string;
  prompt: string;
  lang: "en" | "ur" | "mix";
  model?: string;
  twin?: {
    name?: string;
    archetype?: string;
    note?: string;
  };
  history?: GeminiHistory[];
  onChunk?: (chunk: string) => void;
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

type ModelResult = {
  answer: string;
  status: number;
  message: string;
};

export async function listFreeGeminiModels(
  _apiKey?: string
): Promise<FreeGeminiModel[]> {
  return [...FREE_GEMINI_MODELS];
}

async function requestModel(
  apiKey: string,
  model: string,
  system: string,
  contents: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }>,
  onChunk?: (chunk: string) => void
): Promise<ModelResult> {
  const response = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`,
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

  if (!response.ok) {
    const data = await response.json().catch(
      () => ({})
    ) as GeminiResponse;

    return {
      answer: "",
      status: response.status,
      message:
        data.error?.message || "Gemini request failed."
    };
  }

  if (!response.body) {
    const data = await response.json().catch(
      () => ({})
    ) as GeminiResponse;

    const answer = (
      data.candidates?.[0]?.content?.parts || []
    )
      .map(part => part.text || "")
      .join("")
      .trim();

    if (answer) onChunk?.(answer);

    return {
      answer,
      status: response.status,
      message: ""
    };
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";
  let answer = "";

  function processEvent(eventText: string) {
    const payload = eventText
      .split(/\r?\n/)
      .filter(line => line.startsWith("data:"))
      .map(line => line.slice(5).trim())
      .join("\n");

    if (!payload || payload === "[DONE]") {
      return;
    }

    let data: GeminiResponse;

    try {
      data = JSON.parse(payload) as GeminiResponse;
    } catch {
      return;
    }

    if (data.error?.message) {
      throw new Error(data.error.message);
    }

    const chunk = (
      data.candidates?.[0]?.content?.parts || []
    )
      .map(part => part.text || "")
      .join("");

    if (chunk) {
      answer += chunk;
      onChunk?.(chunk);
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read();

      if (done) break;

      buffer += decoder.decode(value, {
        stream: true
      });

      const events = buffer.split(/\r?\n\r?\n/);
      buffer = events.pop() || "";

      for (const event of events) {
        processEvent(event);
      }
    }

    buffer += decoder.decode();

    if (buffer.trim()) {
      processEvent(buffer);
    }
  } finally {
    reader.releaseLock();
  }

  return {
    answer: answer.trim(),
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
  history = [],
  onChunk
}: GeminiArgs): Promise<string> {
  if (!apiKey.trim()) {
    throw new Error(
      "Add your Gemini API key in Settings first."
    );
  }

  const selectedModel = model
    ? FREE_GEMINI_MODELS.find(
        item => item.id === model
      )
    : FREE_GEMINI_MODELS[0];

  if (!selectedModel) {
    throw new Error(
      "Selected model is not in the free model allowlist."
    );
  }

  const modelsToTry = [
    selectedModel,
    ...FREE_GEMINI_MODELS.filter(
      item => item.id !== selectedModel.id
    )
  ];

  const system = [
    "You are MIRROR X, a thoughtful personal AI companion.",
    "Be helpful, warm, clear, honest and practical.",
    "Never claim to predict the user's actual future.",
    "Do not invent personal facts.",
    lang === "ur"
      ? "Reply in natural Roman Urdu only."
      : lang === "mix"
        ? "Reply naturally using a mix of Roman Urdu and English."
        : "Reply in English.",
    `Twin name: ${twin?.name || "Not provided"}.`,
    `Twin style: ${twin?.archetype || "The Explorer"}.`,
    `User goal: ${twin?.note || "Not provided"}.`,
    "Keep answers concise unless more detail is requested."
  ].join("\n");

  const contents = [
    ...history.slice(-8).map(item => ({
      role: item.role,
      parts: [{ text: item.text }]
    })),
    {
      role: "user" as const,
      parts: [{ text: prompt }]
    }
  ];

  for (const currentModel of modelsToTry) {
    let result: ModelResult;

    try {
      result = await requestModel(
        apiKey,
        currentModel.id,
        system,
        contents,
        onChunk
      );
    } catch (error) {
      throw new Error(
        error instanceof Error
          ? error.message
          : "Network error. Check your internet connection."
      );
    }

    if (
      result.status >= 200 &&
      result.status < 300
    ) {
      if (result.answer) {
        return result.answer;
      }

      throw new Error(
        "Gemini returned an empty response."
      );
    }

    if (result.status === 429) {
      throw new Error(
        "Gemini free-tier quota reached. Try again later. No paid fallback was used."
      );
    }

    if (
      result.status === 503 ||
      result.status === 404
    ) {
      continue;
    }

    throw new Error(
      result.message || "Gemini request failed."
    );
  }

  throw new Error(
    "No available free Gemini model responded. Please try again later."
  );
}
