import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity, ArrowRight, Atom, Brain, Check, ChevronRight,
  Smartphone, MessageCircle, Play, MapPin, Mail, Instagram, Send,
  CircleHelp, Clock3, Copy, GitBranch, Globe2, Home,
  Languages, Code2, LockKeyhole, Menu, Plus, Settings2, Share2,
  Sparkles, Target, Trash2, UserRound, WandSparkles, X,
  Paperclip, Camera, Mic, FileText, Image as ImageIcon, Download, Upload
} from "lucide-react";
import { askGemini, type GeminiAttachment, type GeminiHistory } from "./gemini";
import { auth } from "./firebase";

type Twin = {
  id: string;
  name: string;
  archetype: string;
  note: string;
  createdAt: string;
};

type ChatAttachment = {
  id: string;
  name: string;
  mimeType: string;
  size: number;
  previewUrl: string;
  file: File;
};

type Message = {
  role: "user" | "twin";
  text: string;
  createdAt?: string;
  attachments?: Array<Pick<ChatAttachment, "id" | "name" | "mimeType" | "size" | "previewUrl">>;
};

type Language = "en" | "ur" | "mix";
type MemoryItem = { id: string; text: string; createdAt: string };
type LifeTask = { id: string; title: string; dueDate: string; priority: "Low" | "Medium" | "High"; done: boolean };
type Tab = "home" | "twin" | "scenarios" | "timeline" | "life" | "memory" | "translate" | "coding" | "voice" | "apps" | "settings";

const STORE = "mirror-x-v1";

const copy = {
  en: {
    greeting: "Your universe,",
    subtitle: "A space to explore the possible versions of you.",
    enter: "Enter your mirror",
    create: "Create your digital twin",
    createSub: "Start with a few details. Your profile stays on this device.",
    name: "What should your twin call you?",
    goal: "What are you working toward?",
    goalHint: "e.g. Build a business, learn design, become more confident",
    archetype: "Choose a version to explore",
    save: "Create my twin",
    home: "Overview",
    twin: "My twin",
    scenarios: "What if?",
    timeline: "Timeline",
    settings: "Settings",
    yourTwin: "Your digital twin",
    ready: "Ready to explore with you",
    talk: "Talk to your twin",
    scenarioTitle: "What if you…",
    scenarioHint: "Describe a decision or a change you are considering.",
    simulate: "Explore scenario",
    reflection: "A possibility, not a prediction",
    timelineTitle: "Your future timeline",
    timelineSub: "Turn a goal into small, realistic next steps.",
    addGoal: "Add a milestone",
    goalPlaceholder: "e.g. Publish my first portfolio",
    saveMilestone: "Add milestone",
    emptyTimeline: "Your milestones will appear here.",
    noTwin: "Your mirror is waiting",
    noTwinSub: "Create a digital twin to begin exploring your personal universe.",
    start: "Create twin",
    delete: "Delete local profile",
    language: "Language",
    english: "English",
    roman: "Roman Urdu",
    mixed: "Roman English Mix",
    local: "Your data is stored locally on this device.",
    privacy: "Private by design",
    offline: "Your twin profiles stay on this device; loading the hosted app needs an internet connection.",
    placeholder: "Ask your twin anything…",
    send: "Send",
    welcome: "I’m your reflection — a thinking space built from the goals and preferences you choose to share. What would you like to explore?",
    copied: "Copied!",
    share: "Share your twin card",
    newTwin: "New version",
    archetypes: ["The Builder", "The Explorer", "The Creator", "The Strategist"],
    navHint: "Your next chapter starts with one question."
  },
  ur: {
    greeting: "Tumhari apni duniya,",
    subtitle: "Apne mukhtalif mumkin versions explore karo.",
    enter: "Apna mirror kholo",
    create: "Apna digital twin banao",
    createSub: "Kuch basic details se shuru karo. Profile isi device par rahegi.",
    name: "Tumhara twin tumhein kis naam se bulaye?",
    goal: "Tum kis goal par kaam kar rahe ho?",
    goalHint: "Misal: business banana, design seekhna, confidence barhana",
    archetype: "Konsa version explore karna hai?",
    save: "Mera twin banao",
    home: "Overview",
    twin: "Mera twin",
    scenarios: "Agar aisa ho?",
    timeline: "Timeline",
    settings: "Settings",
    yourTwin: "Tumhara digital twin",
    ready: "Tumhare saath explore karne ke liye ready",
    scenarioTitle: "Agar tum…",
    scenarioHint: "Kisi decision ya tabdeeli ke bare mein likho.",
    simulate: "Scenario explore karo",
    reflection: "Ye possibility hai, prediction nahi",
    timelineTitle: "Tumhari future timeline",
    timelineSub: "Apne goal ko chhote practical steps mein badlo.",
    addGoal: "Milestone add karo",
    goalPlaceholder: "Misal: apna pehla portfolio publish karna",
    emptyTimeline: "Tumhare milestones yahan nazar aayenge.",
    noTwin: "Tumhara mirror intezar kar raha hai",
    noTwinSub: "Apni personal universe explore karne ke liye digital twin banao.",
    start: "Twin banao",
    delete: "Local profile delete karo",
    language: "Zabaan",
    english: "English",
    roman: "Roman Urdu",
    mixed: "Roman English Mix",
    local: "Tumhara data isi device par save hota hai.",
    privacy: "Privacy pehle",
    offline: "Tumhare twin profiles isi device par rehte hain; hosted app load karne ke liye internet chahiye.",
    placeholder: "Apne twin se kuch bhi poochho…",
    send: "Bhejo",
    welcome: "Main tumhara reflection hoon — tumhare share kiye gaye goals aur preferences par based ek thinking space. Kya explore karna chahoge?",
    copied: "Copy ho gaya!",
    share: "Twin card share karo",
    newTwin: "Naya version",
    archetypes: ["The Builder", "The Explorer", "The Creator", "The Strategist"],
    navHint: "Tumhara agla chapter ek sawal se shuru hota hai."
  }
};

function readStore(): any {
  try {
    const raw = localStorage.getItem(STORE);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function readChatHistory(): Message[] {
  try {
    const saved = JSON.parse(localStorage.getItem("mirror-x-chat-v1") || "[]");
    if (!Array.isArray(saved)) return [];
    return saved.filter((item: any) =>
      item && (item.role === "user" || item.role === "twin") &&
      typeof item.text === "string"
    ).slice(-100).map((item: any) => ({
      role: item.role,
      text: item.text.slice(0, 12000),
      ...(typeof item.createdAt === "string" && !Number.isNaN(Date.parse(item.createdAt)) ? { createdAt: item.createdAt } : {})
    }));
  } catch {
    return [];
  }
}

function readSessionKey(): string {
  try {
    return sessionStorage.getItem("mirror-x-gemini-key") || "";
  } catch {
    return "";
  }
}

function makeId() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const [stored, setStored] = useState<any>(readStore);
  const [tab, setTab] = useState<Tab>("home");
  const [lang, setLang] = useState<Language>(
    stored.lang || "en"
  );
  const [assistantGender, setAssistantGender] = useState<"female" | "male">(stored.assistantGender === "male" ? "male" : "female");
  const [name, setName] = useState(stored.name || "");
  const [goal, setGoal] = useState(stored.goal || "");
  const [archetype, setArchetype] = useState(
    stored.archetype || "The Builder"
  );
  const [twins, setTwins] = useState<Twin[]>(stored.twins || []);
  const [activeTwin, setActiveTwin] = useState(
    stored.activeTwin || ""
  );
  const [showCreate, setShowCreate] = useState(false);
  const [scenario, setScenario] = useState("");
  const [scenarioResult, setScenarioResult] = useState("");
  const [milestone, setMilestone] = useState("");
  const [milestones, setMilestones] = useState<string[]>(
    stored.milestones || []
  );
  const [memories, setMemories] = useState<MemoryItem[]>(stored.memories || []);
  const [memoryDraft, setMemoryDraft] = useState("");
  const [lifeTasks, setLifeTasks] = useState<LifeTask[]>(stored.lifeTasks || []);
  const [lifeTaskDraft, setLifeTaskDraft] = useState("");
  const [lifeDueDate, setLifeDueDate] = useState("");
  const [lifePriority, setLifePriority] = useState<LifeTask["priority"]>("Medium");
  const [lifeGoal, setLifeGoal] = useState(stored.lifeGoal || "");
  const [lifeNote, setLifeNote] = useState(stored.lifeNote || "");
  const [lifeHabits, setLifeHabits] = useState<Record<string, boolean>>(stored.lifeHabits || {});
  const [translationText, setTranslationText] = useState("");
  const [translatedText, setTranslatedText] = useState("");
  const [sourceLanguage, setSourceLanguage] = useState("Auto-detect");
  const [targetLanguage, setTargetLanguage] = useState("Roman Urdu");
  const [translationBusy, setTranslationBusy] = useState(false);
  const [codingMode, setCodingMode] = useState("Generate code");
  const [codingLanguage, setCodingLanguage] = useState("JavaScript");
  const [codingRequest, setCodingRequest] = useState("");
  const [codingInput, setCodingInput] = useState("");
  const [codingResult, setCodingResult] = useState("");
  const [codingBusy, setCodingBusy] = useState(false);
  const [whatsAppNumber, setWhatsAppNumber] = useState("");
  const [whatsAppMessage, setWhatsAppMessage] = useState("");
  const [voiceInput, setVoiceInput] = useState("");
  const [voiceReply, setVoiceReply] = useState("");
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [voiceSpeaking, setVoiceSpeaking] = useState(false);
  const [voicePaused, setVoicePaused] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(false);
  const [voiceConversation, setVoiceConversation] = useState<GeminiHistory[]>([]);
  const recognitionRef = useRef<any>(null);
  const wakeWordActiveRef = useRef(false);
  const voiceAbortRef = useRef<AbortController | null>(null);
  const backupInputRef = useRef<HTMLInputElement>(null);
  const attachmentPreviewUrlsRef = useRef<Set<string>>(new Set());
  const [messages, setMessages] = useState<Message[]>(readChatHistory);
  const [chatInput, setChatInput] = useState("");
  const [chatSearch, setChatSearch] = useState("");
  const [pendingFiles, setPendingFiles] = useState<ChatAttachment[]>([]);
  const [toast, setToast] = useState("");
  const [mobileMenu, setMobileMenu] = useState(false);
  const [apiKey, setApiKey] = useState(readSessionKey);
  const [keyDraft, setKeyDraft] = useState(readSessionKey);
  const [showKey, setShowKey] = useState(false);
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  const t = copy[lang === "en" ? "en" : "ur"];
  const current =
    twins.find(x => x.id === activeTwin) || twins[0];

  useEffect(() => {
    const next = {
      ...stored,
      lang,
      assistantGender,
      name,
      goal,
      archetype,
      twins,
      activeTwin,
      milestones,
      memories,
      lifeTasks,
      lifeGoal,
      lifeNote,
      lifeHabits
    };

    try {
      localStorage.setItem(STORE, JSON.stringify(next));
      setStored(next);
    } catch {
      setToast("Local storage is full or blocked. Export a backup and free some browser storage.");
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lang, assistantGender, name, goal, archetype, twins, activeTwin, milestones, memories, lifeTasks, lifeGoal, lifeNote, lifeHabits]);

  useEffect(() => {
    // Save text only; temporary attachment preview URLs cannot survive a reload.
    const timer = window.setTimeout(() => {
      try {
        const history = messages.slice(-100).map(({ role, text, createdAt }) => ({
          role,
          text: text.slice(0, 12000),
          ...(createdAt ? { createdAt } : {})
        }));
        localStorage.setItem("mirror-x-chat-v1", JSON.stringify(history));
      } catch {
        setToast("Chat history could not be saved. Device storage may be full.");
      }
    }, 500);
    return () => window.clearTimeout(timer);
  }, [messages]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  const nav = useMemo(() => [
    { id: "home" as Tab, label: t.home, icon: Home },
    { id: "twin" as Tab, label: t.twin, icon: UserRound },
    { id: "scenarios" as Tab, label: t.scenarios, icon: GitBranch },
    { id: "timeline" as Tab, label: t.timeline, icon: Clock3 },
    { id: "life" as Tab, label: "Life Manager", icon: Target },
    { id: "memory" as Tab, label: lang === "en" ? "Memory" : "Yaadein", icon: Brain },
    { id: "translate" as Tab, label: lang === "en" ? "Translate" : "Tarjuma", icon: Languages },
    { id: "coding" as Tab, label: lang === "en" ? "AI Coding" : "Code Assistant", icon: Code2 },
    { id: "voice" as Tab, label: lang === "en" ? "Voice Chat" : "Voice Chat", icon: Mic },
    { id: "apps" as Tab, label: lang === "en" ? "App Control" : "Apps Control", icon: Smartphone },
    { id: "settings" as Tab, label: t.settings, icon: Settings2 }
  ], [t]);

  function createTwin() {
    if (!name.trim() || !goal.trim()) {
      setToast(
        lang === "en"
          ? "Please add your name and goal."
          : "Naam aur goal likho."
      );
      return;
    }

    const twin: Twin = {
      id: makeId(),
      name: name.trim(),
      archetype,
      note: goal.trim(),
      createdAt: new Date().toISOString()
    };

    setTwins(prev => [...prev, twin]);
    setActiveTwin(twin.id);
    setMessages([{ role: "twin", text: t.welcome, createdAt: new Date().toISOString() }]);
    setShowCreate(false);
    setTab("twin");
  }

  function updateStreamingMessage(chunk: string) {
    setMessages(prev => {
      const next = [...prev];
      const last = next[next.length - 1];

      if (last?.role === "twin") {
        next[next.length - 1] = {
          ...last,
          text: last.text + chunk
        };
      }

      return next;
    });
  }

  const allowedAttachmentTypes = [
    "image/jpeg", "image/png", "image/webp",
    "video/mp4", "video/mpeg", "video/quicktime", "video/webm",
    "audio/mpeg", "audio/mp3", "audio/wav", "audio/mp4", "audio/aac",
    "application/pdf", "text/plain"
  ];

  function addFiles(fileList: FileList | null) {
    if (!fileList) return;
    const incoming = Array.from(fileList);
    let accepted: ChatAttachment[] = [];
    let totalBytes = pendingFiles.reduce((sum, item) => sum + item.size, 0);

    for (const file of incoming) {
      if (pendingFiles.length + accepted.length >= 5) {
        setAiError("You can attach up to 5 files per message.");
        break;
      }
      if (!allowedAttachmentTypes.includes(file.type)) {
        setAiError(`Unsupported file type: ${file.name}. Use images, PDF, TXT, audio or video.`);
        continue;
      }
      if (file.size > 20 * 1024 * 1024 || totalBytes + file.size > 20 * 1024 * 1024) {
        setAiError("Attachments must total 20 MB or less per message.");
        continue;
      }
      totalBytes += file.size;
      const previewUrl = URL.createObjectURL(file);
      attachmentPreviewUrlsRef.current.add(previewUrl);
      accepted.push({
        id: makeId(),
        name: file.name,
        mimeType: file.type,
        size: file.size,
        previewUrl,
        file
      });
    }

    if (accepted.length) {
      setAiError("");
      setPendingFiles(prev => [...prev, ...accepted]);
    }
  }

  function removePendingFile(id: string) {
    setPendingFiles(prev => {
      const item = prev.find(file => file.id === id);
      if (item) {
        URL.revokeObjectURL(item.previewUrl);
        attachmentPreviewUrlsRef.current.delete(item.previewUrl);
      }
      return prev.filter(file => file.id !== id);
    });
  }

  function fileAsBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
      reader.onload = () => {
        const result = String(reader.result || "");
        const comma = result.indexOf(",");
        if (comma < 0) reject(new Error(`Could not encode ${file.name}.`));
        else resolve(result.slice(comma + 1));
      };
      reader.readAsDataURL(file);
    });
  }

  function exportChatHistory() {
    if (!messages.length) return;
    const lines = messages.map((message, index) => {
      const speaker = message.role === "user" ? "YOU" : "MIRROR X";
      const timestamp = message.createdAt && !Number.isNaN(Date.parse(message.createdAt))
        ? new Date(message.createdAt).toLocaleString()
        : "Time unavailable";
      const attachmentNames = message.attachments?.length
        ? "\\nAttachments: " + message.attachments.map(file => file.name).join(", ")
        : "";
      return `[${index + 1}] [${speaker}] [${timestamp}]\\n${message.text || "(No text)"}${attachmentNames}`;
    });
    const content = "MIRROR X CHAT EXPORT\\nExported: " + new Date().toLocaleString() + "\\nMessages: " + messages.length + "\\n\\n" + lines.join("\\n\\n--------------------\\n\\n");
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "mirror-x-chat-" + new Date().toISOString().slice(0, 10) + ".txt";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    setToast("Chat export downloaded. Keep the file private.");
  }

  function deleteChatMessage(message: Message) {
    if (aiBusy) return;
    const confirmed = window.confirm("Delete this message from the conversation?");
    if (!confirmed) return;
    message.attachments?.forEach(file => {
      URL.revokeObjectURL(file.previewUrl);
      attachmentPreviewUrlsRef.current.delete(file.previewUrl);
    });
    setMessages(prev => prev.filter(item => item !== message));
    setToast("Message deleted.");
  }

  function clearChatHistory() {
    if (!messages.length) return;
    const confirmed = window.confirm("Clear all saved MIRROR X conversation messages from this device?");
    if (!confirmed) return;
    messages.forEach(message => {
      message.attachments?.forEach(file => URL.revokeObjectURL(file.previewUrl));
    });
    attachmentPreviewUrlsRef.current.clear();
    setMessages([]);
    try {
      localStorage.removeItem("mirror-x-chat-v1");
    } catch {
      setToast("Chat cleared in this session, but browser storage could not be updated.");
      return;
    }
    setToast("Conversation history cleared from this device.");
  }

  async function sendMessage() {
    const value = chatInput.trim();
    const selectedFiles = [...pendingFiles];
    if ((!value && !selectedFiles.length) || aiBusy) return;

    if (!apiKey) {
      setAiError("Add your Gemini API key in Settings first.");
      setTab("settings");
      return;
    }

    const prompt = value || "Please inspect and explain the attached file(s).";
    setAiError("");
    setChatInput("");
    setPendingFiles([]);

    const history: GeminiHistory[] = messages
      .slice(-8)
      .filter(message => message.text.trim())
      .map(message => ({
        role: message.role === "user" ? "user" : "model",
        text: message.text
      }));

    const messageAttachments = selectedFiles.map(({ id, name, mimeType, size, previewUrl }) => ({
      id, name, mimeType, size, previewUrl
    }));

    const messageTime = new Date().toISOString();
    setMessages(prev => [
      ...prev,
      { role: "user", text: value, attachments: messageAttachments, createdAt: messageTime },
      { role: "twin", text: "", createdAt: messageTime }
    ]);
    setAiBusy(true);

    try {
      const geminiAttachments: GeminiAttachment[] = await Promise.all(
        selectedFiles.map(async item => ({
          mimeType: item.mimeType,
          data: await fileAsBase64(item.file),
          displayName: item.name
        }))
      );

      await askGemini({
        apiKey,
        assistantGender,
        prompt,
        lang,
        twin: current,
        history,
        attachments: geminiAttachments,
        memoryContext,
        onChunk: updateStreamingMessage
      });
    } catch (error) {
      setAiError(
        error instanceof Error ? error.message : "Gemini request failed."
      );
      setMessages(prev => {
        const next = [...prev];
        const last = next[next.length - 1];
        if (last?.role === "twin" && !last.text) next.pop();
        return next;
      });
    } finally {
      // Keep local preview URLs alive so sent attachment thumbnails remain visible in chat.
      setAiBusy(false);
    }
  }

  async function exploreScenario() {
    if (!scenario.trim() || aiBusy) return;

    if (!apiKey) {
      setAiError("Add your Gemini API key in Settings first.");
      setTab("settings");
      return;
    }

    setAiError("");
    setAiBusy(true);
    setScenarioResult("");

    try {
      const reply = await askGemini({
        apiKey,
        assistantGender,
        lang,
        twin: current,
        memoryContext,
        prompt:
          "Explore this what-if scenario. Explain possible benefits, risks, uncertainties, and one small low-risk experiment. Never present it as a prediction. Scenario: " +
          scenario
      });

      setScenarioResult(reply);
    } catch (error) {
      setAiError(
        error instanceof Error
          ? error.message
          : "Gemini request failed."
      );
    } finally {
      setAiBusy(false);
    }
  }


  function openWhatsApp() {
    const digits = whatsAppNumber.replace(/\D/g, "");
    if (whatsAppNumber.trim() && (digits.length < 8 || digits.length > 15)) {
      setToast("Enter a valid phone number with country code.");
      return;
    }
    const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
    const url = whatsAppMessage.trim() ? `${base}?text=${encodeURIComponent(whatsAppMessage.trim())}` : base;
    window.open(url, "_blank", "noopener,noreferrer");
  }

  async function copyWhatsAppMessage() {
    try {
      await navigator.clipboard.writeText(whatsAppMessage);
      setToast("Message draft copied.");
    } catch {
      setToast("Copy not available in this browser.");
    }
  }

  function openAppLink(url: string, appName: string) {
    window.open(url, "_blank", "noopener,noreferrer");
    setToast(`Opening ${appName}…`);
  }

  function saveApiKey() {
    const value = keyDraft.trim();

    if (!value) {
      setAiError("Paste your Gemini API key first.");
      return;
    }

    try {
      sessionStorage.setItem("mirror-x-gemini-key", value);
      setApiKey(value);
      setAiError("");
      setToast("Gemini key saved in this browser tab.");
    } catch {
      setApiKey(value);
      setAiError("This browser blocked session storage. The key is active only until this page is closed.");
    }
  }

  function clearApiKey() {
    try {
      sessionStorage.removeItem("mirror-x-gemini-key");
    } catch {
      // Clear the in-memory key even if browser storage is unavailable.
    }
    setApiKey("");
    setKeyDraft("");
    setShowKey(false);
    setAiError("");
    setToast("Gemini key removed.");
  }

  async function translateText() {
    const value = translationText.trim();
    if (!value || translationBusy || aiBusy) return;
    if (!apiKey) {
      setAiError("Add your Gemini API key in Settings first.");
      setTab("settings");
      return;
    }
    setAiError("");
    setTranslatedText("");
    setTranslationBusy(true);
    try {
      const result = await askGemini({
        apiKey,
        assistantGender,
        lang: "en",
        prompt: `Translate the text below from ${sourceLanguage} into ${targetLanguage}. Preserve the original meaning, names, formatting, and tone. If the source is already in the target language, return it naturally. Output only the translation, without explanations or quotation marks.\\n\\nTEXT:\\n${value.slice(0, 5000)}`
      });
      setTranslatedText(result);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Translation failed.");
    } finally {
      setTranslationBusy(false);
    }
  }

  async function runCodingAssistant() {
    const request = codingRequest.trim();
    if (!request || codingBusy || aiBusy || translationBusy) return;
    if (!apiKey) {
      setAiError("Add your Gemini API key in Settings first.");
      setTab("settings");
      return;
    }
    setAiError("");
    setCodingResult("");
    setCodingBusy(true);
    const modeInstructions: Record<string, string> = {
      "Generate code": "Create a working code solution for the user's request. Include concise usage notes and assumptions.",
      "Explain code": "Explain the supplied code clearly, section by section, and describe what it does.",
      "Debug code": "Find likely bugs, explain why they happen, and provide a corrected version of the code.",
      "Review code": "Review for correctness, readability, performance and security. Prioritize actionable findings and show improved code where useful."
    };
    const prompt = [
      "You are MIRROR X AI Coding Assistant.",
      modeInstructions[codingMode] || modeInstructions["Generate code"],
      "Preferred programming language: " + codingLanguage + ".",
      "Use clear headings and fenced code blocks. Do not claim code was executed or tested. If important details are missing, state reasonable assumptions.",
      "USER REQUEST:",
      request,
      codingInput.trim() ? "CODE / CONTEXT:\\n" + codingInput.slice(0, 4000) : ""
    ].filter(Boolean).join("\\n\\n");
    try {
      const result = await askGemini({
        apiKey,
        assistantGender,
        lang: "en",
        prompt,
        memoryContext,
        maxOutputTokens: 2048
      });
      setCodingResult(result);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Coding assistant failed.");
    } finally {
      setCodingBusy(false);
    }
  }

  async function answerVoice(text: string) {
    const prompt = text.trim();
    if (!prompt) return;
    voiceAbortRef.current?.abort();
    const requestController = new AbortController();
    voiceAbortRef.current = requestController;
    if (!apiKey) {
      setAiError("Add your Gemini API key in Settings first.");
      setTab("settings");
      return;
    }
    setVoiceInput(prompt);
    setVoiceReply("");
    setVoiceBusy(true);
    setAiError("");
    window.speechSynthesis?.cancel?.();
    setVoiceSpeaking(false);
    setVoicePaused(false);
    let speechBuffer = "";
    try {
      const reply = await askGemini({
        apiKey,
        assistantGender,
        lang,
        twin: current,
        memoryContext,
        history: voiceConversation,
        prompt: "Reply naturally as a concise spoken conversation. Use short, natural sentences. Avoid markdown, lists and symbols that sound awkward when read aloud. User said: " + prompt,
        maxOutputTokens: 350,
        signal: requestController.signal,
        onChunk: chunk => {
          if (requestController.signal.aborted) return;
          setVoiceReply(previous => previous + chunk);
          speechBuffer += chunk;

          let boundary = /[.!?؟۔](?:["'”’)]*)\s/.exec(speechBuffer);
          while (boundary) {
            const end = boundary.index + boundary[0].length;
            const sentence = speechBuffer.slice(0, end).trim();
            speechBuffer = speechBuffer.slice(end).trimStart();
            if (sentence && "speechSynthesis" in window) {
              speakVoiceReply(sentence, true);
            }
            boundary = /[.!?؟۔](?:["'”’)]*)\s/.exec(speechBuffer);
          }
        }
      });
      if (requestController.signal.aborted) return;
      setVoiceConversation(previous => [
        ...previous,
        { role: "user" as const, text: prompt },
        { role: "model" as const, text: reply }
      ].slice(-8));
      if (speechBuffer.trim() && "speechSynthesis" in window) {
        speakVoiceReply(speechBuffer.trim(), true);
      }
      if (!("speechSynthesis" in window)) speakVoiceReply(reply);
    } catch (error) {
      if (!(error instanceof Error && error.name === "AbortError")) {
        setAiError(error instanceof Error ? error.message : "Voice conversation failed.");
      }
    } finally {
      if (voiceAbortRef.current === requestController) {
        voiceAbortRef.current = null;
        setVoiceBusy(false);
      }
    }
  }

  function clearVoiceConversation() {
    stopWakeWord();
    voiceAbortRef.current?.abort();
    voiceAbortRef.current = null;
    setVoiceBusy(false);
    stopVoiceSpeaking();
    setVoiceConversation([]);
    setVoiceReply("");
    setVoiceInput("");
    setAiError("");
  }

  function stopWakeWord() {
    wakeWordActiveRef.current = false;
    setWakeWordEnabled(false);
    const active = recognitionRef.current;
    if (active) {
      recognitionRef.current = null;
      active.onend = null;
      active.onerror = null;
      active.onresult = null;
      active.abort();
    }
    setVoiceListening(false);
  }

  function startWakeWord() {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) { setAiError("Wake word is not supported in this browser. Try Chrome on Android."); return; }
    if (document.visibilityState !== "visible") { setAiError("Keep MIRROR X open on screen to use the wake word."); return; }
    stopVoiceSpeaking();
    const old = recognitionRef.current;
    if (old) { recognitionRef.current = null; old.onend = null; old.onerror = null; old.onresult = null; old.abort(); }
    const recognition = new SpeechRecognition();
    recognition.lang = lang === "en" ? "en-US" : "en-PK";
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    wakeWordActiveRef.current = true;
    setWakeWordEnabled(true);
    setAiError("");
    recognition.onstart = () => setVoiceListening(true);
    recognition.onresult = (event: any) => {
      let heard = "";
      for (let i = event.resultIndex || 0; i < event.results.length; i++) heard += " " + (event.results[i]?.[0]?.transcript || "");
      const normalized = heard.toLowerCase().replace(/[^a-z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
      if (normalized.includes("hey mirror x") || normalized.includes("hey mirror ex") || normalized.includes("hi mirror x")) {
        wakeWordActiveRef.current = false;
        setWakeWordEnabled(false);
        recognitionRef.current = null;
        recognition.onend = null;
        recognition.abort();
        setVoiceListening(false);
        setAiError("Wake word detected. Now speak your command.");
        window.setTimeout(() => startVoiceListening(), 350);
      }
    };
    recognition.onerror = (event: any) => {
      if (event.error !== "aborted") {
        wakeWordActiveRef.current = false;
        setWakeWordEnabled(false);
        setVoiceListening(false);
        setAiError(event.error === "not-allowed" ? "Microphone permission is blocked. Allow microphone access in browser settings." : "Wake word listening stopped: " + event.error + ". Tap Enable wake word to retry.");
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current !== recognition) return;
      if (wakeWordActiveRef.current && document.visibilityState === "visible") {
        window.setTimeout(() => {
          if (recognitionRef.current === recognition && document.visibilityState === "visible") {
            try { recognition.start(); } catch { wakeWordActiveRef.current = false; setWakeWordEnabled(false); setVoiceListening(false); setAiError("Wake word listener stopped. Tap Enable wake word to retry."); }
          }
        }, 500);
      } else { recognitionRef.current = null; setVoiceListening(false); }
    };
    recognitionRef.current = recognition;
    try { recognition.start(); } catch {
      recognitionRef.current = null;
      wakeWordActiveRef.current = false;
      setWakeWordEnabled(false);
      setVoiceListening(false);
      setAiError("Wake word could not start. Check microphone permission.");
    }
  }

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== "visible" && wakeWordActiveRef.current) {
        stopWakeWord();
        setAiError("Wake word paused because MIRROR X is no longer on screen. Enable it again when you return.");
      }
    };
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, [wakeWordEnabled]);

  function startVoiceListening() {
    wakeWordActiveRef.current = false;
    setWakeWordEnabled(false);
    voiceAbortRef.current?.abort();
    voiceAbortRef.current = null;
    setVoiceBusy(false);
    stopVoiceSpeaking();
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SpeechRecognition) {
      setAiError("Speech recognition is not supported in this browser. Try Chrome on Android, or type your message below.");
      return;
    }
    const previousRecognition = recognitionRef.current;
    if (previousRecognition) {
      previousRecognition.onend = null;
      previousRecognition.onerror = null;
      previousRecognition.onresult = null;
      previousRecognition.abort();
    }

    const recognition = new SpeechRecognition();
    recognition.lang = lang === "en" ? "en-US" : "ur-PK";
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onstart = () => { setVoiceListening(true); setAiError(""); };
    recognition.onresult = (event: any) => {
      const spoken = event.results?.[0]?.[0]?.transcript?.trim() || "";
      if (!spoken) {
        setAiError("I couldn't hear any words. Please try again.");
        return;
      }
      setVoiceInput(spoken);
      void answerVoice(spoken);
    };
    recognition.onerror = (event: any) => {
      const messages: Record<string, string> = {
        "not-allowed": "Microphone permission is blocked. Allow microphone access in your browser settings.",
        "service-not-allowed": "Speech recognition is unavailable. Check your browser speech service.",
        "audio-capture": "No microphone was found. Check your device microphone.",
        "network": "Speech recognition needs an internet connection. Please try again online.",
        "no-speech": "No speech detected. Tap Start talking and speak clearly."
      };
      if (event.error !== "aborted") {
        setAiError(messages[event.error] || ("Microphone issue: " + event.error + ". Please try again."));
      }
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      setVoiceListening(false);
    };
    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch {
      recognitionRef.current = null;
      setVoiceListening(false);
      setAiError("Microphone could not start. Check permission and try again.");
    }
  }

  function stopVoiceListening() {
    if (wakeWordActiveRef.current) {
      stopWakeWord();
      return;
    }
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    recognition?.abort?.();
    setVoiceListening(false);
  }

  useEffect(() => () => {
    wakeWordActiveRef.current = false;
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    if (recognition) {
      recognition.onend = null;
      recognition.onerror = null;
      recognition.onresult = null;
      recognition.abort();
    }
    voiceAbortRef.current?.abort();
    if ("speechSynthesis" in window) window.speechSynthesis.cancel();
    attachmentPreviewUrlsRef.current.forEach(url => URL.revokeObjectURL(url));
    attachmentPreviewUrlsRef.current.clear();
  }, []);

  function speakVoiceReply(text: string, queue = false) {
    if (!("speechSynthesis" in window)) {
      setAiError("Text-to-speech is unavailable on this device. Your reply is still shown above.");
      return;
    }

    const synth = window.speechSynthesis;
    if (!queue) synth.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    const languagePrefix = lang === "en" ? "en" : "ur";
    utterance.lang = lang === "en" ? "en-US" : "ur-PK";

    const availableVoices = synth.getVoices();
    const languageVoices = availableVoices.filter(voice =>
      voice.lang.toLowerCase().startsWith(languagePrefix)
    );
    const femaleVoiceNames = /female|woman|girl|aria|jenny|samantha|susan|zira|victoria|karen|moira|tessa|uzma|sara|sarah|heera|neerja/i;
    const maleVoiceNames = /male|man|david|mark|daniel|alex|fred|george|james|thomas|guy/i;
    const voicePattern = assistantGender === "female" ? femaleVoiceNames : maleVoiceNames;
    const selectedVoice = languageVoices
      .filter(voice => voicePattern.test(voice.name))
      .sort((a, b) => Number(b.localService) - Number(a.localService))[0];

    if (assistantGender === "female" && !selectedVoice) {
      setVoiceSpeaking(false);
      setAiError(
        languageVoices.length
          ? "No clearly identified female voice is installed for this language. Add a female voice in your Android text-to-speech settings, then try again. Your reply is still shown above."
          : "No voice is installed for this language. Add an Urdu or English voice in your Android text-to-speech settings, then try again."
      );
      return;
    }

    if (selectedVoice) utterance.voice = selectedVoice;
    else if (languageVoices[0]) utterance.voice = languageVoices[0];

    utterance.rate = 1.02;
    utterance.onstart = () => {
      setVoiceSpeaking(true);
      setVoicePaused(false);
    };
    utterance.onend = () => {
      setVoiceSpeaking(synth.speaking);
      setVoicePaused(synth.paused);
    };
    utterance.onerror = event => {
      setVoiceSpeaking(false);
      setVoicePaused(false);
      if (event.error !== "canceled" && event.error !== "interrupted") {
        setAiError("The selected device voice could not play. Check your text-to-speech settings.");
      }
    };
    synth.speak(utterance);
  }

  function pauseVoiceSpeaking() {
    const synth = window.speechSynthesis;
    if (!synth?.speaking || synth.paused) return;
    synth.pause();
    setVoicePaused(true);
  }

  function resumeVoiceSpeaking() {
    const synth = window.speechSynthesis;
    if (!synth?.paused) return;
    synth.resume();
    setVoicePaused(false);
    setVoiceSpeaking(true);
  }

  function stopVoiceSpeaking() {
    window.speechSynthesis?.cancel?.();
    setVoiceSpeaking(false);
    setVoicePaused(false);
  }

  function addMilestone() {
    if (!milestone.trim()) return;
    setMilestones(prev => [...prev, milestone.trim()]);
    setMilestone("");
  }

  function addLifeTask() {
    const title = lifeTaskDraft.trim();
    if (!title) return;
    setLifeTasks(prev => [{ id: makeId(), title: title.slice(0, 120), dueDate: lifeDueDate, priority: lifePriority, done: false }, ...prev].slice(0, 200));
    setLifeTaskDraft(""); setLifeDueDate(""); setLifePriority("Medium");
  }

  function exportLifeData() {
    const payload = JSON.stringify({ app: "MIRROR X", exportedAt: new Date().toISOString(), lifeTasks, lifeGoal, lifeNote, lifeHabits }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a"); link.href = url; link.download = "mirror-x-life-backup.json"; link.click(); URL.revokeObjectURL(url);
  }

  function addMemory() {
    const value = memoryDraft.trim();
    if (!value) return;
    if (value.length > 500) {
      setToast("Memory must be 500 characters or less.");
      return;
    }
    setMemories(prev => [...prev, { id: makeId(), text: value, createdAt: new Date().toISOString() }].slice(-100));
    setMemoryDraft("");
    setToast("Memory saved on this device.");
  }

  function exportFullBackup() {
    const data = {
      name, goal, archetype, twins, activeTwin, milestones, lang, assistantGender,
      memories, lifeTasks, lifeGoal, lifeNote, lifeHabits
    };
    const payload = JSON.stringify({
      app: "MIRROR X",
      schemaVersion: 1,
      exportedAt: new Date().toISOString(),
      data
    }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "mirror-x-full-backup.json";
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("Full backup downloaded. Keep it somewhere safe.");
  }

  async function importFullBackup(file: File) {
    if (file.size > 1024 * 1024) {
      setToast("Backup file must be 1 MB or smaller.");
      return;
    }
    try {
      const backup = JSON.parse(await file.text());
      const data = backup?.data;
      if (backup?.app !== "MIRROR X" || backup?.schemaVersion !== 1 || !data || typeof data !== "object") {
        throw new Error("This is not a supported MIRROR X backup.");
      }
      const validArray = (value: unknown) => Array.isArray(value);
      if (
        (data.name !== undefined && typeof data.name !== "string") ||
        (data.goal !== undefined && typeof data.goal !== "string") ||
        (data.archetype !== undefined && typeof data.archetype !== "string") ||
        (data.lang !== undefined && !["en", "ur", "mix"].includes(data.lang)) ||
        (data.assistantGender !== undefined && !["female", "male"].includes(data.assistantGender)) ||
        (data.twins !== undefined && !validArray(data.twins)) ||
        (data.milestones !== undefined && !validArray(data.milestones)) ||
        (data.memories !== undefined && !validArray(data.memories)) ||
        (data.lifeTasks !== undefined && !validArray(data.lifeTasks)) ||
        (data.lifeHabits !== undefined && (typeof data.lifeHabits !== "object" || data.lifeHabits === null || Array.isArray(data.lifeHabits)))
      ) throw new Error("Backup data is incomplete or invalid.");

      const confirmed = window.confirm("Restore this backup? Current MIRROR X local data will be replaced.");
      if (!confirmed) return;

      setName(typeof data.name === "string" ? data.name.slice(0, 100) : "");
      setGoal(typeof data.goal === "string" ? data.goal.slice(0, 2000) : "");
      setArchetype(typeof data.archetype === "string" ? data.archetype : "The Builder");
      const restoredTwins = Array.isArray(data.twins)
        ? data.twins.filter((x: any) => x && typeof x.id === "string" && typeof x.name === "string" && typeof x.archetype === "string" && typeof x.note === "string").slice(0, 100)
        : [];
      const restoredActiveTwin = typeof data.activeTwin === "string" && restoredTwins.some((x: Twin) => x.id === data.activeTwin)
        ? data.activeTwin
        : (restoredTwins[0]?.id || "");
      const restoredMemories = Array.isArray(data.memories)
        ? data.memories.filter((x: any) => x && typeof x.id === "string" && typeof x.text === "string").slice(-100)
            .map((x: any) => ({ id: x.id.slice(0, 100), text: x.text.slice(0, 500), createdAt: typeof x.createdAt === "string" ? x.createdAt : new Date().toISOString() }))
        : [];
      const restoredTasks = Array.isArray(data.lifeTasks)
        ? data.lifeTasks.filter((x: any) => x && typeof x.id === "string" && typeof x.title === "string" && typeof x.done === "boolean" && ["Low", "Medium", "High"].includes(x.priority))
            .slice(0, 200)
            .map((x: any) => ({ id: x.id.slice(0, 100), title: x.title.slice(0, 120), dueDate: typeof x.dueDate === "string" ? x.dueDate.slice(0, 20) : "", priority: x.priority, done: x.done }))
        : [];
      const knownHabits = ["Drink enough water", "Read or learn for 15 minutes", "Move your body", "Plan tomorrow"];
      const restoredHabits = data.lifeHabits && typeof data.lifeHabits === "object" && !Array.isArray(data.lifeHabits)
        ? Object.fromEntries(knownHabits.map(habit => [habit, data.lifeHabits[habit] === true]))
        : {};

      setTwins(restoredTwins);
      setActiveTwin(restoredActiveTwin);
      setMilestones(Array.isArray(data.milestones) ? data.milestones.filter((x: unknown) => typeof x === "string").map((x: string) => x.slice(0, 300)).slice(0, 200) : []);
      setLang(["en", "ur", "mix"].includes(data.lang) ? data.lang : "en");
      setAssistantGender(data.assistantGender === "male" ? "male" : "female");
      setMemories(restoredMemories);
      setLifeTasks(restoredTasks);
      setLifeGoal(typeof data.lifeGoal === "string" ? data.lifeGoal.slice(0, 500) : "");
      setLifeNote(typeof data.lifeNote === "string" ? data.lifeNote.slice(0, 5000) : "");
      setLifeHabits(restoredHabits);
      setMessages([]);
      try { localStorage.removeItem("mirror-x-chat-v1"); } catch { /* Chat state is cleared in memory. */ }
      setToast("Backup restored on this device.");
    } catch (error) {
      setToast(error instanceof Error ? error.message : "Could not restore this backup.");
    }
  }

  function exportMemories() {
    const payload = JSON.stringify({ app: "MIRROR X", exportedAt: new Date().toISOString(), memories }, null, 2);
    const url = URL.createObjectURL(new Blob([payload], { type: "application/json" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "mirror-x-memory-backup.json";
    link.click();
    URL.revokeObjectURL(url);
  }

  const memoryContext = memories.slice(-20).map(item => "- " + item.text).join("\n");

  async function shareCard() {
    const text =
      `My MIRROR X twin: ${current?.archetype || archetype}\n` +
      `Exploring: ${current?.note || goal}\n` +
      "Meet the other version of you.";

    if (navigator.share) {
      try {
        await navigator.share({
          title: "My MIRROR X Twin",
          text
        });
      } catch {
        // Sharing was cancelled.
      }
    } else {
      await navigator.clipboard?.writeText(text);
      setToast(t.copied);
    }
  }

  function deleteProfile() {
    const confirmed = window.confirm(
      "Delete all MIRROR X data and the Gemini API key stored in this browser session? This cannot be undone."
    );

    if (!confirmed) return;

    // Release temporary attachment previews before clearing the chat.
    pendingFiles.forEach(file => URL.revokeObjectURL(file.previewUrl));
    messages.forEach(message => {
      message.attachments?.forEach(file => URL.revokeObjectURL(file.previewUrl));
    });
    attachmentPreviewUrlsRef.current.clear();

    try {
      localStorage.removeItem(STORE);
      localStorage.removeItem("mirror-x-chat-v1");
    } catch {
      // Continue clearing in-memory data even if browser storage is blocked.
    }
    try {
      sessionStorage.removeItem("mirror-x-gemini-key");
    } catch {
      // The in-memory key is still cleared below.
    }

    // Stop every active voice/AI operation before clearing personal data.
    wakeWordActiveRef.current = false;
    voiceAbortRef.current?.abort();
    voiceAbortRef.current = null;
    recognitionRef.current?.abort?.();
    recognitionRef.current = null;
    window.speechSynthesis?.cancel();

    setWakeWordEnabled(false);
    setVoiceConversation([]);
    setVoiceBusy(false);
    setVoiceListening(false);
    setVoiceSpeaking(false);
    setVoicePaused(false);
    setAiBusy(false);
    setAiError("");
    setTranslationBusy(false);
    setCodingBusy(false);
    setChatInput("");
    setChatSearch("");
    setMemoryDraft("");
    setLifeTaskDraft("");
    setMobileMenu(false);

    setApiKey("");
    setKeyDraft("");
    setTwins([]);
    setActiveTwin("");
    setMilestones([]);
    setMemories([]);
    setLifeTasks([]);
    setLifeGoal("");
    setLifeNote("");
    setLifeHabits({});
    setMessages([]);
    setPendingFiles([]);
    setName("");
    setGoal("");
    setArchetype("The Builder");
    setLang("en");
    setAssistantGender("female");
    setScenario("");
    setScenarioResult("");
    setTranslationText("");
    setTranslatedText("");
    setCodingRequest("");
    setCodingInput("");
    setCodingResult("");
    setVoiceInput("");
    setVoiceReply("");
    setWhatsAppNumber("");
    setWhatsAppMessage("");
    setTab("home");
    setToast("Local data and session API key cleared.");
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar glass">
        <button
          className="brand"
          onClick={() => setTab("home")}
          aria-label="MIRROR X home"
        >
          <span className="brand-mark"><Atom size={21} /></span>
          <span>MIRROR <b>X</b></span>
        </button>

        <div className="top-actions">
          <span className="status">
            <i />
            {lang === "en"
              ? "YOUR PRIVATE UNIVERSE"
              : "TUMHARI PRIVATE DUNIYA"}
          </span>

          <select
            className="language-select"
            aria-label="Choose language"
            value={lang}
            onChange={e => setLang(e.target.value as Language)}
          >
            <option value="en">EN</option>
            <option value="ur">UR</option>
            <option value="mix">MIX</option>
          </select>

          <button
            className="icon-btn mobile-toggle"
            onClick={() => setMobileMenu(v => !v)}
            aria-label="Open menu"
          >
            <Menu size={19} />
          </button>
        </div>
      </header>

      <nav className="top-feature-nav glass" aria-label="All MIRROR X features">
        {nav.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              type="button"
              className={`top-feature-link ${tab === item.id ? "active" : ""}`}
              aria-current={tab === item.id ? "page" : undefined}
              onClick={() => {
                setTab(item.id);
                setMobileMenu(false);
              }}
            >
              <Icon size={15} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="layout">
        <aside className={`sidebar glass ${mobileMenu ? "sidebar-open" : ""}`}>
          <div className="side-label">
            {lang === "en" ? "YOUR SPACE" : "TUMHARI SPACE"}
          </div>

          {nav.map(item => {
            const Icon = item.icon;

            return (
              <button
                key={item.id}
                className={`nav-item ${tab === item.id ? "active" : ""}`}
                onClick={() => {
                  setTab(item.id);
                  setMobileMenu(false);
                }}
              >
                <Icon size={18} />
                <span>{item.label}</span>
                {tab === item.id && (
                  <ChevronRight size={15} className="nav-chevron" />
                )}
              </button>
            );
          })}

          <div className="sidebar-bottom">
            <div className="mini-orb"><Sparkles size={17} /></div>
            <p>{t.navHint}</p>
            <span>BUILD 0.2 · LOCAL FIRST</span>
          </div>
        </aside>

        <main className="main-content">
          {tab === "home" && (
            <section className="page-enter">
              <div className="eyebrow">
                <Sparkles size={14} /> PERSONAL AI UNIVERSE
              </div>

              <h1>
                {t.greeting}
                <br />
                <em>{auth.currentUser?.displayName || current?.name || name || "Creator"}.</em>
              </h1>

              <p className="lead">{t.subtitle}</p>

              <div className="hero-card glass">
                <div className="hero-copy">
                  <span className="pill">
                    <span className="pulse" />
                    MIRROR CORE · {current ? "ONLINE" : "AWAITING YOU"}
                  </span>

                  <h2>{current ? t.yourTwin : t.noTwin}</h2>
                  <p>{current ? t.ready : t.noTwinSub}</p>

                  <button
                    className="primary-btn"
                    onClick={() =>
                      current ? setTab("twin") : setShowCreate(true)
                    }
                  >
                    {current ? t.enter : t.start}
                    <ArrowRight size={17} />
                  </button>
                </div>

                <div className="portal-wrap" aria-label="Abstract glowing mirror portal">
                  <div className="portal-halo" />
                  <div className="portal-ring ring-a" />
                  <div className="portal-ring ring-b" />
                  <div className="portal-core">
                    <span className="portal-star">✦</span>
                    <span className="portal-x">X</span>
                  </div>
                  <div className="orbit orbit-a" />
                  <div className="orbit orbit-b" />
                  <div className="portal-caption">THE OTHER YOU</div>
                </div>
              </div>

              <div className="section-heading">
                <div>
                  <span className="eyebrow">DISCOVER</span>
                  <h2>
                    {lang === "en"
                      ? "Explore your possibilities"
                      : "Apni possibilities explore karo"}
                  </h2>
                </div>
              </div>

              <div className="feature-grid">
                <Feature
                  icon={<GitBranch />}
                  title="Parallel You"
                  desc="Explore alternate versions."
                  onClick={() => setTab("twin")}
                />
                <Feature
                  icon={<WandSparkles />}
                  title="What If?"
                  desc="Test a different possibility."
                  onClick={() => setTab("scenarios")}
                />
                <Feature
                  icon={<Clock3 />}
                  title="Future Timeline"
                  desc="Map your next milestones."
                  onClick={() => setTab("timeline")}
                />
              </div>

              <div className="privacy-strip">
                <LockKeyhole size={17} />
                <span>{t.local} <b>{t.privacy}.</b></span>
              </div>
            </section>
          )}

          {tab === "twin" && (
            <section className="page-enter">
              <div className="eyebrow">
                <UserRound size={14} /> DIGITAL IDENTITY
              </div>

              <h1>
                {t.yourTwin}
                <br />
                <em>{auth.currentUser?.displayName || current?.name || "?"}</em>
              </h1>

              {!current ? (
                <EmptyState
                  title={t.noTwin}
                  text={t.noTwinSub}
                  action={t.start}
                  onClick={() => setShowCreate(true)}
                />
              ) : (
                <div className="twin-layout">
                  <div className="twin-profile glass">
                    <div className="avatar-orb">
                      <UserRound size={42} />
                      <span className="avatar-spark">✦</span>
                    </div>

                    <span className="pill">DIGITAL TWIN · LOCAL</span>
                    <h2>{auth.currentUser?.displayName || current.name}</h2>
                    <p>{current.archetype}</p>

                    <div className="profile-goal">
                      <Target size={16} />
                      <span>{current.note}</span>
                    </div>

                    <button className="secondary-btn" onClick={shareCard}>
                      <Share2 size={16} />
                      {t.share}
                    </button>

                    <button
                      className="text-btn"
                      onClick={() => setShowCreate(true)}
                    >
                      <Plus size={15} />
                      {t.newTwin}
                    </button>
                  </div>

                  <div className="chat-panel glass">
                    <div className="chat-head">
                      <div className="chat-avatar">
                        <Sparkles size={17} />
                      </div>
                      <div>
                        <b>MIRROR CONVERSATION</b>
                        <small>Reflect · Explore · Grow</small>
                      </div>
                      <button
                        className="secondary-btn compact"
                        onClick={exportChatHistory}
                        disabled={messages.length === 0}
                        title="Export conversation as a text file"
                        aria-label="Export conversation"
                      >
                        <Download size={15} />
                      </button>
                      <button
                        className="secondary-btn compact"
                        onClick={clearChatHistory}
                        disabled={aiBusy || messages.length === 0}
                        title="Clear saved conversation"
                        aria-label="Clear saved conversation"
                      >
                        <Trash2 size={15} />
                      </button>
                      <span className="online-dot" />
                    </div>

                    <input
                      className="app-control-input"
                      type="search"
                      value={chatSearch}
                      onChange={e => setChatSearch(e.target.value)}
                      placeholder="Search this conversation…"
                      aria-label="Search conversation messages"
                    />
                    <div className="messages">
                      {(messages.length
                        ? messages
                        : [{ role: "twin" as const, text: t.welcome }]
                      ).filter(m => {
                        const query = chatSearch.trim().toLowerCase();
                        if (!query) return true;
                        const attachmentNames = m.attachments?.map(file => file.name).join(" ") || "";
                        return `${m.text} ${attachmentNames}`.toLowerCase().includes(query);
                      }).map((m, i) => (
                        <div
                          key={i}
                          className={`message ${m.role}`}
                        >
                          <span>{m.role === "twin" ? "MX" : "YOU"}</span>
                          {m.createdAt && !Number.isNaN(Date.parse(m.createdAt)) && (
                            <small className="message-time">{new Date(m.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</small>
                          )}
                          <p>
                            {m.text || (aiBusy ? "Thinking…" : "")}
                          </p>
                          <div className="message-actions">
                            {m.text.trim() && (
                              <button
                                type="button"
                                className="secondary-btn compact"
                                onClick={async () => {
                                  try {
                                    await navigator.clipboard.writeText(m.text);
                                    setToast("Message copied.");
                                  } catch {
                                    setToast("Copy is not available in this browser.");
                                  }
                                }}
                                aria-label="Copy this message"
                                title="Copy message"
                              >
                                <Copy size={13} /> Copy
                              </button>
                            )}
                            <button
                              type="button"
                              className="secondary-btn compact"
                              onClick={() => deleteChatMessage(m)}
                              disabled={aiBusy}
                              aria-label="Delete this message"
                              title="Delete message"
                            >
                              <Trash2 size={13} /> Delete
                            </button>
                          </div>
                          {m.attachments?.length ? (
                            <div className="message-attachments">
                              {m.attachments.map(file => (
                                <div className="message-attachment" key={file.id}>
                                  {file.mimeType.startsWith("image/") ? (
                                    <img src={file.previewUrl} alt={file.name} />
                                  ) : (
                                    <span className="attachment-file-icon">
                                      {file.mimeType.startsWith("video/") ? <Camera size={18} /> :
                                        file.mimeType.startsWith("audio/") ? <Mic size={18} /> : <FileText size={18} />}
                                    </span>
                                  )}
                                  <small>{file.name}</small>
                                </div>
                              ))}
                            </div>
                          ) : null}
                        </div>
                      ))}
                      {messages.length > 0 && chatSearch.trim() && !messages.some(m => {
                        const query = chatSearch.trim().toLowerCase();
                        const attachmentNames = m.attachments?.map(file => file.name).join(" ") || "";
                        return `${m.text} ${attachmentNames}`.toLowerCase().includes(query);
                      }) && <p className="ai-help">No matching messages found.</p>}
                    </div>

                    {pendingFiles.length > 0 && (
                      <div className="pending-attachments">
                        {pendingFiles.map(file => (
                          <div className="pending-attachment" key={file.id}>
                            {file.mimeType.startsWith("image/") ? (
                              <img src={file.previewUrl} alt={file.name} />
                            ) : (
                              <span className="attachment-file-icon">
                                {file.mimeType.startsWith("video/") ? <Camera size={18} /> :
                                  file.mimeType.startsWith("audio/") ? <Mic size={18} /> : <FileText size={18} />}
                              </span>
                            )}
                            <small>{file.name}</small>
                            <button type="button" onClick={() => removePendingFile(file.id)} aria-label={`Remove ${file.name}`}>
                              <X size={14} />
                            </button>
                          </div>
                        ))}
                      </div>
                    )}

                    <form
                      className="chat-compose"
                      onSubmit={e => {
                        e.preventDefault();
                        sendMessage();
                      }}
                    >
                      <label className="attach-btn" title="Attach image, video, PDF, text or audio">
                        <Paperclip size={18} />
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp,video/mp4,video/mpeg,video/quicktime,video/webm,audio/mpeg,audio/mp3,audio/wav,audio/mp4,audio/aac,application/pdf,text/plain"
                          multiple
                          disabled={aiBusy}
                          onChange={e => {
                            addFiles(e.target.files);
                            e.currentTarget.value = "";
                          }}
                        />
                      </label>
                      <label className="attach-btn" title="Take a photo">
                        <Camera size={18} />
                        <input
                          type="file"
                          accept="image/*"
                          capture="environment"
                          disabled={aiBusy}
                          onChange={e => {
                            addFiles(e.target.files);
                            e.currentTarget.value = "";
                          }}
                        />
                      </label>
                      <label className="attach-btn" title="Choose an audio recording">
                        <Mic size={18} />
                        <input
                          type="file"
                          accept="audio/*"
                          disabled={aiBusy}
                          onChange={e => {
                            addFiles(e.target.files);
                            e.currentTarget.value = "";
                          }}
                        />
                      </label>
                      <input
                        value={chatInput}
                        onChange={e => setChatInput(e.target.value)}
                        placeholder={t.placeholder}
                        disabled={aiBusy}
                      />
                      <button
                        className="send-btn"
                        type="submit"
                        disabled={aiBusy || (!chatInput.trim() && !pendingFiles.length)}
                        aria-label={t.send}
                      >
                        <ArrowRight size={18} />
                      </button>
                    </form>

                    <small className="demo-note">
                      {apiKey
                        ? "Gemini API · Free-tier limits apply"
                        : "Add your Gemini API key in Settings to enable AI."}
                    </small>

                    {aiBusy && (
                      <small className="demo-note">
                        MIRROR X is responding…
                      </small>
                    )}

                    {aiError && <p className="ai-error">{aiError}</p>}
                  </div>
                </div>
              )}
            </section>
          )}

          {tab === "scenarios" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow">
                <GitBranch size={14} /> POSSIBILITY ENGINE
              </div>

              <h1>
                {t.scenarioTitle}
                <br />
                <em>what if?</em>
              </h1>

              <p className="lead">
                Explore a choice from more than one angle.
              </p>

              <div className="glass scenario-box">
                <label>YOUR POSSIBILITY</label>

                <textarea
                  value={scenario}
                  onChange={e => setScenario(e.target.value)}
                  placeholder={t.scenarioHint}
                  rows={4}
                />

                <button
                  className="primary-btn"
                  onClick={exploreScenario}
                  disabled={!scenario.trim() || aiBusy}
                >
                  <Sparkles size={17} />
                  {aiBusy ? "Exploring…" : t.simulate}
                </button>
              </div>

              {scenarioResult && (
                <div className="glass result-card page-enter">
                  <div className="result-title">
                    <Brain size={18} />
                    <b>MIRROR REFLECTION</b>
                  </div>
                  <p>{scenarioResult}</p>
                  <div className="disclaimer">
                    <CircleHelp size={15} />
                    {t.reflection}
                  </div>
                </div>
              )}

              {aiError && <p className="ai-error">{aiError}</p>}
            </section>
          )}

          {tab === "timeline" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow">
                <Clock3 size={14} /> PERSONAL EVOLUTION
              </div>

              <h1>
                Your future
                <br />
                <em>timeline.</em>
              </h1>

              <p className="lead">{t.timelineSub}</p>

              <div className="glass milestone-form">
                <label>{t.addGoal}</label>

                <div className="inline-form">
                  <input
                    value={milestone}
                    onChange={e => setMilestone(e.target.value)}
                    onKeyDown={e => e.key === "Enter" && addMilestone()}
                    placeholder={t.goalPlaceholder}
                  />

                  <button
                    className="primary-btn compact"
                    onClick={addMilestone}
                  >
                    <Plus size={17} />
                  </button>
                </div>
              </div>

              <div className="timeline-list">
                {milestones.length === 0 ? (
                  <div className="empty-line">{t.emptyTimeline}</div>
                ) : (
                  milestones.map((m, i) => (
                    <div
                      className="milestone glass"
                      key={`${m}-${i}`}
                    >
                      <div className="milestone-dot">
                        <Check size={14} />
                      </div>
                      <span>{m}</span>
                      <button
                        className="delete-btn"
                        onClick={() =>
                          setMilestones(prev =>
                            prev.filter((_, n) => n !== i)
                          )
                        }
                        aria-label="Delete milestone"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </section>
          )}


          {tab === "life" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><Target size={14} /> PERSONAL CONTROL CENTER</div>
              <h1>Your life,<br /><em>in motion.</em></h1>
              <p className="lead">Tasks, goals, habits and notes — saved on this device. No AI call needed.</p>
              <div className="life-stats">
                <div className="glass life-stat"><b>{lifeTasks.filter(x => !x.done).length}</b><span>TO DO</span></div>
                <div className="glass life-stat"><b>{lifeTasks.filter(x => x.done).length}</b><span>COMPLETED</span></div>
                <div className="glass life-stat"><b>{Object.values(lifeHabits).filter(Boolean).length}</b><span>HABITS DONE</span></div>
              </div>
              <div className="glass life-card">
                <div className="eyebrow"><Plus size={13} /> TASK PLANNER</div><h2>Quick tasks</h2>
                <form className="life-task-form" onSubmit={e => { e.preventDefault(); addLifeTask(); }}>
                  <input aria-label="New task" maxLength={120} value={lifeTaskDraft} onChange={e => setLifeTaskDraft(e.target.value)} placeholder="What do you need to do?" />
                  <div className="life-form-row">
                    <input aria-label="Due date" type="date" value={lifeDueDate} onChange={e => setLifeDueDate(e.target.value)} />
                    <select aria-label="Priority" value={lifePriority} onChange={e => setLifePriority(e.target.value as LifeTask["priority"])}><option>Low</option><option>Medium</option><option>High</option></select>
                    <button className="primary-btn compact" type="submit" disabled={!lifeTaskDraft.trim()}><Plus size={15} /> Add</button>
                  </div>
                </form>
                <div className="life-task-list">
                  {lifeTasks.length === 0 ? <p className="life-empty">No tasks yet. Add your first small step above.</p> : lifeTasks.map(task => (
                    <article className={`life-task ${task.done ? "is-done" : ""}`} key={task.id}>
                      <button className="life-check" onClick={() => setLifeTasks(prev => prev.map(x => x.id === task.id ? { ...x, done: !x.done } : x))} aria-label={task.done ? "Mark active" : "Complete task"}><Check size={15} /></button>
                      <div className="life-task-copy"><b>{task.title}</b><small>{task.dueDate ? new Date(task.dueDate + "T00:00:00").toLocaleDateString() : "No due date"} · <span className={`priority-${task.priority.toLowerCase()}`}>{task.priority}</span></small></div>
                      <button className="delete-btn" onClick={() => setLifeTasks(prev => prev.filter(x => x.id !== task.id))} aria-label="Delete task"><Trash2 size={14} /></button>
                    </article>
                  ))}
                </div>
              </div>
              <div className="glass life-card">
                <div className="eyebrow"><Check size={13} /> DAILY HABITS</div><h2>Small wins, every day.</h2>
                <div className="life-habits">
                  {["Drink enough water","Read or learn for 15 minutes","Move your body","Plan tomorrow"].map(habit => <label className="life-habit" key={habit}><input type="checkbox" checked={!!lifeHabits[habit]} onChange={e => setLifeHabits(prev => ({...prev,[habit]:e.target.checked}))} /><span>{habit}</span></label>)}
                </div>
                <p className="footnote">Habit ticks stay saved on this device. Reset them when you start a new day.</p>
                <button className="secondary-btn" onClick={() => setLifeHabits({})}>Reset daily habits</button>
              </div>
              <div className="glass life-card">
                <div className="eyebrow"><Target size={13} /> YOUR MAIN GOAL</div><h2>Keep your focus clear.</h2>
                <textarea className="life-textarea" maxLength={500} rows={2} value={lifeGoal} onChange={e => setLifeGoal(e.target.value)} placeholder="One important goal you want to achieve..." />
                <label className="life-label">QUICK NOTES</label>
                <textarea className="life-textarea" maxLength={3000} rows={5} value={lifeNote} onChange={e => setLifeNote(e.target.value)} placeholder="Write ideas, reminders or anything you want to keep..." />
                <button className="secondary-btn" onClick={exportLifeData}><FileText size={15} /> Export life data</button>
                <p className="footnote">Tasks, goal, notes and habits auto-save locally. This is not a cloud backup or guaranteed alarm service.</p>
              </div>
            </section>
          )}

          {tab === "memory" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><Brain size={14} /> YOUR PRIVATE CONTEXT</div>
              <h1>Long-term<br /><em>memory.</em></h1>
              <p className="lead">Save useful details yourself. MIRROR X keeps them on this device and uses them to make future Gemini replies more relevant.</p>
              <div className="glass memory-editor">
                <label htmlFor="memory-note">ADD A MEMORY</label>
                <textarea id="memory-note" rows={3} maxLength={500} value={memoryDraft} onChange={e => setMemoryDraft(e.target.value)} placeholder="Example: I prefer short replies in Roman Urdu." />
                <div className="memory-editor-footer">
                  <small>{memoryDraft.length}/500 · Only save what you choose.</small>
                  <button className="primary-btn compact" onClick={addMemory} disabled={!memoryDraft.trim()}><Plus size={16} /> Save memory</button>
                </div>
              </div>
              <div className="memory-list-head">
                <div><span className="eyebrow">SAVED ON THIS DEVICE</span><h2>{memories.length} memories</h2></div>
                <button className="secondary-btn memory-export" onClick={exportMemories} disabled={!memories.length}><Share2 size={15} /> Export backup</button>
              </div>
              {memories.length === 0 ? (
                <div className="empty-line">No memories saved yet. Add one above whenever you want MIRROR X to remember something.</div>
              ) : (
                <div className="memory-list">
                  {memories.slice().reverse().map(item => (
                    <article className="memory-item glass" key={item.id}>
                      <div className="memory-item-icon"><Brain size={16} /></div>
                      <p>{item.text}</p>
                      <button className="delete-btn" onClick={() => setMemories(prev => prev.filter(memory => memory.id !== item.id))} aria-label="Delete memory" title="Delete memory"><Trash2 size={15} /></button>
                    </article>
                  ))}
                </div>
              )}
              <p className="footnote">Memory is optional. Saved notes are included only when you send a Gemini request. You can delete any note or clear all app data in Settings.</p>
            </section>
          )}

          {tab === "translate" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><Languages size={14} /> LANGUAGE BRIDGE</div>
              <h1>AI<br /><em>translator.</em></h1>
              <p className="lead">Translate text with Gemini. Choose the source and target language, then get a clean translation.</p>
              <div className="glass scenario-box translator-box">
                <label htmlFor="translation-source">FROM</label>
                <select id="translation-source" className="translator-select" value={sourceLanguage} onChange={e => setSourceLanguage(e.target.value)}>
                  {["Auto-detect","English","Roman Urdu","Urdu","Punjabi","Arabic","Hindi","French","German","Spanish","Chinese","Japanese","Turkish"].map(item => <option key={item}>{item}</option>)}
                </select>
                <label htmlFor="translation-target">TRANSLATE INTO</label>
                <select id="translation-target" className="translator-select" value={targetLanguage} onChange={e => setTargetLanguage(e.target.value)}>
                  {["Roman Urdu","English","Urdu","Punjabi","Arabic","Hindi","French","German","Spanish","Chinese","Japanese","Turkish"].map(item => <option key={item}>{item}</option>)}
                </select>
                <label htmlFor="translation-text">YOUR TEXT</label>
                <textarea id="translation-text" rows={7} maxLength={5000} value={translationText} onChange={e => setTranslationText(e.target.value)} placeholder="Yahan apna text likho ya paste karo…" />
                <small className="translator-count">{translationText.length}/5000 characters</small>
                <button className="primary-btn" onClick={translateText} disabled={!translationText.trim() || translationBusy || aiBusy}>
                  <Languages size={17} /> {translationBusy ? "Translating…" : "Translate now"}
                </button>
              </div>
              {translatedText && (
                <div className="glass result-card page-enter translator-result">
                  <div className="result-title"><Sparkles size={18} /><b>TRANSLATION · {targetLanguage.toUpperCase()}</b></div>
                  <p>{translatedText}</p>
                  <button className="secondary-btn" onClick={async () => { try { await navigator.clipboard.writeText(translatedText); setToast("Translation copied."); } catch { setToast("Copy is not available in this browser."); } }}><Copy size={15} /> Copy translation</button>
                </div>
              )}
              {aiError && <p className="ai-error">{aiError}</p>}
              <p className="footnote">Gemini free-tier limits apply. If the free quota is reached, translation pauses until the quota resets. No paid fallback.</p>
            </section>
          )}

          {tab === "voice" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><Mic size={14} /> LIVE VOICE SPACE</div>
              <h1>Talk to<br /><em>MIRROR X.</em></h1>
              <p className="lead">Speak naturally. Gemini creates the reply; your browser reads it aloud.</p>
              <div className="glass voice-card">
                <div className={`voice-orb ${voiceListening ? "is-listening" : voiceBusy ? "is-thinking" : voiceSpeaking ? "is-speaking" : ""}`}>
                  <Mic size={34} />
                </div>
                <div className="voice-status">{voiceListening ? "LISTENING…" : voiceBusy ? "GEMINI IS THINKING…" : voiceSpeaking ? "SPEAKING…" : "READY WHEN YOU ARE"}</div>
                <div className="voice-controls">
                  {!wakeWordEnabled ? (
                    <button className="secondary-btn" onClick={startWakeWord}><Mic size={16} /> Enable “Hey MIRROR X”</button>
                  ) : (
                    <button className="secondary-btn" onClick={stopWakeWord}><X size={16} /> Disable wake word</button>
                  )}
                  {!voiceListening ? (
                    <button className="primary-btn" onClick={startVoiceListening}><Mic size={17} /> {voiceBusy ? "Interrupt & talk" : "Start talking"}</button>
                  ) : (
                    <button className="primary-btn" onClick={stopVoiceListening}><X size={17} /> Stop listening</button>
                  )}
                  {(voiceSpeaking || voicePaused) && (
                    <>
                      {voicePaused
                        ? <button className="secondary-btn" onClick={resumeVoiceSpeaking}><Play size={15} /> Resume voice</button>
                        : <button className="secondary-btn" onClick={pauseVoiceSpeaking}>Pause voice</button>}
                      <button className="secondary-btn" onClick={stopVoiceSpeaking}><X size={15} /> Stop voice</button>
                    </>
                  )}
                </div>
                {voiceConversation.length > 0 && (
                  <div className="voice-reply voice-history">
                    <div className="result-title"><b>RECENT CONVERSATION</b><button className="secondary-btn" onClick={clearVoiceConversation}>Clear chat</button></div>
                    {voiceConversation.map((item, index) => (
                      <div className="voice-history-item" key={index}>
                        <span>{item.role === "user" ? "YOU" : "MIRROR X"}</span>
                        <p>{item.text}</p>
                      </div>
                    ))}
                  </div>
                )}
                <label htmlFor="voice-text">OR TYPE A MESSAGE</label>
                <textarea id="voice-text" rows={3} maxLength={1200} value={voiceInput} onChange={e => setVoiceInput(e.target.value)} placeholder="Type what you want to say…" />
                <button className="primary-btn voice-send" onClick={() => answerVoice(voiceInput)} disabled={!voiceInput.trim() || voiceBusy}><ArrowRight size={16} /> {voiceBusy ? "Thinking…" : "Send to Gemini"}</button>
                {voiceReply && <div className="voice-reply"><span>GEMINI REPLY</span><p>{voiceReply}</p><button className="secondary-btn" onClick={() => speakVoiceReply(voiceReply)}><Mic size={15} /> Play reply again</button></div>}
              </div>
              {aiError && <p className="ai-error">{aiError}</p>}
              <p className="footnote">Wake word works only while MIRROR X stays open and visible; it is not an always-on background or screen-off assistant. Browser/device speech recognition and playback are used, not Gemini Live voice. Free-tier Gemini text replies only; no paid fallback.</p>
            </section>
          )}

                    {tab === "apps" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><Smartphone size={14} /> APP CONTROL</div>
              <h1>Your apps,<br /><em>one space.</em></h1>
              <p className="lead">Open supported apps and prepare WhatsApp messages. You always review and send messages yourself.</p>

              <div className="glass app-control-card">
                <div className="app-control-heading">
                  <div className="app-control-icon"><MessageCircle size={23} /></div>
                  <div><b>WhatsApp</b><small>Open a chat or prepare a message</small></div>
                </div>
                <label htmlFor="wa-number">PHONE NUMBER (WITH COUNTRY CODE)</label>
                <input id="wa-number" className="app-control-input" type="tel" inputMode="tel" placeholder="e.g. 923001234567" value={whatsAppNumber} onChange={e => setWhatsAppNumber(e.target.value)} />
                <small className="app-control-hint">Digits only is best. Pakistan example starts with 92, without the + sign.</small>
                <label htmlFor="wa-message">MESSAGE DRAFT</label>
                <textarea id="wa-message" className="app-control-textarea" rows={4} maxLength={2000} placeholder="Write your WhatsApp message…" value={whatsAppMessage} onChange={e => setWhatsAppMessage(e.target.value)} />
                <div className="app-control-actions">
                  <button className="primary-btn" onClick={openWhatsApp}> <MessageCircle size={15} /> Open WhatsApp</button>
                  <button className="secondary-btn" onClick={copyWhatsAppMessage} disabled={!whatsAppMessage.trim()}><Copy size={14} /> Copy draft</button>
                </div>
                <p className="app-control-safe">MIRROR X never sends a message automatically. WhatsApp opens with your draft; check it and tap Send yourself.</p>
              </div>

              <div className="glass app-control-card">
                <div className="eyebrow">QUICK APP LAUNCHER</div>
                <div className="app-launch-grid">
                  <button onClick={() => openAppLink("https://www.youtube.com", "YouTube")}><Play size={18} /><span>YouTube</span></button>
                  <button onClick={() => openAppLink("https://www.google.com/maps", "Google Maps")}><MapPin size={18} /><span>Maps</span></button>
                  <button onClick={() => openAppLink("https://mail.google.com", "Gmail")}><Mail size={18} /><span>Gmail</span></button>
                  <button onClick={() => openAppLink("https://www.instagram.com", "Instagram")}><Instagram size={18} /><span>Instagram</span></button>
                  <button onClick={() => openAppLink("https://t.me", "Telegram")}><Send size={18} /><span>Telegram</span></button>
                  <button onClick={() => openAppLink("https://www.google.com", "Google")}><Globe2 size={18} /><span>Google</span></button>
                </div>
              </div>
            </section>
          )}

{tab === "coding" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><Code2 size={14} /> CODE WORKSPACE</div>
              <h1>AI<br /><em>coding lab.</em></h1>
              <p className="lead">Generate, understand, debug and review code with Gemini.</p>
              <div className="glass scenario-box coding-box">
                <label htmlFor="coding-mode">TASK</label>
                <select id="coding-mode" className="translator-select" value={codingMode} onChange={e => setCodingMode(e.target.value)}>
                  {["Generate code","Explain code","Debug code","Review code"].map(item => <option key={item}>{item}</option>)}
                </select>
                <label htmlFor="coding-language">PROGRAMMING LANGUAGE</label>
                <select id="coding-language" className="translator-select" value={codingLanguage} onChange={e => setCodingLanguage(e.target.value)}>
                  {["JavaScript","TypeScript","Python","Kotlin","Java","C","C++","HTML/CSS","React","SQL","Other / detect"].map(item => <option key={item}>{item}</option>)}
                </select>
                <label htmlFor="coding-request">WHAT DO YOU NEED?</label>
                <textarea id="coding-request" rows={4} maxLength={2000} value={codingRequest} onChange={e => setCodingRequest(e.target.value)} placeholder="Describe the feature, error or code task…" />
                <label htmlFor="coding-input">PASTE CODE / EXTRA CONTEXT (OPTIONAL)</label>
                <textarea id="coding-input" rows={7} maxLength={4000} value={codingInput} onChange={e => setCodingInput(e.target.value)} placeholder="Paste your existing code here…" />
                <small className="translator-count">{codingInput.length}/4000 code characters</small>
                <button className="primary-btn" onClick={runCodingAssistant} disabled={!codingRequest.trim() || codingBusy || aiBusy || translationBusy}>
                  <Code2 size={17} /> {codingBusy ? "Working…" : "Run coding assistant"}
                </button>
              </div>
              {codingResult && (
                <div className="glass result-card page-enter coding-result">
                  <div className="result-title"><Sparkles size={18} /><b>CODING RESULT</b></div>
                  <pre>{codingResult}</pre>
                  <button className="secondary-btn" onClick={async () => { try { await navigator.clipboard.writeText(codingResult); setToast("Code response copied."); } catch { setToast("Copy is not available in this browser."); } }}><Copy size={15} /> Copy result</button>
                </div>
              )}
              {aiError && <p className="ai-error">{aiError}</p>}
              <p className="footnote">Gemini free-tier limits apply. Code is generated as text only; MIRROR X does not execute or sandbox it. Review code before using it. No paid fallback.</p>
            </section>
          )}

          {tab === "settings" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow">
                <Settings2 size={14} /> CONTROL CENTER
              </div>

              <h1>
                Settings
                <br />
                <em>& privacy.</em>
              </h1>

              <div className="glass settings-card">
                <div className="setting-row">
                  <div className="setting-icon"><Languages /></div>
                  <div>
                    <b>{t.language}</b>
                    <small>Choose your reply language</small>
                  </div>

                  <select
                    value={lang}
                    onChange={e => setLang(e.target.value as Language)}
                  >
                    <option value="en">English</option>
                    <option value="ur">Roman Urdu</option>
                    <option value="mix">Roman English Mix</option>
                  </select>
                </div>

                <div className="setting-row">
                  <div className="setting-icon"><Mic /></div>
                  <div><b>Assistant voice</b><small>Choose a female or male assistant style and voice preference</small></div>
                  <select value={assistantGender} onChange={e => setAssistantGender(e.target.value as "female" | "male")} aria-label="Assistant voice gender">
                    <option value="female">Female</option><option value="male">Male</option>
                  </select>
                </div>

                <div className="setting-row">
                  <div className="setting-icon"><LockKeyhole /></div>
                  <div>
                    <b>{t.privacy}</b>
                    <small>{t.local}</small>
                  </div>
                  <span className="safe-tag">
                    <Check size={13} /> LOCAL
                  </span>
                </div>

                <div className="setting-row">
                  <div className="setting-icon"><Activity /></div>
                  <div>
                    <b>Offline-first</b>
                    <small>{t.offline}</small>
                  </div>
                  <span className="safe-tag">ON</span>
                </div>

                <div className="glass scenario-box ai-key-card">
                  <label>GEMINI API KEY</label>

                  <p className="ai-help">
                    Use your Google AI Studio key. It is stored only
                    in this browser tab, not in GitHub or MIRROR X servers.
                  </p>
                  <p className="ai-help">
                    FREE-TIER ONLY: Do not link Cloud Billing or add paid credits to this Google project.
                    If Google asks you to set up billing or upgrade, stop and do not continue.
                    MIRROR X cannot block charges on a billing-enabled API key.
                  </p>

                  <input
                    className="api-key-input"
                    type={showKey ? "text" : "password"}
                    autoComplete="off"
                    spellCheck={false}
                    value={keyDraft}
                    onChange={e => setKeyDraft(e.target.value)}
                    placeholder="Paste your Gemini API key"
                  />

                  <div className="api-key-actions">
                    <button
                      className="primary-btn compact"
                      onClick={saveApiKey}
                    >
                      Save key
                    </button>

                    <button
                      className="secondary-btn"
                      onClick={() => setShowKey(v => !v)}
                    >
                      {showKey ? "Hide key" : "Show key"}
                    </button>

                    <button className="danger-btn" onClick={clearApiKey}>
                      Remove
                    </button>
                  </div>

                  <p className="ai-help">
                    Browser keys can be inspected by someone with access
                    to this browser. Use a dedicated key restricted to
                    the Gemini API. Never share it.
                  </p>

                  <div className="disclaimer">
                    {apiKey ? "Gemini key active in this tab" : "No AI key connected"}
                  </div>

                  {aiError && <p className="ai-error">{aiError}</p>}
                </div>

                <div className="glass scenario-box backup-card">
                  <label>FULL DATA BACKUP</label>
                  <p className="ai-help">Export or restore your twin profile, milestones, memories, Life Manager tasks and preferences. Your Gemini API key and chat history are never included.</p>
                  <div className="api-key-actions">
                    <button className="primary-btn compact" onClick={exportFullBackup}><Download size={15} /> Export backup</button>
                    <button className="secondary-btn" onClick={() => backupInputRef.current?.click()}><Upload size={15} /> Restore backup</button>
                  </div>
                  <input
                    ref={backupInputRef}
                    type="file"
                    accept="application/json,.json"
                    style={{ display: "none" }}
                    onChange={e => {
                      const file = e.target.files?.[0];
                      if (file) void importFullBackup(file);
                      e.currentTarget.value = "";
                    }}
                  />
                  <p className="ai-help">Restore replaces the current local app data after confirmation. Keep backup files private; they may contain personal information.</p>
                </div>

                <div className="setting-row danger-row">
                  <div className="setting-icon"><Trash2 /></div>
                  <div>
                    <b>{t.delete}</b>
                    <small>This cannot be undone.</small>
                  </div>
                  <button className="danger-btn" onClick={deleteProfile}>
                    Delete
                  </button>
                </div>
              </div>

              <p className="footnote">
                MIRROR X · v0.3 · Google sign-in required; personal app data stays on this device.
              </p>
            </section>
          )}
        </main>
      </div>

      {showCreate && (
        <div
          className="modal-backdrop"
          onMouseDown={e =>
            e.target === e.currentTarget && setShowCreate(false)
          }
        >
          <div className="modal glass page-enter">
            <button
              className="modal-close"
              onClick={() => setShowCreate(false)}
            >
              <X size={19} />
            </button>

            <div className="modal-symbol"><Atom size={26} /></div>
            <div className="eyebrow">INITIALIZE YOUR MIRROR</div>
            <h2>{t.create}</h2>
            <p>{t.createSub}</p>

            <label>{t.name}</label>
            <input
              value={name}
              onChange={e => setName(e.target.value)}
              placeholder="Your name"
            />

            <label>Choose your assistant voice</label>
            <select className="profile-gender-select" value={assistantGender} onChange={e => setAssistantGender(e.target.value as "female" | "male")}>
              <option value="female">Female assistant</option>
              <option value="male">Male assistant</option>
            </select>

            <label>{t.goal}</label>
            <textarea
              rows={3}
              value={goal}
              onChange={e => setGoal(e.target.value)}
              placeholder={t.goalHint}
            />

            <label>{t.archetype}</label>

            <div className="archetype-grid">
              {t.archetypes.map(a => (
                <button
                  key={a}
                  className={`archetype ${archetype === a ? "selected" : ""}`}
                  onClick={() => setArchetype(a)}
                >
                  {a}
                </button>
              ))}
            </div>

            <button
              className="primary-btn full"
              onClick={createTwin}
            >
              {t.save}
              <ArrowRight size={17} />
            </button>

            <small className="modal-privacy">
              <LockKeyhole size={13} />
              {t.local}
            </small>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast">
          <Check size={16} />
          {toast}
        </div>
      )}

      <footer className="footer">
        <span>© 2026 MIRROR X</span>
        <span>MEET THE OTHER VERSION OF YOU</span>
        <span><Globe2 size={13} /> ANDROID + WEB</span>
      </footer>
    </div>
  );
}

function Feature({
  icon,
  title,
  desc,
  onClick
}: {
  icon: React.ReactNode;
  title: string;
  desc: string;
  onClick: () => void;
}) {
  return (
    <button className="feature-card glass" onClick={onClick}>
      <div className="feature-icon">{icon}</div>
      <b>{title}</b>
      <p>{desc}</p>
      <ArrowRight size={16} className="feature-arrow" />
    </button>
  );
}

function EmptyState({
  title,
  text,
  action,
  onClick
}: {
  title: string;
  text: string;
  action: string;
  onClick: () => void;
}) {
  return (
    <div className="empty-state glass">
      <div className="empty-orb"><Sparkles size={28} /></div>
      <h2>{title}</h2>
      <p>{text}</p>
      <button className="primary-btn" onClick={onClick}>
        {action}
        <ArrowRight size={17} />
      </button>
    </div>
  );
}
