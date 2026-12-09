export type GeminiHistory = {
  role: "user" | "model";
  text: string;
};

export type FreeGeminiModel = {
  id: string;
  name: string;
};

// Only the model currently listed as free on Google's official pricing page.
export const FREE_GEMINI_MODELS: FreeGeminiModel[] = [
  { id: "gemini-3.8-flash", name: "Gemini 3.8 Flash" }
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
  onChunk?: (text: string) => void;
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

type ModelsResponse = {
  error?: {
    message?: string;
  };
  models?: Array<{
    name?: string;
    supportedGenerationMethods?: string[];
  }>;
};

const API_BASE =
  "https://generativelanguage.googleapis.com/v1beta/models";

function getErrorMessage(
  status: number,
  message: string
): string {
  if (status === 401 || status === 403) {
    return "Gemini API key invalid hai ya access allowed nahi hai. Settings mein key check karo.";
  }

  if (status === 429) {
    return "Gemini free-tier quota reached. Baad mein dobara try karo. Koi paid fallback use nahi hua.";
  }

  if (status === 503 || status === 502) {
    return "Gemini server abhi busy hai. Thori dair baad try karo.";
  }

  if (status === 400) {
    return message || "Gemini request invalid hai. Prompt ya model settings check karo.";
  }

  return message || `Gemini request failed (${status}).`;
}

export async function listFreeGeminiModels(
  apiKey: string
): Promise<FreeGeminiModel[]> {
  if (!apiKey.trim()) {
    throw new Error("Gemini API key required.");
  }

  const response = await fetch(`${API_BASE}`, {
    method: "GET",
    headers: {
      "x-goog-api-key": apiKey.trim()
    }
  });

  const data = (await response.json().catch(() => ({}))) as ModelsResponse;

  if (!response.ok) {
    throw new Error(
      getErrorMessage(
        response.status,
        data.error?.message || "Could not load Gemini models."
      )
    );
  }

  const available = new Set(
    (data.models || [])
      .filter(model =>
        model.supportedGenerationMethods?.includes("streamGenerateContent") ||
        model.supportedGenerationMethods?.includes("generateContent")
      )
      .map(model => (model.name || "").replace(/^models\//, ""))
  );

  return FREE_GEMINI_MODELS.filter(model =>
    available.has(model.id)
  );
}

function makeSystemInstruction(
  lang: "en" | "ur" | "mix",
  twin?: GeminiArgs["twin"]
): string {
  const languageInstruction =
    lang === "ur"
      ? "Reply in natural Roman Urdu. Do not use Urdu script."
      : lang === "mix"
        ? "Reply naturally using a comfortable mix of English and Roman Urdu. Do not use Urdu script."
        : "Reply in clear, natural English.";

  return [
    "You are MIRROR X, a thoughtful personal AI companion.",
    "Be warm, intelligent, practical, honest and concise.",
    "Understand the user's goals and help them think through possibilities.",
    "Never claim to know or predict the user's actual future.",
    "Never invent personal facts about the user.",
    "Do not pretend to have memories that were not provided.",
    "Give direct answers and avoid unnecessary long introductions.",
    "Use simple language and short paragraphs.",
    languageInstruction,
    `Twin name: ${twin?.name || "Not provided"}.`,
    `Twin personality: ${twin?.archetype || "The Explorer"}.`,
    `User goal: ${twin?.note || "Not provided"}.`
  ].join("\n");
}

function parseText(data: GeminiResponse): string {
  return (data.candidates?.[0]?.content?.parts || [])
    .map(part => part.text || "")
    .join("");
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
  const key = apiKey.trim();

  if (!key) {
    throw new Error("Add your Gemini API key in Settings first.");
  }

  if (!prompt.trim()) {
    throw new Error("Message cannot be empty.");
  }

  const selectedModel =
    FREE_GEMINI_MODELS.find(item => item.id === model) ||
    FREE_GEMINI_MODELS[0];

  if (!selectedModel) {
    throw new Error("No approved free Gemini model is configured.");
  }

  const contents = [
    ...history.slice(-8).map(item => ({
      role: item.role,
      parts: [{ text: item.text }]
    })),
    {
      role: "user" as const,
      parts: [{ text: prompt.trim() }]
    }
  ];

  const url =
    `${API_BASE}/${encodeURIComponent(selectedModel.id)}` +
    `:streamGenerateContent?alt=sse`;

  let response: Response;

  try {
    response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": key
      },
      body: JSON.stringify({
        system_instruction: {
          parts: [
            {
              text: makeSystemInstruction(lang, twin)
            }
          ]
        },
        contents,
        generationConfig: {
          temperature: 0.65,
          maxOutputTokens: 512
        }
      })
    });
  } catch {
    throw new Error(
      "Network error. Internet connection check karo."
    );
  }

  if (!response.ok) {
    const errorData = (await response.json().catch(() => ({}))) as GeminiResponse;

    throw new Error(
      getErrorMessage(
        response.status,
        errorData.error?.message || ""
      )
    );
  }

  if (!response.body) {
    throw new Error("Gemini streaming response available nahi hai.");
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();

  let buffer = "";
  let answer = "";

  function processEvent(event: string) {
    const lines = event.split("\n");

    for (const line of lines) {
      const trimmed = line.trim();

      if (!trimmed.startsWith("data:")) {
        continue;
      }

      const raw = trimmed.slice(5).trim();

      if (!raw || raw === "[DONE]") {
        continue;
      }

      try {
        const data = JSON.parse(raw) as GeminiResponse;
        const chunk = parseText(data);

        if (chunk) {
          answer += chunk;
          onChunk?.(chunk);
        }
      } catch {
        // Ignore incomplete or non-JSON SSE events.
      }
    }
  }

  try {
    while (true) {
      const { value, done } = await reader.read();

      if (done) {
        break;
      }

      buffer += decoder.decode(value, { stream: true });

      const events = buffer.split("\n\n");
      buffer = events.pop() || "";

      for (const event of events) {
        processEvent(event);
      }
    }

    buffer += decoder.decode();

    if (buffer.trim()) {
      processEvent(buffer);
    }
  } catch {
    if (!answer) {
      throw new Error("Gemini streaming connection interrupted.");
    }
  } finally {
    reader.releaseLock();
  }

  const finalAnswer = answer.trim();

  if (!finalAnswer) {
    throw new Error("Gemini ne empty response diya. Dobara try karo.");
  }

  return finalAnswer;
}
