<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";
import SidebarComponent from "./SidebarComponent.vue";
import ViewReflectionPage from "./ViewReflectionPage.vue";
import ExampleLlmChatEngine from "./ExampleLlmChatEngine.vue";

// Storage Keys
const DRAFT_STORAGE_KEY = "speech-capture-draft-v1";
const SESSIONS_STORAGE_KEY = "reflection-coach-sessions-v1";
const LONG_TERM_INSIGHTS_STORAGE_KEY = "reflection-coach-long-term-insights-v1";
const LONG_TERM_INSIGHTS_NOTES_KEY = "reflection-coach-long-term-notes-v1";
const USER_FIRST_NAME_STORAGE_KEY = "reframe-user-first-name-v1";
const WELCOME_MODAL_SEEN_SESSION_KEY = "reframe-welcome-seen-v1";

const SpeechRecognitionCtor =
    typeof window !== "undefined"
        ? window.SpeechRecognition || window.webkitSpeechRecognition
        : null;

const AUTO_PAUSE_PERIOD_MS = 1;

// --- State ---
const isSpeechSupported = ref(Boolean(SpeechRecognitionCtor));
const isListening = ref(false);
const isBusy = ref(false);
const micPermissionState = ref("unknown");
const recognitionLanguage = ref("en-US");
const finalTranscript = ref("");
const interimTranscript = ref("");
const typedInput = ref("");
const errorMessage = ref("");

const accumulatedSpokenSeconds = ref(0);
const activeSessionSeconds = ref(0);
const finalSegmentCount = ref(0);
const cumulativeConfidence = ref(0);

// --- History & Sidebar State ---
const savedSessions = ref([]);
const selectedSessionId = ref(null);
const currentEmotionalFocus = ref('stress');
const llmEngineRef = ref(null);
const llmResponse = ref(null);
const activeViewMode = ref("reflect");
const longTermInsightsModel = ref(null);
const isRefreshingLongTermInsights = ref(false);
const draftReflectionNote = ref("");
const draftReflectionNoteUpdatedAt = ref("");
const longTermInsightsNote = ref("");
const longTermInsightsNoteUpdatedAt = ref("");
const userFirstName = ref("");
const showWelcomeModal = ref(false);
const showLongTermUnlockModal = ref(false);

let recognition = null;
let timerIntervalId = null;
let activeSessionStartedAt = null;
let lastFinalSegmentAt = null;
let pausePunctuationTimerId = null;

// --- Computed Properties ---
const totalSpokenSeconds = computed(
    () => accumulatedSpokenSeconds.value + activeSessionSeconds.value
);

const recognitionLanguageLabel = computed(() => {
    if (recognitionLanguage.value === "en-US") return "English (US)";
    if (recognitionLanguage.value === "en-GB") return "English (UK)";
    if (recognitionLanguage.value === "es-ES") return "Spanish";
    if (recognitionLanguage.value === "fr-FR") return "French";
    return recognitionLanguage.value;
});

const liveTranscript = computed(() => {
    const merged = `${finalTranscript.value} ${interimTranscript.value}`.trim();
    return merged.replace(/\s+/g, " ");
});

function formatForLlmInput(text) {
    if (!text) return "";
    const noNewlineNoise = text.replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
    const punctuated = noNewlineNoise.replace(/\s+([,.!?;:])/g, "$1");
    if (!punctuated) return "";
    const first = punctuated.charAt(0).toUpperCase();
    const rest = punctuated.slice(1);
    const withCasing = `${first}${rest}`;
    return /[.!?]$/.test(withCasing) ? withCasing : `${withCasing}.`;
}

const formattedTranscript = computed(() => formatForLlmInput(liveTranscript.value));

const combinedInput = computed(() => {
    const speechText = formattedTranscript.value.trim();
    const typedText = typedInput.value.trim();
    if (typedText && speechText) {
        return [
            "User reflection (typed):",
            typedText,
            "",
            "User reflection (speech transcript, cleaned for LLM):",
            speechText,
        ].join("\n");
    }
    if (speechText) {
        return ["User reflection (speech transcript, cleaned for LLM):", speechText].join("\n");
    }
    if (typedText) {
        return ["User reflection (typed):", typedText].join("\n");
    }
    return "";
});

const exportPayload = computed(() => ({
    id: Date.now().toString(),
    createdAt: new Date().toISOString(),
    source: {
        speechSupported: isSpeechSupported.value,
        language: recognitionLanguage.value,
    },
    timing: {
        spokenSeconds: totalSpokenSeconds.value,
        finalSegmentCount: finalSegmentCount.value,
    },
    transcript: {
        final: finalTranscript.value.trim(),
        interim: interimTranscript.value.trim(),
        combined: liveTranscript.value,
        formattedForLlm: formattedTranscript.value,
    },
    typedInput: typedInput.value,
    llmInput: combinedInput.value,
    emotionalFocus: currentEmotionalFocus.value,
    quality: {
        wordCount: transcriptWordCount.value,
        averageConfidencePercent: averageConfidence.value,
    },
}));

const viewedSession = computed(() => {
    return savedSessions.value.find((s) => s.id === selectedSessionId.value);
});

function normalizeLabel(value = "") {
    return String(value || "")
        .toLowerCase()
        .replace(/[^a-z\s-]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
}

function toTitle(value = "") {
    return String(value || "")
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
        .join(" ");
}

const longTermInsights = computed(() => {
    const sessions = [...savedSessions.value]
        .filter((session) => session?.analysis?.kind === "single")
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    const totalReflections = sessions.length;
    const unlocked = totalReflections >= 3;
    const emotionCounts = new Map();
    const patternCounts = new Map();
    const modeCounts = new Map();
    const timeline = [];
    const reflectionNotes = [];

    for (const session of sessions) {
        const mode = normalizeLabel(session?.emotionalFocus || session?.analysis?.meta?.mode || "reflect");
        modeCounts.set(mode, (modeCounts.get(mode) || 0) + 1);

        const structured = session?.analysis?.structured || {};
        const emotions = Array.isArray(structured.emotions) ? structured.emotions : [];
        const patterns = Array.isArray(structured.patterns) ? structured.patterns : [];

        let dominantEmotion = "reflective";
        if (emotions.length) {
            const firstEmotion = emotions[0];
            dominantEmotion = normalizeLabel(typeof firstEmotion === "string" ? firstEmotion : firstEmotion?.name || "reflective") || "reflective";
        }

        timeline.push({
            id: session.id,
            date: session.createdAt,
            mode,
            dominantEmotion,
            summary: structured.summary || "No summary available.",
            sourceText: String(session.llmInput || ""),
        });

        const note = String(session?.reflectionNote || "").trim();
        if (note) {
            reflectionNotes.push({
                id: session.id,
                label: `Reflection ${timeline.length}`,
                date: session.createdAt,
                mode: toTitle(mode),
                updatedAt: session.reflectionNoteUpdatedAt || session.createdAt,
                note,
            });
        }

        for (const emotion of emotions) {
            const emotionName = normalizeLabel(typeof emotion === "string" ? emotion : emotion?.name || "");
            if (!emotionName) continue;
            emotionCounts.set(emotionName, (emotionCounts.get(emotionName) || 0) + 1);
        }

        for (const pattern of patterns) {
            const patternName = normalizeLabel(pattern?.name || pattern?.description || "");
            if (!patternName) continue;
            patternCounts.set(patternName, (patternCounts.get(patternName) || 0) + 1);
        }
    }

    const sortedEmotionCounts = [...emotionCounts.entries()].sort((a, b) => b[1] - a[1]);
    const sortedPatternCounts = [...patternCounts.entries()].sort((a, b) => b[1] - a[1]);
    const sortedModeCounts = [...modeCounts.entries()].sort((a, b) => b[1] - a[1]);
    const topEmotions = sortedEmotionCounts.slice(0, 5).map(([name, count]) => ({
        name: toTitle(name),
        count,
        percentage: totalReflections ? Math.round((count / totalReflections) * 100) : 0,
    }));
    const topPatterns = sortedPatternCounts.slice(0, 5).map(([name, count]) => ({
        name: toTitle(name),
        count,
    }));

    const mostRecent = timeline[timeline.length - 1] || null;
    const earliest = timeline[0] || null;
    const trendSummary = totalReflections < 2
        ? "Add more reflections to identify trend shifts over time."
        : `From ${toTitle(earliest?.dominantEmotion || "reflective")} toward ${toTitle(mostRecent?.dominantEmotion || "reflective")}.`;

    const methods = [
        topEmotions[0]?.name ? `When ${topEmotions[0].name.toLowerCase()} appears, use a 2-minute grounding reset before reframing.` : "Use a 2-minute grounding reset before reframing.",
        topPatterns[0]?.name ? `Challenge the recurring pattern "${topPatterns[0].name}" with one factual counter-statement.` : "Challenge recurring thinking loops with one factual counter-statement.",
        sortedModeCounts[0]?.[0] ? `In ${toTitle(sortedModeCounts[0][0])} mode, commit to one actionable next step per reflection.` : "Commit to one actionable next step per reflection.",
    ];

    const base = {
        unlocked,
        totalReflections,
        reflectionsNeeded: Math.max(0, 3 - totalReflections),
        topEmotions,
        topPatterns,
        timeline,
        reflectionNotes,
        dominantModes: sortedModeCounts.map(([name, count]) => ({ name: toTitle(name), count })),
        trendSummary,
        methods,
    };

    const modelStructured = longTermInsightsModel.value?.structured;
    if (!modelStructured || typeof modelStructured !== "object") {
        return base;
    }

    return {
        ...base,
        overallNarrative: modelStructured.overallNarrative || base.trendSummary,
        trendSummary: modelStructured.trendSummary || base.trendSummary,
        topEmotions: Array.isArray(modelStructured.topEmotions) && modelStructured.topEmotions.length
            ? modelStructured.topEmotions
            : base.topEmotions,
        recurringPhrases: Array.isArray(modelStructured.recurringPhrases)
            ? modelStructured.recurringPhrases
            : [],
        firstVsLatest: modelStructured.firstVsLatest || null,
        consistentSignals: Array.isArray(modelStructured.consistentSignals)
            ? modelStructured.consistentSignals
            : [],
        methods: Array.isArray(modelStructured.nextSteps) && modelStructured.nextSteps.length
            ? modelStructured.nextSteps
            : base.methods,
        llmMeta: longTermInsightsModel.value?.meta || null,
        lastUpdatedAt: longTermInsightsModel.value?.updatedAt || null,
    };
});

function loadLongTermInsightsModel() {
    const raw = localStorage.getItem(LONG_TERM_INSIGHTS_STORAGE_KEY);
    if (!raw) return;
    try {
        const parsed = JSON.parse(raw);
        longTermInsightsModel.value = parsed && typeof parsed === "object" ? parsed : null;
    } catch {
        longTermInsightsModel.value = null;
    }
}

function normalizeFirstName(name = "") {
    const compact = String(name || "").replace(/\s+/g, " ").trim();
    if (!compact) return "";
    const firstToken = compact.split(" ")[0] || "";
    return firstToken.slice(0, 32);
}

function loadUserFirstName() {
    const raw = localStorage.getItem(USER_FIRST_NAME_STORAGE_KEY);
    userFirstName.value = normalizeFirstName(raw || "");
}

function persistUserFirstName() {
    const normalized = normalizeFirstName(userFirstName.value);
    userFirstName.value = normalized;
    if (!normalized) {
        localStorage.removeItem(USER_FIRST_NAME_STORAGE_KEY);
        return;
    }
    localStorage.setItem(USER_FIRST_NAME_STORAGE_KEY, normalized);
}

function initializeWelcomeModalFlow() {
    if (typeof window === "undefined") return;
    const hasSeenInSession = window.sessionStorage.getItem(WELCOME_MODAL_SEEN_SESSION_KEY) === "1";
    showWelcomeModal.value = !hasSeenInSession;
}

function completeWelcomeModal(firstName = "") {
    userFirstName.value = normalizeFirstName(firstName);
    persistUserFirstName();
    showWelcomeModal.value = false;
    if (typeof window !== "undefined") {
        window.sessionStorage.setItem(WELCOME_MODAL_SEEN_SESSION_KEY, "1");
    }
}

function persistLongTermInsightsModel() {
    if (!longTermInsightsModel.value) {
        localStorage.removeItem(LONG_TERM_INSIGHTS_STORAGE_KEY);
        return;
    }
    localStorage.setItem(LONG_TERM_INSIGHTS_STORAGE_KEY, JSON.stringify(longTermInsightsModel.value));
}

function resetLongTermInsightsModel() {
    longTermInsightsModel.value = null;
    localStorage.removeItem(LONG_TERM_INSIGHTS_STORAGE_KEY);
}

function loadLongTermInsightsNote() {
    const raw = localStorage.getItem(LONG_TERM_INSIGHTS_NOTES_KEY);
    if (!raw) return;
    try {
        const parsed = JSON.parse(raw);
        longTermInsightsNote.value = String(parsed?.note || "");
        longTermInsightsNoteUpdatedAt.value = String(parsed?.updatedAt || "");
    } catch {
        longTermInsightsNote.value = "";
        longTermInsightsNoteUpdatedAt.value = "";
    }
}

function persistLongTermInsightsNote() {
    const note = String(longTermInsightsNote.value || "");
    if (!note.trim()) {
        localStorage.removeItem(LONG_TERM_INSIGHTS_NOTES_KEY);
        return;
    }
    localStorage.setItem(LONG_TERM_INSIGHTS_NOTES_KEY, JSON.stringify({
        note,
        updatedAt: longTermInsightsNoteUpdatedAt.value || new Date().toISOString(),
    }));
}

async function refreshLongTermInsights() {
    if (!llmEngineRef.value?.analyzeLongTermInsights || isRefreshingLongTermInsights.value) return;

    const ordered = [...savedSessions.value]
        .filter((session) => session?.analysis?.kind === "single")
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

    if (!ordered.length) {
        resetLongTermInsightsModel();
        return;
    }

    const reflectionData = ordered.map((session) => {
        const structured = session?.analysis?.structured || {};
        const emotions = Array.isArray(structured.emotions) ? structured.emotions : [];
        const patterns = Array.isArray(structured.patterns) ? structured.patterns : [];
        const keyQuotes = [];

        for (const pattern of patterns) {
            const evidence = String(pattern?.evidence || "").trim();
            if (evidence && !keyQuotes.includes(evidence)) keyQuotes.push(evidence);
            if (keyQuotes.length >= 5) break;
        }

        return {
            id: session.id,
            date: session.createdAt,
            mode: session.emotionalFocus,
            text: String(session.llmInput || "").slice(0, 700),
            note: String(session.reflectionNote || "").slice(0, 400),
            summary: String(structured.summary || "").slice(0, 260),
            emotions: emotions
                .map((entry) => typeof entry === "string" ? entry : entry?.name)
                .filter(Boolean)
                .slice(0, 6),
            keyQuotes,
            patternEvidence: patterns.map((entry) => String(entry?.evidence || "").trim()).filter(Boolean).slice(0, 6),
        };
    });

    isRefreshingLongTermInsights.value = true;
    try {
        const result = await llmEngineRef.value.analyzeLongTermInsights(reflectionData);
        if (result?.structured) {
            longTermInsightsModel.value = {
                ...result,
                updatedAt: new Date().toISOString(),
            };
            persistLongTermInsightsModel();
        }
    } catch {
        // Keep previous model insights if refresh fails.
    } finally {
        isRefreshingLongTermInsights.value = false;
    }
}

const llmEngineReady = computed(() => Boolean(llmEngineRef.value?.isEngineReady?.value));
const llmEngineProgress = computed(() => String(llmEngineRef.value?.progressText?.value || ""));

const transcriptWordCount = computed(() => {
    const text = liveTranscript.value.trim();
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
});

const averageConfidence = computed(() => {
    if (!finalSegmentCount.value) return null;
    return Math.round((cumulativeConfidence.value / finalSegmentCount.value) * 100);
});

const permissionChipText = computed(() => {
    if (micPermissionState.value === "granted") return "Mic permission granted";
    if (micPermissionState.value === "denied") return "Mic permission denied";
    if (micPermissionState.value === "prompt") return "Mic permission required";
    return "Mic permission status unknown";
});

function formatClock(totalSeconds) {
    const minutes = Math.floor(totalSeconds / 60).toString().padStart(2, "0");
    const seconds = Math.floor(totalSeconds % 60).toString().padStart(2, "0");
    return `${minutes}:${seconds}`;
}

function normalizeSpeechChunk(text = "") {
    return String(text || "").replace(/\s+/g, " ").trim();
}

function endsWithSentencePunctuation(text = "") {
    return /[.!?]["')\]]?$/.test(String(text || "").trim());
}

function capitalizeSentenceStart(text = "") {
    const value = String(text || "");
    const index = value.search(/[A-Za-z]/);
    if (index === -1) return value;
    return `${value.slice(0, index)}${value.charAt(index).toUpperCase()}${value.slice(index + 1)}`;
}

function ensureSentencePunctuation(text = "") {
    const normalized = normalizeSpeechChunk(text);
    if (!normalized) return "";
    if (endsWithSentencePunctuation(normalized)) return normalized;
    return `${normalized}.`;
}

function appendFinalSpeechSegment(rawText = "") {
    const chunk = normalizeSpeechChunk(rawText);
    if (!chunk) return;

    const now = Date.now();
    const current = normalizeSpeechChunk(finalTranscript.value);
    const hasExisting = current.length > 0;
    const priorEndsSentence = endsWithSentencePunctuation(current);
    const shouldStartNewSentence = hasExisting && !priorEndsSentence;
    const separator = hasExisting ? (shouldStartNewSentence ? ". " : " ") : "";
    const nextChunk = ensureSentencePunctuation(shouldStartNewSentence ? capitalizeSentenceStart(chunk) : chunk);

    finalTranscript.value = `${current}${separator}${nextChunk}`.trim();
    lastFinalSegmentAt = now;
}

function clearPausePunctuationTimer() {
    if (pausePunctuationTimerId) {
        window.clearTimeout(pausePunctuationTimerId);
        pausePunctuationTimerId = null;
    }
}

function schedulePausePunctuation() {
    clearPausePunctuationTimer();

    pausePunctuationTimerId = window.setTimeout(() => {
        pausePunctuationTimerId = null;
        if (!isListening.value) return;

        const finalText = normalizeSpeechChunk(finalTranscript.value);
        if (!finalText) return;
        if (endsWithSentencePunctuation(finalText)) return;

        // When brief silence follows speech, close the sentence to avoid run-on transcript blocks.
        finalTranscript.value = `${finalText}.`;
    }, AUTO_PAUSE_PERIOD_MS);
}

const spokenClock = computed(() => formatClock(totalSpokenSeconds.value));

// --- History & Sidebar Functions ---
function loadSessions() {
    const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
    if (raw) {
        try {
            savedSessions.value = JSON.parse(raw);
        } catch {
            savedSessions.value = [];
        }
    }
}

function clearHistory() {
    if (window.confirm("Are you sure you want to delete all past reflections?")) {
        savedSessions.value = [];
        localStorage.removeItem(SESSIONS_STORAGE_KEY);
        resetLongTermInsightsModel();
        if (selectedSessionId.value) {
            selectedSessionId.value = null;
        }
    }
}

function deleteSession(id) {
    if (window.confirm("Delete this reflection?")) {
        savedSessions.value = savedSessions.value.filter(session => session.id !== id);
        localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(savedSessions.value));
        void refreshLongTermInsights();
        if (selectedSessionId.value === id) {
            selectedSessionId.value = null;
        }
    }
}

function saveReflectionSession(eventData = null) {
    if (!liveTranscript.value && !typedInput.value) {
        errorMessage.value = "Cannot save an empty reflection.";
        return;
    }

    const singleReflectionCountBeforeSave = savedSessions.value.filter((session) => session?.analysis?.kind === "single").length;

    // Handle both old format (just llmData) and new format (object with analysis and emotionalFocus)
    let llmData, emotionalFocus;
    if (eventData && typeof eventData === 'object' && 'analysis' in eventData) {
        llmData = eventData.analysis;
        emotionalFocus = eventData.emotionalFocus;
    } else {
        llmData = eventData;
        emotionalFocus = 'stress';
    }

    // Update the current emotional focus before saving
    currentEmotionalFocus.value = emotionalFocus;

    const sessionToSave = {
        ...exportPayload.value,
        reflectionNote: String(draftReflectionNote.value || "").trim(),
        reflectionNoteUpdatedAt: draftReflectionNote.value.trim() ? (draftReflectionNoteUpdatedAt.value || new Date().toISOString()) : "",
        analysis: llmData
    };
    savedSessions.value.unshift(sessionToSave);
    localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(savedSessions.value));
    void refreshLongTermInsights();

    const singleReflectionCountAfterSave = singleReflectionCountBeforeSave + 1;
    if (singleReflectionCountBeforeSave < 3 && singleReflectionCountAfterSave >= 3) {
        showLongTermUnlockModal.value = true;
    }

    const newId = sessionToSave.id;
    clearAll();
    selectedSessionId.value = newId;
}

function selectSession(id) {
    if (isListening.value) stopListening();
    activeViewMode.value = "reflect";
    selectedSessionId.value = id;
}

function startNewSession() {
    activeViewMode.value = "reflect";
    selectedSessionId.value = null;
    draftReflectionNote.value = "";
    draftReflectionNoteUpdatedAt.value = "";
}

function switchViewMode(mode = "reflect") {
    activeViewMode.value = mode === "insights" ? "insights" : "reflect";
    if (activeViewMode.value === "insights") {
        selectedSessionId.value = null;
    }
}

function closeLongTermUnlockModal() {
    showLongTermUnlockModal.value = false;
}

function openLongTermInsightsFromModal() {
    showLongTermUnlockModal.value = false;
    switchViewMode("insights");
}

function formatDate(isoString) {
    const date = new Date(isoString);
    return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()}`;
}

async function analyzeSingleReflection(input, emotionalFocus) {
    return llmEngineRef.value?.analyzeSingleReflection?.(input, emotionalFocus, userFirstName.value);
}

function handleAssistantResponse(value) {
    llmResponse.value = value;
}

// --- Speech & Recording Functions ---
function startTimer() {
    if (timerIntervalId) return;
    activeSessionStartedAt = Date.now();
    activeSessionSeconds.value = 0;
    timerIntervalId = window.setInterval(() => {
        if (!activeSessionStartedAt) return;
        activeSessionSeconds.value = Math.floor((Date.now() - activeSessionStartedAt) / 1000);
    }, 200);
}

function stopTimer() {
    if (timerIntervalId) {
        window.clearInterval(timerIntervalId);
        timerIntervalId = null;
    }
    if (activeSessionStartedAt) {
        accumulatedSpokenSeconds.value += activeSessionSeconds.value;
    }
    activeSessionStartedAt = null;
    activeSessionSeconds.value = 0;
}

function setupRecognition() {
    if (!SpeechRecognitionCtor || recognition) return;
    recognition = new SpeechRecognitionCtor();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    recognition.lang = recognitionLanguage.value;

    recognition.onstart = () => {
        errorMessage.value = "";
        isListening.value = true;
        isBusy.value = false;
        clearPausePunctuationTimer();
        if (!normalizeSpeechChunk(finalTranscript.value)) {
            lastFinalSegmentAt = null;
        }
        startTimer();
    };

    recognition.onresult = (event) => {
        let nextInterim = "";
        for (let i = event.resultIndex; i < event.results.length; i += 1) {
            const result = event.results[i];
            const text = result[0]?.transcript ?? "";
            if (result.isFinal) {
                appendFinalSpeechSegment(text);
                if (typeof result[0]?.confidence === "number") {
                    cumulativeConfidence.value += result[0].confidence;
                    finalSegmentCount.value += 1;
                }
            } else {
                nextInterim += `${text} `;
            }
        }
        interimTranscript.value = nextInterim.trim();
        schedulePausePunctuation();
    };

    recognition.onerror = (event) => {
        isBusy.value = false;
        if (event.error === "not-allowed" || event.error === "service-not-allowed") {
            micPermissionState.value = "denied";
            errorMessage.value = "Microphone access was blocked by your browser settings.";
            return;
        }
        if (event.error === "no-speech") {
            return;
        }
        errorMessage.value = `Speech recognition error: ${event.error}`;
    };

    recognition.onend = () => {
        clearPausePunctuationTimer();
        if (normalizeSpeechChunk(finalTranscript.value) && !endsWithSentencePunctuation(finalTranscript.value)) {
            finalTranscript.value = `${normalizeSpeechChunk(finalTranscript.value)}.`;
        }
        isListening.value = false;
        isBusy.value = false;
        stopTimer();
    };
}

async function syncMicrophonePermissionState() {
    if (typeof navigator === "undefined") return;
    if (!navigator.permissions?.query) return;
    try {
        const status = await navigator.permissions.query({ name: "microphone" });
        micPermissionState.value = status.state;
        status.onchange = () => {
            micPermissionState.value = status.state;
        };
    } catch { }
}

function startListening() {
    if (!isSpeechSupported.value) return;
    if (isListening.value || isBusy.value) return;

    isBusy.value = true;

    setupRecognition();
    if (!recognition) {
        isBusy.value = false;
        return;
    }

    errorMessage.value = "";
    recognition.lang = recognitionLanguage.value;

    try {
        recognition.start();
    } catch (err) {
        isBusy.value = false;
        errorMessage.value = "Failed to start microphone. Refresh the page and try again.";
    }
}

function stopListening() {
    if (!recognition) return;
    recognition.stop();
}

function clearAll() {
    stopListening();
    clearPausePunctuationTimer();
    finalTranscript.value = "";
    interimTranscript.value = "";
    typedInput.value = "";
    accumulatedSpokenSeconds.value = 0;
    activeSessionSeconds.value = 0;
    finalSegmentCount.value = 0;
    cumulativeConfidence.value = 0;
    draftReflectionNote.value = "";
    draftReflectionNoteUpdatedAt.value = "";
    lastFinalSegmentAt = null;
    errorMessage.value = "";
}

function updateReflectionNote(payload = {}) {
    const note = String(payload?.note || "");
    const sessionId = payload?.sessionId;
    const updatedAt = note.trim() ? new Date().toISOString() : "";

    if (sessionId !== null && sessionId !== undefined) {
        const index = savedSessions.value.findIndex((session) => session.id === sessionId);
        if (index === -1) return;

        const current = savedSessions.value[index] || {};
        const nextSession = {
            ...current,
            reflectionNote: note,
            reflectionNoteUpdatedAt: updatedAt,
        };

        savedSessions.value = [
            ...savedSessions.value.slice(0, index),
            nextSession,
            ...savedSessions.value.slice(index + 1),
        ];
        localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(savedSessions.value));
        return;
    }

    draftReflectionNote.value = note;
    draftReflectionNoteUpdatedAt.value = updatedAt;
}

function updateLongTermInsightsNote(note = "") {
    const normalized = String(note || "");
    longTermInsightsNote.value = normalized;
    longTermInsightsNoteUpdatedAt.value = normalized.trim() ? new Date().toISOString() : "";
    persistLongTermInsightsNote();
}

function triggerDownload(filename, content, contentType) {
    const blob = new Blob([content], { type: contentType });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
}

function buildTimestamp() { return new Date().toISOString().replace(/[:.]/g, "-"); }

function downloadJson() {
    const payload = JSON.stringify(viewedSession.value || exportPayload.value, null, 2);
    triggerDownload(`transcript-${buildTimestamp()}.json`, payload, "application/json");
}

function downloadMarkdown() {
    const payload = viewedSession.value || exportPayload.value;
    const md = [
        "# Speech Capture", "",
        `- Created: ${payload.createdAt}`,
        `- Spoken seconds: ${payload.timing.spokenSeconds}`,
        `- Language: ${payload.source.language}`, "",
        "## Typed Input", "", payload.typedInput || "(none)", "",
        "## Speech Transcript", "", payload.transcript.formattedForLlm || "(none)", "",
        "## LLM Input", "", payload.llmInput || "(none)", "",
    ].join("\n");
    triggerDownload(`transcript-${buildTimestamp()}.md`, md, "text/markdown");
}

function restoreDraft() {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return;
    try {
        const draft = JSON.parse(raw);
        finalTranscript.value = draft.finalTranscript || "";
        interimTranscript.value = "";
        typedInput.value = draft.typedInput || "";
        draftReflectionNote.value = draft.reflectionNote || "";
        draftReflectionNoteUpdatedAt.value = draft.reflectionNoteUpdatedAt || "";
        accumulatedSpokenSeconds.value = Number(draft.accumulatedSpokenSeconds || 0);
        finalSegmentCount.value = Number(draft.finalSegmentCount || 0);
        cumulativeConfidence.value = Number(draft.cumulativeConfidence || 0);
    } catch {
        localStorage.removeItem(DRAFT_STORAGE_KEY);
    }
}

function persistDraft() {
    if (selectedSessionId.value !== null) return;
    const draft = {
        finalTranscript: finalTranscript.value,
        typedInput: typedInput.value,
        reflectionNote: draftReflectionNote.value,
        reflectionNoteUpdatedAt: draftReflectionNoteUpdatedAt.value,
        accumulatedSpokenSeconds: accumulatedSpokenSeconds.value,
        finalSegmentCount: finalSegmentCount.value,
        cumulativeConfidence: cumulativeConfidence.value,
    };
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
}

watch(
    [finalTranscript, typedInput, draftReflectionNote, draftReflectionNoteUpdatedAt, accumulatedSpokenSeconds, finalSegmentCount, cumulativeConfidence, selectedSessionId],
    () => { persistDraft(); },
    { deep: false }
);

watch(
    () => llmEngineRef.value,
    () => {
        void refreshLongTermInsights();
    }
);

onMounted(() => {
    console.log("StorageComponent mounted - loading sessions and draft");
    try {
        loadSessions();
        loadLongTermInsightsModel();
        loadLongTermInsightsNote();
        loadUserFirstName();
        initializeWelcomeModalFlow();
        restoreDraft();
        syncMicrophonePermissionState();
        void refreshLongTermInsights();
        console.log("StorageComponent initialization complete");
    } catch (err) {
        console.error("Error in StorageComponent mount:", err);
    }
});

onBeforeUnmount(() => {
    stopListening();
    stopTimer();
    clearPausePunctuationTimer();
    if (recognition) {
        recognition.onstart = null;
        recognition.onresult = null;
        recognition.onerror = null;
        recognition.onend = null;
        recognition = null;
    }
});
</script>

<template>
    <div class="app-layout">
        <div class="llm-preloader" aria-hidden="true">
            <ExampleLlmChatEngine ref="llmEngineRef" @assistant-response="handleAssistantResponse" />
        </div>
        <SidebarComponent :savedSessions="savedSessions" :selectedSessionId="selectedSessionId" :activeViewMode="activeViewMode" :formatDate="formatDate" @start-new-session="startNewSession" @switch-view-mode="switchViewMode" @select-session="selectSession" @clear-history="clearHistory" @delete-session="deleteSession" />
        <ViewReflectionPage :activeViewMode="activeViewMode" :longTermInsights="longTermInsights" :selectedSessionId="selectedSessionId" :viewedSession="viewedSession" :savedSessions="savedSessions" :isSpeechSupported="isSpeechSupported" :isListening="isListening" :isBusy="isBusy" :micPermissionState="micPermissionState" :recognitionLanguage="recognitionLanguage" :recognitionLanguageLabel="recognitionLanguageLabel" :finalTranscript="finalTranscript" :interimTranscript="interimTranscript" :typedInput="typedInput" :draftReflectionNote="draftReflectionNote" :draftReflectionNoteUpdatedAt="draftReflectionNoteUpdatedAt" :longTermInsightsNote="longTermInsightsNote" :longTermInsightsNoteUpdatedAt="longTermInsightsNoteUpdatedAt" :errorMessage="errorMessage" :transcriptWordCount="transcriptWordCount" :spokenClock="spokenClock" :permissionChipText="permissionChipText" :formattedTranscript="formattedTranscript" :combinedInput="combinedInput" :analysisResponse="llmResponse" :isEngineReady="llmEngineReady" :progressText="llmEngineProgress" :analyzeSingleReflection="analyzeSingleReflection" :averageConfidence="averageConfidence" :formatClock="formatClock" :userFirstName="userFirstName" :showWelcomeModal="showWelcomeModal" :showLongTermUnlockModal="showLongTermUnlockModal" @update:recognitionLanguage="(value) => recognitionLanguage = value" @update:typedInput="(value) => typedInput = value" @start-listening="startListening" @stop-listening="stopListening" @clear-all="clearAll" @save-reflection-session="saveReflectionSession" @update-reflection-note="updateReflectionNote" @update-long-term-insights-note="updateLongTermInsightsNote" @download-json="downloadJson" @download-markdown="downloadMarkdown" @start-new-session="startNewSession" @switch-view-mode="switchViewMode" @complete-welcome-modal="completeWelcomeModal" @open-reflection="selectSession" @close-long-term-unlock-modal="closeLongTermUnlockModal" @open-long-term-insights="openLongTermInsightsFromModal" />
    </div>
</template>

<style>
/* Global Fonts */
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Lora:ital,wght@0,400;0,500;0,600;1,400&display=swap');

:root {
    --bg-color: #FAFAFA;
    --sidebar-bg: #FFFFFF;
    --primary-green: #688071;
    --primary-green-hover: #556b5d;
    --text-main: #1C2621;
    --text-muted: #8C9BA5;
    --border-color: #E2E8E5;

    --font-sans: 'Inter', sans-serif;
    --font-serif: 'Lora', serif;
}

body {
    background-color: var(--bg-color);
    margin: 0;
    font-family: var(--font-sans);
    color: var(--text-main);
}

.app-layout {
    display: flex;
    height: 100vh;
    width: 100vw;
    margin: 0;
    padding: 0;
    align-items: stretch;
}

.llm-preloader {
    position: fixed;
    inset: 0;
    width: 1px;
    height: 1px;
    overflow: hidden;
    opacity: 0;
    pointer-events: none;
    z-index: -1;
}
</style>
