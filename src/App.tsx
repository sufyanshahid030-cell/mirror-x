import { useEffect, useState } from "react";
import type { FormEvent, ReactNode } from "react";
import {
  Activity, ArrowRight, Atom, Brain, Check, ChevronRight,
  CircleHelp, Clock3, GitBranch, Globe2, Home, Languages,
  LockKeyhole, Menu, Plus, Settings2, Share2, Sparkles,
  Target, Trash2, UserRound, WandSparkles, X
} from "lucide-react";
import {
  askGemini,
  listFreeGeminiModels,
  FREE_GEMINI_MODELS,
  type FreeGeminiModel
} from "./gemini";

type Twin = {
  id: string;
  name: string;
  archetype: string;
  note: string;
  createdAt: string;
};

type Message = {
  role: "user" | "twin";
  text: string;
};

type Tab = "home" | "twin" | "scenarios" | "timeline" | "settings";
type Lang = "en" | "ur";

const STORE = "mirror-x-v1";
const KEY_STORE = "mirror-x-gemini-key";
const MODEL_STORE = "mirror-x-model";

const archetypes = [
  "The Builder",
  "The Explorer",
  "The Creator",
  "The Strategist"
];

const copy = {
  en: {
    greeting: "Your universe,",
    subtitle: "A space to explore the possible versions of you.",
    enter: "Enter your mirror",
    create: "Create your digital twin",
    createSub: "Start with a few details. Your profile stays on this device.",
    name: "What should your twin call you?",
    goal: "What are you working toward?",
    goalHint: "Build a business, learn design, become more confident",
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
    goalPlaceholder: "Publish my first portfolio",
    saveMilestone: "Add milestone",
    emptyTimeline: "Your milestones will appear here.",
    noTwin: "Your mirror is waiting",
    noTwinSub: "Create a digital twin to begin exploring your personal universe.",
    start: "Create twin",
    delete: "Delete local profile",
    language: "Language",
    english: "English",
    roman: "Roman Urdu",
    local: "Your data is stored locally on this device.",
    privacy: "Private by design",
    offline: "Your profiles stay on this device. The hosted app needs internet.",
    placeholder: "Ask your twin anything…",
    send: "Send",
    welcome: "I’m your reflection — a thinking space built from the goals and preferences you choose to share. What would you like to explore?",
    copied: "Copied!",
    share: "Share your twin card",
    newTwin: "New version",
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
    goalHint: "Business banana, design seekhna",
    archetype: "Konsa version explore karna hai?",
    save: "Mera twin banao",
    home: "Overview",
    twin: "Mera twin",
    scenarios: "Agar aisa ho?",
    timeline: "Timeline",
    settings: "Settings",
    yourTwin: "Tumhara digital twin",
    ready: "Tumhare saath explore karne ke liye ready",
    talk: "Twin se baat karo",
    scenarioTitle: "Agar tum…",
    scenarioHint: "Kisi decision ya tabdeeli ke bare mein likho.",
    simulate: "Scenario explore karo",
    reflection: "Ye possibility hai, prediction nahi",
    timelineTitle: "Tumhari future timeline",
    timelineSub: "Apne goal ko chhote practical steps mein badlo.",
    addGoal: "Milestone add karo",
    goalPlaceholder: "Apna pehla portfolio publish karna",
    saveMilestone: "Milestone add karo",
    emptyTimeline: "Tumhare milestones yahan nazar aayenge.",
    noTwin: "Tumhara mirror intezar kar raha hai",
    noTwinSub: "Apni personal universe explore karne ke liye digital twin banao.",
    start: "Twin banao",
    delete: "Local profile delete karo",
    language: "Zabaan",
    english: "English",
    roman: "Roman Urdu",
    local: "Tumhara data isi device par save hota hai.",
    privacy: "Privacy pehle",
    offline: "Profiles isi device par rehte hain; hosted app ke liye internet chahiye.",
    placeholder: "Apne twin se kuch bhi poochho…",
    send: "Bhejo",
    welcome: "Main tumhara reflection hoon. Kya explore karna chahoge?",
    copied: "Copy ho gaya!",
    share: "Twin card share karo",
    newTwin: "Naya version",
    navHint: "Tumhara agla chapter ek sawal se shuru hota hai."
  }
};

function readStore(): any {
  try {
    return JSON.parse(localStorage.getItem(STORE) || "{}");
  } catch {
    return {};
  }
}

function makeId(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

export default function App() {
  const stored = readStore();

  const [tab, setTab] = useState<Tab>("home");
  const [lang, setLang] = useState<Lang>(stored.lang || "en");
  const [name, setName] = useState(stored.name || "");
  const [goal, setGoal] = useState(stored.goal || "");
  const [archetype, setArchetype] = useState(stored.archetype || archetypes[0]);
  const [twins, setTwins] = useState<Twin[]>(stored.twins || []);
  const [activeTwin, setActiveTwin] = useState(stored.activeTwin || "");
  const [milestones, setMilestones] = useState<string[]>(stored.milestones || []);
  const [milestone, setMilestone] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [chatInput, setChatInput] = useState("");
  const [scenario, setScenario] = useState("");
  const [scenarioResult, setScenarioResult] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [mobileMenu, setMobileMenu] = useState(false);
  const [toast, setToast] = useState("");
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState("");

  const [apiKey, setApiKey] = useState(
    () => sessionStorage.getItem(KEY_STORE) || ""
  );
  const [keyDraft, setKeyDraft] = useState(
    () => sessionStorage.getItem(KEY_STORE) || ""
  );
  const [showKey, setShowKey] = useState(false);

  const [selectedModel, setSelectedModel] = useState(
    () => localStorage.getItem(MODEL_STORE) || FREE_GEMINI_MODELS[0].id
  );
  const [availableModels, setAvailableModels] = useState<FreeGeminiModel[]>([]);
  const [modelsLoading, setModelsLoading] = useState(false);
  const [modelsError, setModelsError] = useState("");

  const t = copy[lang];
  const current = twins.find(item => item.id === activeTwin) || twins[0];

  useEffect(() => {
    localStorage.setItem(STORE, JSON.stringify({
      lang, name, goal, archetype, twins, activeTwin, milestones
    }));
  }, [lang, name, goal, archetype, twins, activeTwin, milestones]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(""), 2500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    let cancelled = false;

    if (!apiKey) {
      setAvailableModels([]);
      setModelsError("");
      setModelsLoading(false);
      return;
    }

    setModelsLoading(true);
    setModelsError("");

    listFreeGeminiModels(apiKey)
      .then(models => {
        if (cancelled) return;
        setAvailableModels(models);

        if (!models.length) {
          setModelsError("No supported free-tier models found for this API key.");
          return;
        }

        if (!models.some(model => model.id === selectedModel)) {
          setSelectedModel(models[0].id);
          localStorage.setItem(MODEL_STORE, models[0].id);
        }
      })
      .catch(error => {
        if (!cancelled) {
          setAvailableModels([]);
          setModelsError(
            error instanceof Error ? error.message : "Model discovery failed."
          );
        }
      })
      .finally(() => {
        if (!cancelled) setModelsLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [apiKey]);

  const nav: { id: Tab; label: string; icon: typeof Home }[] = [
    { id: "home", label: t.home, icon: Home },
    { id: "twin", label: t.twin, icon: UserRound },
    { id: "scenarios", label: t.scenarios, icon: GitBranch },
    { id: "timeline", label: t.timeline, icon: Clock3 },
    { id: "settings", label: t.settings, icon: Settings2 }
  ];

  function createTwin() {
    if (!name.trim() || !goal.trim()) {
      setToast("Please enter your name and goal.");
      return;
    }

    const twin: Twin = {
      id: makeId(),
      name: name.trim(),
      archetype,
      note: goal.trim(),
      createdAt: new Date().toISOString()
    };

    setTwins(previous => [...previous, twin]);
    setActiveTwin(twin.id);
    setMessages([{ role: "twin", text: t.welcome }]);
    setShowCreate(false);
    setTab("twin");
  }

  async function sendMessage(event?: FormEvent) {
    event?.preventDefault();

    const value = chatInput.trim();
    if (!value || aiBusy) return;

    if (!apiKey) {
      setAiError("Add your Gemini API key in Settings first.");
      setTab("settings");
      return;
    }

    setAiError("");
    setChatInput("");
    setMessages(previous => [...previous, { role: "user", text: value }]);
    setAiBusy(true);

    try {
      const reply = await askGemini({
        apiKey,
        prompt: value,
        lang,
        model: selectedModel,
        twin: current,
        history: messages.slice(-10).map(message => ({
          role: message.role === "user" ? "user" : "model",
          text: message.text
        }))
      });

      setMessages(previous => [...previous, { role: "twin", text: reply }]);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Gemini request failed.");
    } finally {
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
    setScenarioResult("");
    setAiBusy(true);

    try {
      const reply = await askGemini({
        apiKey,
        lang,
        model: selectedModel,
        twin: current,
        prompt:
          "Explore this what-if scenario. Explain possible benefits, risks, uncertainties, and one small low-risk experiment. Never present it as a prediction. Scenario: " +
          scenario
      });

      setScenarioResult(reply);
    } catch (error) {
      setAiError(error instanceof Error ? error.message : "Gemini request failed.");
    } finally {
      setAiBusy(false);
    }
  }

  function saveApiKey() {
    const value = keyDraft.trim();

    if (!value) {
      setAiError("Paste your Gemini API key first.");
      return;
    }

    sessionStorage.setItem(KEY_STORE, value);
    setApiKey(value);
    setAiError("");
    setToast("Gemini key saved in this browser tab.");
  }

  function clearApiKey() {
    sessionStorage.removeItem(KEY_STORE);
    setApiKey("");
    setKeyDraft("");
    setShowKey(false);
    setAiError("");
    setToast("Gemini key removed.");
  }

  function changeModel(value: string) {
    if (!availableModels.some(model => model.id === value)) return;
    setSelectedModel(value);
    localStorage.setItem(MODEL_STORE, value);
    setToast("Gemini model changed.");
  }

  function addMilestone() {
    if (!milestone.trim()) return;
    setMilestones(previous => [...previous, milestone.trim()]);
    setMilestone("");
  }

  async function shareCard() {
    const text =
      `My MIRROR X twin: ${current?.archetype || archetype}\n` +
      `Exploring: ${current?.note || goal}\n` +
      "Meet the other version of you.";

    if (navigator.share) {
      try {
        await navigator.share({ title: "My MIRROR X Twin", text });
      } catch {
        // Sharing was cancelled or is unavailable.
      }
    } else {
      await navigator.clipboard?.writeText(text);
      setToast(t.copied);
    }
  }

  function deleteProfile() {
    if (!window.confirm("Delete all MIRROR X data stored on this device?")) return;

    localStorage.removeItem(STORE);
    setTwins([]);
    setActiveTwin("");
    setMilestones([]);
    setMessages([]);
    setName("");
    setGoal("");
    setScenarioResult("");
    setToast("Local data cleared.");
  }

  return (
    <div className="app-shell">
      <div className="ambient ambient-one" />
      <div className="ambient ambient-two" />

      <header className="topbar glass">
        <button className="brand" onClick={() => setTab("home")} aria-label="MIRROR X home">
          <span className="brand-mark"><Atom size={21} /></span>
          <span>MIRROR <b>X</b></span>
        </button>

        <div className="top-actions">
          <span className="status">
            <i /> {lang === "en" ? "YOUR PRIVATE UNIVERSE" : "TUMHARI PRIVATE DUNIYA"}
          </span>
          <button className="icon-btn" onClick={() => setLang(lang === "en" ? "ur" : "en")}>
            <Languages size={18} />
            <span className="lang-label">{lang === "en" ? "EN" : "UR"}</span>
          </button>
          <button className="icon-btn mobile-toggle" onClick={() => setMobileMenu(value => !value)}>
            <Menu size={19} />
          </button>
        </div>
      </header>

      <div className="layout">
        <aside className={`sidebar glass ${mobileMenu ? "sidebar-open" : ""}`}>
          <div className="side-label">YOUR SPACE</div>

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
                {tab === item.id && <ChevronRight size={15} className="nav-chevron" />}
              </button>
            );
          })}

          <div className="sidebar-bottom">
            <div className="mini-orb"><Sparkles size={17} /></div>
            <p>{t.navHint}</p>
            <span>BUILD 0.3 · GEMINI AI</span>
          </div>
        </aside>

        <main className="main-content">
          {tab === "home" && (
            <section className="page-enter">
              <div className="eyebrow"><Sparkles size={14} /> PERSONAL AI UNIVERSE</div>
              <h1>{t.greeting}<br /><em>{current?.name || name || "Creator"}.</em></h1>
              <p className="lead">{t.subtitle}</p>

              <div className="hero-card glass">
                <div className="hero-copy">
                  <span className="pill">
                    <span className="pulse" /> MIRROR CORE · {current ? "ONLINE" : "AWAITING YOU"}
                  </span>
                  <h2>{current ? t.yourTwin : t.noTwin}</h2>
                  <p>{current ? t.ready : t.noTwinSub}</p>
                  <button className="primary-btn" onClick={() => current ? setTab("twin") : setShowCreate(true)}>
                    {current ? t.enter : t.start} <ArrowRight size={17} />
                  </button>
                </div>

                <div className="portal-wrap">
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
                <div><span className="eyebrow">DISCOVER</span><h2>Explore your possibilities</h2></div>
              </div>

              <div className="feature-grid">
                <Feature icon={<GitBranch />} title="Parallel You" desc="Explore alternate versions." onClick={() => setTab("twin")} />
                <Feature icon={<WandSparkles />} title="What If?" desc="Test a different possibility." onClick={() => setTab("scenarios")} />
                <Feature icon={<Clock3 />} title="Future Timeline" desc="Map your next milestones." onClick={() => setTab("timeline")} />
              </div>

              <div className="privacy-strip">
                <LockKeyhole size={17} /><span>{t.local} <b>{t.privacy}.</b></span>
              </div>
            </section>
          )}

          {tab === "twin" && (
            <section className="page-enter">
              <div className="eyebrow"><UserRound size={14} /> DIGITAL IDENTITY</div>
              <h1>{t.yourTwin}<br /><em>{current?.name || "?"}</em></h1>

              {!current ? (
                <EmptyState title={t.noTwin} text={t.noTwinSub} action={t.start} onClick={() => setShowCreate(true)} />
              ) : (
                <div className="twin-layout">
                  <div className="twin-profile glass">
                    <div className="avatar-orb"><UserRound size={42} /><span className="avatar-spark">✦</span></div>
                    <span className="pill">DIGITAL TWIN · LOCAL</span>
                    <h2>{current.name}</h2>
                    <p>{current.archetype}</p>
                    <div className="profile-goal"><Target size={16} /><span>{current.note}</span></div>
                    <button className="secondary-btn" onClick={shareCard}><Share2 size={16} />{t.share}</button>
                    <button className="text-btn" onClick={() => setShowCreate(true)}><Plus size={15} />{t.newTwin}</button>
                  </div>

                  <div className="chat-panel glass">
                    <div className="chat-head">
                      <div className="chat-avatar"><Sparkles size={17} /></div>
                      <div><b>MIRROR CONVERSATION</b><small>Reflect · Explore · Grow</small></div>
                      <span className="online-dot" />
                    </div>

                    <div className="messages">
                      {(messages.length ? messages : [{ role: "twin" as const, text: t.welcome }]).map((message, index) => (
                        <div key={index} className={`message ${message.role}`}>
                          <span>{message.role === "twin" ? "MX" : "YOU"}</span>
                          <p>{message.text}</p>
                        </div>
                      ))}
                    </div>

                    <form className="chat-compose" onSubmit={sendMessage}>
                      <input value={chatInput} onChange={event => setChatInput(event.target.value)} placeholder={t.placeholder} />
                      <button className="send-btn" type="submit" disabled={aiBusy}><ArrowRight size={18} /></button>
                    </form>

                    <small className="demo-note">
                      {apiKey ? `Gemini · ${selectedModel} · Free-tier limits apply` : "Add your Gemini API key in Settings."}
                    </small>
                    {aiBusy && <small className="demo-note">MIRROR X is thinking…</small>}
                    {aiError && <p className="ai-error">{aiError}</p>}
                  </div>
                </div>
              )}
            </section>
          )}

          {tab === "scenarios" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><GitBranch size={14} /> POSSIBILITY ENGINE</div>
              <h1>{t.scenarioTitle}<br /><em>what if?</em></h1>
              <p className="lead">Explore a choice from more than one angle.</p>

              <div className="glass scenario-box">
                <label>YOUR POSSIBILITY</label>
                <textarea value={scenario} onChange={event => setScenario(event.target.value)} placeholder={t.scenarioHint} rows={4} />
                <button className="primary-btn" onClick={exploreScenario} disabled={!scenario.trim() || aiBusy}>
                  <Sparkles size={17} />{t.simulate}
                </button>
              </div>

              {scenarioResult && (
                <div className="glass result-card page-enter">
                  <div className="result-title"><Brain size={18} /><b>MIRROR REFLECTION</b></div>
                  <p>{scenarioResult}</p>
                  <div className="disclaimer"><CircleHelp size={15} />{t.reflection}</div>
                </div>
              )}
              {aiBusy && <p className="demo-note">MIRROR X is thinking…</p>}
              {aiError && <p className="ai-error">{aiError}</p>}
            </section>
          )}

          {tab === "timeline" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><Clock3 size={14} /> PERSONAL EVOLUTION</div>
              <h1>{t.timelineTitle}</h1>
              <p className="lead">{t.timelineSub}</p>

              <div className="glass milestone-form">
                <label>{t.addGoal}</label>
                <div className="inline-form">
                  <input
                    value={milestone}
                    onChange={event => setMilestone(event.target.value)}
                    onKeyDown={event => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        addMilestone();
                      }
                    }}
                    placeholder={t.goalPlaceholder}
                  />
                  <button className="primary-btn compact" onClick={addMilestone}><Plus size={17} /></button>
                </div>
              </div>

              <div className="timeline-list">
                {milestones.length === 0 ? (
                  <div className="empty-line">{t.emptyTimeline}</div>
                ) : milestones.map((item, index) => (
                  <div className="milestone glass" key={`${item}-${index}`}>
                    <div className="milestone-dot"><Check size={14} /></div>
                    <span>{item}</span>
                    <button className="delete-btn" onClick={() => setMilestones(previous => previous.filter((_, i) => i !== index))}>
                      <Trash2 size={15} />
                    </button>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tab === "settings" && (
            <section className="page-enter narrow-page">
              <div className="eyebrow"><Settings2 size={14} /> CONTROL CENTER</div>
              <h1>{t.settings}<br /><em>& privacy.</em></h1>

              <div className="glass settings-card">
                <div className="setting-row">
                  <div className="setting-icon"><Languages /></div>
                  <div><b>{t.language}</b><small>English / Roman Urdu</small></div>
                  <select value={lang} onChange={event => setLang(event.target.value as Lang)}>
                    <option value="en">{t.english}</option>
                    <option value="ur">{t.roman}</option>
                  </select>
                </div>

                <div className="setting-row">
                  <div className="setting-icon"><LockKeyhole /></div>
                  <div><b>{t.privacy}</b><small>{t.local}</small></div>
                  <span className="safe-tag"><Check size={13} /> LOCAL</span>
                </div>

                <div className="setting-row">
                  <div className="setting-icon"><Activity /></div>
                  <div><b>Offline-first</b><small>{t.offline}</small></div>
                  <span className="safe-tag">ON</span>
                </div>

                <div className="glass scenario-box ai-key-card">
                  <label>GEMINI API KEY</label>
                  <p className="ai-help">Your Google AI Studio key stays in this browser tab.</p>
                  <input
                    className="api-key-input"
                    type={showKey ? "text" : "password"}
                    autoComplete="off"
                    spellCheck={false}
                    value={keyDraft}
                    onChange={event => setKeyDraft(event.target.value)}
                    placeholder="Paste your Gemini API key"
                  />

                  <div className="api-key-actions">
                    <button className="primary-btn compact" onClick={saveApiKey}>Save key</button>
                    <button className="secondary-btn" onClick={() => setShowKey(value => !value)}>
                      {showKey ? "Hide key" : "Show key"}
                    </button>
                    <button className="danger-btn" onClick={clearApiKey}>Remove</button>
                  </div>

                  <div className="disclaimer">
                    {apiKey ? "Gemini key active in this tab" : "No AI key connected"}
                  </div>

                  <div className="model-manager">
                    <label>GEMINI MODEL SELECTOR</label>
                    <p className="ai-help">
                      Only the app's free-tier allowlist is selectable. No paid-model fallback.
                    </p>

                    <select
                      value={selectedModel}
                      onChange={event => changeModel(event.target.value)}
                      disabled={!apiKey || modelsLoading || availableModels.length === 0}
                    >
                      {availableModels.map(model => (
                        <option key={model.id} value={model.id}>{model.name}</option>
                      ))}
                    </select>

                    {modelsLoading && <p className="ai-help">Checking available models…</p>}
                    {!modelsLoading && apiKey && availableModels.length === 0 && (
                      <p className="ai-error">No available allowlisted models found.</p>
                    )}
                    {modelsError && <p className="ai-error">{modelsError}</p>}

                    <button
                      className="secondary-btn"
                      disabled={!apiKey || modelsLoading}
                      onClick={() => {
                        setApiKey("");
                        window.setTimeout(() => setApiKey(keyDraft.trim()), 0);
                      }}
                    >
                      Refresh model list
                    </button>

                    <small className="ai-help">
                      Selected: {selectedModel}. Free-tier models still have usage limits.
                    </small>
                  </div>

                  <p className="ai-help">
                    Browser keys can be inspected by someone with access to this browser.
                    Use a dedicated key restricted to the Gemini API. Never share it.
                  </p>
                  {aiError && <p className="ai-error">{aiError}</p>}
                </div>

                <div className="setting-row danger-row">
                  <div className="setting-icon"><Trash2 /></div>
                  <div><b>{t.delete}</b><small>This cannot be undone.</small></div>
                  <button className="danger-btn" onClick={deleteProfile}>Delete</button>
                </div>
              </div>

              <p className="footnote">MIRROR X · v0.3 · Gemini Free Model Manager</p>
            </section>
          )}
        </main>
      </div>

      {showCreate && (
        <div className="modal-backdrop" onMouseDown={event => {
          if (event.target === event.currentTarget) setShowCreate(false);
        }}>
          <div className="modal glass page-enter">
            <button className="modal-close" onClick={() => setShowCreate(false)}><X size={19} /></button>
            <div className="modal-symbol"><Atom size={26} /></div>
            <div className="eyebrow">INITIALIZE YOUR MIRROR</div>
            <h2>{t.create}</h2>
            <p>{t.createSub}</p>

            <label>{t.name}</label>
            <input value={name} onChange={event => setName(event.target.value)} placeholder="Your name" />

            <label>{t.goal}</label>
            <textarea rows={3} value={goal} onChange={event => setGoal(event.target.value)} placeholder={t.goalHint} />

            <label>{t.archetype}</label>
            <div className="archetype-grid">
              {archetypes.map(item => (
                <button
                  key={item}
                  className={`archetype ${archetype === item ? "selected" : ""}`}
                  onClick={() => setArchetype(item)}
                >
                  {item}
                </button>
              ))}
            </div>

            <button className="primary-btn full" onClick={createTwin}>
              {t.save}<ArrowRight size={17} />
            </button>
            <small className="modal-privacy"><LockKeyhole size={13} />{t.local}</small>
          </div>
        </div>
      )}

      {toast && <div className="toast"><Check size={16} />{toast}</div>}

      <footer className="footer">
        <span>© 2026 MIRROR X</span>
        <span>MEET THE OTHER VERSION OF YOU</span>
        <span><Globe2 size={13} /> ANDROID + WEB</span>
      </footer>
    </div>
  );
}

function Feature({ icon, title, desc, onClick }: {
  icon: ReactNode;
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

function EmptyState({ title, text, action, onClick }: {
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
        {action}<ArrowRight size={17} />
      </button>
    </div>
  );
}
