<script setup>
import { defineProps, defineEmits, computed, ref, nextTick } from "vue";
import ReflectionInputMode from "./view-reflection/ReflectionInputMode.vue";
import SessionAnalysisMode from "./view-reflection/SessionAnalysisMode.vue";
import InsightsMode from "./view-reflection/InsightsMode.vue";
import ReflectionStickyNote from "./view-reflection/ReflectionStickyNote.vue";
import ShortInputModal from "./view-reflection/ShortInputModal.vue";
import WelcomeModal from "./view-reflection/WelcomeModal.vue";
import LongTermUnlockModal from "./view-reflection/LongTermUnlockModal.vue";
import { useInsightsHelpers } from "./view-reflection/useInsightsHelpers";
import { useReflectionInput } from "./view-reflection/useReflectionInput";
import { useSessionAnalysisHelpers } from "./view-reflection/useSessionAnalysisHelpers";

const MIN_ANALYSIS_MODAL_MS = 5000;
const MIN_REFLECTION_SENTENCES = 3;


const props = defineProps({
    activeViewMode: { type: String, default: "reflect" },
    longTermInsights: { type: Object, default: () => ({}) },
    selectedSessionId: { type: [String, Number, null], default: null },
    viewedSession: { type: Object, default: null },
    savedSessions: { type: Array, default: () => [] },
    isSpeechSupported: { type: Boolean, required: true },
    isListening: { type: Boolean, required: true },
    isBusy: { type: Boolean, required: true },
    micPermissionState: { type: String, required: true },
    recognitionLanguage: { type: String, required: true },
    recognitionLanguageLabel: { type: String, required: true },
    finalTranscript: { type: String, required: true },
    interimTranscript: { type: String, required: true },
    typedInput: { type: String, required: true },
    draftReflectionNote: { type: String, default: "" },
    draftReflectionNoteUpdatedAt: { type: String, default: "" },
    longTermInsightsNote: { type: String, default: "" },
    longTermInsightsNoteUpdatedAt: { type: String, default: "" },
    errorMessage: { type: String, required: true },
    transcriptWordCount: { type: Number, required: true },
    spokenClock: { type: String, required: true },
    permissionChipText: { type: String, required: true },
    formattedTranscript: { type: String, required: true },
    combinedInput: { type: String, required: true },
    isEngineReady: { type: Boolean, default: false },
    progressText: { type: String, default: "" },
    analyzeSingleReflection: { type: Function, default: null },
    formatClock: { type: Function, required: true },
    averageConfidence: { type: [Number, null], default: null },
    analysisResponse: { type: [Object, String], default: null },
    userFirstName: { type: String, default: "" },
    showWelcomeModal: { type: Boolean, default: false },
    showLongTermUnlockModal: { type: Boolean, default: false },
});

const emit = defineEmits([
    "update:recognitionLanguage",
    "update:typedInput",
    "start-listening",
    "stop-listening",
    "clear-all",
    "save-reflection-session",
    "download-json",
    "download-markdown",
    "start-new-session",
    "switch-view-mode",
    "complete-welcome-modal",
    "open-reflection",
    "close-long-term-unlock-modal",
    "open-long-term-insights",
    "update-reflection-note",
    "update-long-term-insights-note",
]);

const showInputMode = computed(() => props.activeViewMode === "reflect" && !props.selectedSessionId);
const showSessionAnalysisMode = computed(() => props.activeViewMode === "reflect" && Boolean(props.selectedSessionId && props.viewedSession));
const showInsightsMode = computed(() => props.activeViewMode === "insights");
const showStickyNote = computed(() => showSessionAnalysisMode.value);

const stickyNoteText = computed(() => {
    if (props.selectedSessionId && props.viewedSession) {
        return String(props.viewedSession.reflectionNote || "");
    }
    return String(props.draftReflectionNote || "");
});

const stickyNoteUpdatedAt = computed(() => {
    if (props.selectedSessionId && props.viewedSession) {
        return String(props.viewedSession.reflectionNoteUpdatedAt || "");
    }
    return String(props.draftReflectionNoteUpdatedAt || "");
});

const stickyNoteUpdatedLabel = computed(() => {
    if (!stickyNoteUpdatedAt.value) return "Not saved yet";
    return `Last updated ${formatDateTime(stickyNoteUpdatedAt.value)}`;
});

const stickyNoteHeading = computed(() => {
    if (props.selectedSessionId && props.viewedSession?.createdAt) {
        return `Notes for ${formatShortDate(props.viewedSession.createdAt)}`;
    }
    return "Notes for current reflection";
});

const stickyNoteContextKey = computed(() => {
    return props.selectedSessionId ? String(props.selectedSessionId) : "draft";
});

function openLongTermInsightsView() {
    emit("switch-view-mode", "insights");
}

function closeLongTermUnlockModal() {
    emit("close-long-term-unlock-modal");
}

function openLongTermInsightsFromModal() {
    emit("open-long-term-insights");
}

function updateStickyNote(value = "") {
    emit("update-reflection-note", {
        sessionId: props.selectedSessionId,
        note: value,
    });
}

function updateLongTermInsightsNote(value = "") {
    emit("update-long-term-insights-note", value);
}

function scrollToInsightsSection(sectionId = "") {
    if (typeof document === "undefined") return;
    const target = document.getElementById(String(sectionId || ""));
    if (!target) return;
    target.scrollIntoView({ behavior: "smooth", block: "start" });
}

function formatDateTime(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()} · ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
}

function formatShortDate(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()} · ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

const {
    activeInputTab,
    emotionalFocus,
    isRunningAnalysis,
    showKeepGoingHintText,
    showKeepGoingHintVoice,
    hasCurrentReflectionInput,
    activeAnalysisMessage,
    showShortInputModal,
    shortInputWarningMessage,
    sendCombinedInputToLlm,
    closeShortInputModal,
} = useReflectionInput({
    props,
    emit,
    minReflectionSentences: MIN_REFLECTION_SENTENCES,
    minAnalysisModalMs: MIN_ANALYSIS_MODAL_MS,
});

const {
    displayAnalysis,
    getReflectionHeader,
    getRenderablePatterns,
    getRenderableReframes,
    getPrimaryNextStep,
    getRenderableNextSteps,
} = useSessionAnalysisHelpers({ props });

const {
    insightsData,
    sessionInsightsCtaLabel,
    insightRecurringPhrases,
    selectedRecurringPhrase,
    selectedRecurringPhraseEntry,
    filteredTimelineEntries,
    recurringPhraseHitCount,
    insightFirstVsLatest,
    personalizedInsightsSubtitle,
    showInsightsGettingStartedTip,
    insightSnapshotChips,
    aggregatedReflectionNotes,
    longTermInsightsNoteText,
    longTermInsightsNoteCharacterCount,
    longTermInsightsNoteUpdatedLabel,
    growthSummary,
    growthHighlights,
    activeGrowthSteps,
    completedGrowthSteps,
    completedPhraseAdviceItems,
    languageShiftDetails,
    showGrowthToast,
    growthToastMessage,
    dismissInsightsGettingStartedTip,
    toggleRecurringPhrase,
    isPhraseAdviceCompleted,
    isGrowthStepCompleted,
    toggleGrowthStepCompletion,
    togglePhraseAdviceCompletion,
    getPhraseAdvice,
    timelineMatchesSelectedPhrase,
    formatEssenceWithHighlights,
    formatLongTermTextWithHighlights,
    summarizeRecurringPhrase,
    getToneClass,
} = useInsightsHelpers({
    longTermInsights: computed(() => props.longTermInsights),
    userFirstName: computed(() => props.userFirstName),
    longTermInsightsNote: computed(() => props.longTermInsightsNote),
    longTermInsightsNoteUpdatedAt: computed(() => props.longTermInsightsNoteUpdatedAt),
    showInsightsMode,
    formatDateTime,
});

function openReflectionFromTimeline(entryId) {
    if (!entryId) return;
    emit("open-reflection", entryId);
    nextTick(() => {
        const container = mainContentRef.value;
        if (!container) return;
        container.scrollTo({ top: 0, behavior: "smooth" });
    });
}

const mainContentRef = ref(null);
</script>

<template>
    <main ref="mainContentRef" class="main-content">

        <p v-if="errorMessage" class="error">{{ errorMessage }}</p>

        <ReflectionInputMode
            v-if="showInputMode"
            :userFirstName="userFirstName"
            :activeInputTab="activeInputTab"
            :emotionalFocus="emotionalFocus"
            :typedInput="typedInput"
            :isSpeechSupported="isSpeechSupported"
            :isListening="isListening"
            :isBusy="isBusy"
            :recognitionLanguage="recognitionLanguage"
            :permissionChipText="permissionChipText"
            :spokenClock="spokenClock"
            :finalTranscript="finalTranscript"
            :interimTranscript="interimTranscript"
            :showKeepGoingHintText="showKeepGoingHintText"
            :showKeepGoingHintVoice="showKeepGoingHintVoice"
            :hasCurrentReflectionInput="hasCurrentReflectionInput"
            :isRunningAnalysis="isRunningAnalysis"
            :activeAnalysisMessage="activeAnalysisMessage"
            @update:activeInputTab="(value) => activeInputTab = value"
            @update:emotionalFocus="(value) => emotionalFocus = value"
            @update:typedInput="(value) => emit('update:typedInput', value)"
            @update:recognitionLanguage="(value) => emit('update:recognitionLanguage', value)"
            @start-listening="emit('start-listening')"
            @stop-listening="emit('stop-listening')"
            @clear-all="emit('clear-all')"
            @begin-reframe="sendCombinedInputToLlm"
        />


        <SessionAnalysisMode
            v-if="showSessionAnalysisMode"
            :displayAnalysis="displayAnalysis"
            :viewedSession="viewedSession"
            :insightsData="insightsData"
            :sessionInsightsCtaLabel="sessionInsightsCtaLabel"
            :formatDateTime="formatDateTime"
            :getReflectionHeader="getReflectionHeader"
            :formatEssenceWithHighlights="formatEssenceWithHighlights"
            :getRenderablePatterns="getRenderablePatterns"
            :getPrimaryNextStep="getPrimaryNextStep"
            :getRenderableNextSteps="getRenderableNextSteps"
            :getRenderableReframes="getRenderableReframes"
            @open-long-term-insights="openLongTermInsightsView"
            @start-new-session="emit('start-new-session')"
        />

        <InsightsMode
            v-if="showInsightsMode"
            :insightsData="insightsData"
            :personalizedInsightsSubtitle="personalizedInsightsSubtitle"
            :showInsightsGettingStartedTip="showInsightsGettingStartedTip"
            :growthSummary="growthSummary"
            :growthHighlights="growthHighlights"
            :activeGrowthSteps="activeGrowthSteps"
            :completedGrowthSteps="completedGrowthSteps"
            :completedPhraseAdviceItems="completedPhraseAdviceItems"
            :aggregatedReflectionNotes="aggregatedReflectionNotes"
            :selectedRecurringPhrase="selectedRecurringPhrase"
            :recurringPhraseHitCount="recurringPhraseHitCount"
            :filteredTimelineEntries="filteredTimelineEntries"
            :insightFirstVsLatest="insightFirstVsLatest"
            :languageShiftDetails="languageShiftDetails"
            :insightRecurringPhrases="insightRecurringPhrases"
            :selectedRecurringPhraseEntry="selectedRecurringPhraseEntry"
            :longTermInsightsNoteText="longTermInsightsNoteText"
            :longTermInsightsNoteCharacterCount="longTermInsightsNoteCharacterCount"
            :longTermInsightsNoteUpdatedLabel="longTermInsightsNoteUpdatedLabel"
            :insightSnapshotChips="insightSnapshotChips"
            :formatDateTime="formatDateTime"
            :formatShortDate="formatShortDate"
            :formatEssenceWithHighlights="formatEssenceWithHighlights"
            :formatLongTermTextWithHighlights="formatLongTermTextWithHighlights"
            :getToneClass="getToneClass"
            :timelineMatchesSelectedPhrase="timelineMatchesSelectedPhrase"
            :summarizeRecurringPhrase="summarizeRecurringPhrase"
            :isPhraseAdviceCompleted="isPhraseAdviceCompleted"
            :getPhraseAdvice="getPhraseAdvice"
            :isGrowthStepCompleted="isGrowthStepCompleted"
            @scroll-to-insights="scrollToInsightsSection"
            @start-new-session="emit('start-new-session')"
            @dismiss-insights-tip="dismissInsightsGettingStartedTip"
            @toggle-growth-step="(step, checked) => toggleGrowthStepCompletion(step, checked)"
            @update-long-term-note="updateLongTermInsightsNote"
            @open-reflection="openReflectionFromTimeline"
            @toggle-recurring-phrase="toggleRecurringPhrase"
            @toggle-phrase-advice="(phrase, checked) => togglePhraseAdviceCompletion(phrase, checked)"
        />

        <ReflectionStickyNote
            :visible="showStickyNote"
            :contextKey="stickyNoteContextKey"
            :heading="stickyNoteHeading"
            :text="stickyNoteText"
            :updatedLabel="stickyNoteUpdatedLabel"
            @update:text="updateStickyNote"
        />

        <div v-if="showGrowthToast" class="growth-toast" role="status" aria-live="polite">
            <p>{{ growthToastMessage }}</p>
        </div>

        <ShortInputModal :open="showShortInputModal" :message="shortInputWarningMessage" @close="closeShortInputModal" />

        <WelcomeModal :open="showWelcomeModal" :initialFirstName="userFirstName" @submit="(name) => emit('complete-welcome-modal', name)" />

        <LongTermUnlockModal :open="showLongTermUnlockModal" @close="closeLongTermUnlockModal" @open-insights="openLongTermInsightsFromModal" />
    </main>
</template>

<style>
.main-content {
    flex: 1;
    padding: 3rem 4rem;
    overflow-y: auto;
    height: 100vh;
    box-sizing: border-box;
}

.error {
    background: #ffecec;
    color: #7f2222;
    padding: 1rem;
    border-radius: 8px;
    margin-bottom: 2rem;
}

.engine-loading-hint {
    margin: 0.75rem 0 0;
    color: var(--text-muted);
    font-size: 0.9rem;
}

.insights-mode-container {
    max-width: 1100px;
    margin: 0 auto;
    padding: 0;
    border-radius: 0;
    background: transparent;
}

.insights-grid-long {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 1rem;
}

.insights-grid-long .insight-card {
    transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
}

.insights-grid-long .insight-card:hover {
    transform: translateY(-2px);
    border-color: #a6c9b2;
    box-shadow: 0 10px 22px rgba(52, 90, 67, 0.1);
}

.insights-subtitle {
    max-width: 760px;
    line-height: 1.45;
}

.insights-purpose-helper {
    margin: 0.45rem 0 0;
    color: #335347;
    font-size: 0.92rem;
}

.notes-guidance-text {
    margin: 0.45rem 0 0;
    color: #445f52;
    font-size: 0.88rem;
    max-width: 820px;
    line-height: 1.45;
}

.start-here-strip {
    margin: 0 0 1rem;
    border: 1px solid #cfddd4;
    border-radius: 8px;
    background: #f8fbf9;
    padding: 0.6rem 0.75rem;
}

.start-here-title {
    margin: 0;
    color: #2f4c40;
    font-size: 0.76rem;
    letter-spacing: 0.05em;
    text-transform: uppercase;
    font-weight: 700;
}

.start-here-list {
    margin: 0.45rem 0 0;
    padding-left: 1.25rem;
    color: #2f4f43;
    font-size: 0.92rem;
}

.start-here-list li {
    margin-bottom: 0.35rem;
}

.start-here-intro {
    margin: 0.35rem 0 0;
    color: #4a6559;
    font-size: 0.8rem;
}

.appendix-list {
    list-style: none;
    margin-top: 0.5rem;
    padding-left: 0;
    display: grid;
    gap: 0;
    border-top: 1px solid #d8e5de;
}

.appendix-list li {
    margin: 0;
    display: grid;
    gap: 0.12rem;
    padding: 0.38rem 0;
    border-bottom: 1px solid #d8e5de;
}

.appendix-list li span {
    color: #60796f;
    font-size: 0.76rem;
}

.appendix-link-btn {
    width: 100%;
    border: none;
    background: transparent;
    color: #2f5f4f;
    border-radius: 0;
    padding: 0;
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
    text-align: left;
    text-decoration: underline;
    text-underline-offset: 2px;
}

.appendix-link-btn:hover:not(:disabled) {
    color: #214d3e;
}

.appendix-link-btn:disabled {
    cursor: not-allowed;
    color: #7f998e;
    text-decoration: none;
}

.insights-notes-helper {
    margin: 0.45rem 0 0;
    color: #587367;
    font-size: 0.78rem;
    line-height: 1.4;
}

.lock-progress-text {
    margin: 0.55rem 0 0;
    color: #345447;
    font-weight: 700;
    font-size: 0.9rem;
}

.lock-primary-cta {
    margin-top: 0.85rem;
}

.lock-expectation-note {
    margin: 0.5rem 0 0;
    color: #4a665b;
    font-size: 0.85rem;
}

.insights-start-tip {
    margin: 0 0 0.75rem;
    padding: 0.6rem 0.7rem;
    border-radius: 10px;
    border: 1px solid #95bd9f;
    background: rgba(255, 255, 255, 0.7);
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 0.75rem;
}

.insights-start-tip p {
    margin: 0;
    color: #304f43;
    font-size: 0.88rem;
    line-height: 1.4;
}

.insights-start-tip-dismiss {
    border: 1px solid #8eb39a;
    background: #ffffff;
    color: #2f5e4d;
    border-radius: 8px;
    padding: 0.2rem 0.55rem;
    font-size: 0.82rem;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
}

.insights-start-tip-dismiss:hover {
    background: #ecf6ef;
}

.hero-insight-card {
    grid-column: span 2;
    border-color: #bcd7c7;
    background:
        linear-gradient(125deg, rgba(229, 248, 232, 0.95) 0%, rgba(209, 243, 230, 0.92) 52%, rgba(197, 234, 217, 0.95) 100%),
        radial-gradient(circle at 86% 18%, rgba(132, 203, 174, 0.34), transparent 42%);
}

.hero-insight-title {
    margin: 0 0 0.65rem;
    font-size: 1.35rem;
    color: #21342d;
}

.snapshot-chip-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.45rem;
    margin: 1rem 0 0.55rem;
}

.snapshot-chip {
    display: inline-flex;
    align-items: center;
    padding: 0.35rem 0.62rem;
    border-radius: 999px;
    border: 1px solid #c5dbce;
    background: linear-gradient(180deg, #ffffff 0%, #f1faf3 100%);
    color: #285244;
    font-size: 0.79rem;
    font-weight: 700;
}

.insight-narrative {
    margin: 0.1rem 0 0.5rem;
    color: #445851;
    line-height: 1.5;
}

.insight-narrative :deep(strong) {
    color: #243b33;
    font-weight: 700;
}

.growth-plan-card {
    border: 1px solid #9fcaad;
    background: linear-gradient(170deg, #e3f3e8 0%, #d8eddc 100%);
    color: #2a3d35;
}

.growth-plan-card .card-label {
    color: #4d665b;
}

.growth-plan-subtitle {
    margin: 0 0 0.75rem;
    color: #446056;
    font-size: 0.92rem;
}

.growth-plan-list {
    margin: 0;
    color: #2a3d35;
    list-style-type: disc;
    list-style-position: outside;
    padding-left: 1.35rem;
    display: block;
}

.growth-plan-list li {
    margin: 0 0 0.5rem;
    padding-left: 0.15rem;
    line-height: 1.45;
}

.growth-plan-item {
    list-style: none;
    margin: 0;
    padding-left: 0;
}

.growth-check-row {
    display: grid;
    grid-template-columns: 20px 1fr;
    gap: 0.6rem;
    align-items: start;
    padding: 0.45rem 0.55rem;
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.56);
    border: 1px solid rgba(124, 165, 137, 0.35);
    cursor: pointer;
    transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}

.growth-check-row:hover,
.growth-check-row:focus-within {
    transform: translateY(-2px);
    background: #e4f3e8;
    border-color: #7eaf91;
    box-shadow: 0 8px 16px rgba(40, 88, 62, 0.14);
}

.growth-check-row input[type="checkbox"] {
    margin-top: 0.22rem;
    width: 16px;
    height: 16px;
    accent-color: #2f855a;
    cursor: pointer;
}

.growth-check-row span {
    font-size: 0.93rem;
}

.growth-plan-empty-note {
    margin: 0.55rem 0 0;
    font-size: 0.86rem;
    color: #3d6650;
    font-style: italic;
}

.growth-plan-list li::marker {
    color: #547468;
    font-weight: 700;
}

.progress-card {
    border: 1px solid #bfd8ca;
    background: linear-gradient(180deg, #ffffff 0%, #f7fcf9 100%);
    box-shadow: none;
}

.progress-card .card-label {
    color: #4a6458;
}

.growth-summary {
    margin: 0.15rem 0 0.45rem;
    color: #22372f;
    line-height: 1.5;
    font-size: 1rem;
}

.progress-card .growth-list {
    color: #2b4037;
    list-style-type: disc;
    list-style-position: outside;
    margin: 0.35rem 0 0;
    padding-left: 1.25rem;
    display: block;
}

.progress-card .growth-list li {
    background: transparent;
    border: none;
    border-radius: 0;
    padding: 0 0 0 0.15rem;
    margin: 0 0 0.48rem;
    line-height: 1.45;
}

.progress-card .growth-list li::marker {
    color: #5b7b6f;
}

.growth-list {
    margin-top: 0.2rem;
}

.completed-steps-block {
    margin-top: 0.7rem;
    border-top: 1px solid #d8e7df;
    padding-top: 0.7rem;
}

.completed-steps-block h4 {
    margin: 0 0 0.45rem;
    font-size: 0.92rem;
    color: #2d4a3e;
}

.completed-steps-list {
    margin: 0;
    padding-left: 1.1rem;
    color: #2c473b;
    font-size: 0.88rem;
}

.completed-steps-list li {
    margin-bottom: 0.36rem;
    list-style-type: "\2713  ";
}

.phrase-advice-completed-list li {
    list-style-type: "\2713  ";
}

.lock-card {
    max-width: 760px;
}

.progress-pips {
    display: flex;
    gap: 0.6rem;
    margin-top: 1rem;
}

.pip {
    width: 34px;
    height: 10px;
    border-radius: 999px;
    background: #d8e1dc;
}

.pip.filled {
    background: var(--primary-green);
}

.metric-bars {
    display: flex;
    flex-direction: column;
    gap: 0.7rem;
}

.metric-row {
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
}

.metric-meta {
    display: flex;
    justify-content: space-between;
    font-size: 0.86rem;
    color: var(--text-main);
}

.bar-track {
    width: 100%;
    height: 8px;
    border-radius: 99px;
    background: #e8efea;
    overflow: hidden;
}

.bar-fill {
    height: 100%;
    border-radius: 99px;
    background: linear-gradient(90deg, #3f8b69, #80c89b);
}

.pattern-track {
    background: #edf0f4;
}

.pattern-fill {
    background: linear-gradient(90deg, #2d8065, #6fb894);
}

.timeline-card {
    grid-column: span 2;
}

.timeline-list {
    position: relative;
    display: grid;
    gap: 0.75rem;
}

.timeline-row {
    display: flex;
    gap: 0.85rem;
    border-radius: 12px;
    padding: 0.55rem 0.2rem 0.75rem;
    border: 1px solid #dbe5e0;
    background: #f7faf8;
    transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
}

.timeline-row:hover {
    transform: translateY(-1px);
    border-color: #b3ccb9;
    box-shadow: 0 8px 16px rgba(45, 93, 67, 0.08);
}

.timeline-row.is-phrase-match {
    background: #eef6f1;
    border-color: #b8cec1;
    box-shadow: inset 0 0 0 1px #c4d8cd;
}

.timeline-marker {
    width: 18px;
    display: flex;
    flex-direction: column;
    align-items: center;
    margin-top: 0.05rem;
}

.timeline-dot {
    width: 10px;
    height: 10px;
    border-radius: 999px;
    background: #607b6e;
    border: 2px solid #e8f1ec;
    box-shadow: 0 0 0 2px rgba(96, 123, 110, 0.15);
}

.timeline-line {
    width: 2px;
    flex: 1;
    background: linear-gradient(180deg, #b6cbc0 0%, #dbe8e1 100%);
    margin-top: 3px;
    min-height: 34px;
}

.timeline-content {
    flex: 1;
}

.timeline-date {
    font-size: 0.8rem;
    color: #5d7368;
    margin-bottom: 0.35rem;
    font-weight: 600;
}

.timeline-body h4 {
    margin: 0;
    font-size: 0.95rem;
    text-transform: capitalize;
}

.timeline-body p {
    margin: 0.2rem 0 0;
    color: #51615a;
    font-size: 0.89rem;
    line-height: 1.45;
}

.timeline-open-btn {
    margin-top: 0.65rem;
    border: 1px solid #b7cfbe;
    border-radius: 999px;
    background: linear-gradient(180deg, #f7fff8 0%, #ecf8f0 100%);
    color: #2a614a;
    font-size: 0.78rem;
    font-weight: 700;
    padding: 0.35rem 0.7rem;
    cursor: pointer;
}

.timeline-open-btn:hover {
    border-color: #8bb89d;
    color: #1d4d3a;
}

.toggle-btn,
.focus-btn,
.btn-record,
.btn-clear,
.btn-begin-reflection,
.btn-outline,
.timeline-open-btn,
.phrase-item,
.inline-insights-link {
    transition: transform 0.2s ease, box-shadow 0.2s ease, background-color 0.2s ease, border-color 0.2s ease, color 0.2s ease;
}

.toggle-btn:hover:not(:disabled),
.focus-btn:hover:not(:disabled),
.btn-record:hover:not(:disabled),
.btn-clear:hover:not(:disabled),
.btn-begin-reflection:hover:not(:disabled),
.btn-outline:hover:not(:disabled),
.timeline-open-btn:hover:not(:disabled),
.phrase-item:hover:not(:disabled),
.inline-insights-link:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 10px 18px rgba(41, 79, 59, 0.14);
}

.btn-clear:hover:not(:disabled),
.btn-outline:hover:not(:disabled),
.timeline-open-btn:hover:not(:disabled),
.toggle-btn.inactive:hover:not(:disabled),
.focus-btn:hover:not(.active):not(:disabled) {
    background-color: #e7f4ec;
    border-color: #8fbaa0;
    color: #214737;
}

.btn-record:hover:not(:disabled),
.btn-begin-reflection:hover:not(:disabled),
.toggle-btn.active:hover:not(:disabled),
.focus-btn.active:hover:not(:disabled) {
    filter: brightness(1.04);
}

.inline-insights-link:hover:not(:disabled) {
    color: #ebfff5;
}

.tone-heavy {
    border-left: 4px solid #7d8f84;
}

.tone-positive {
    border-left: 4px solid #668f74;
}

.tone-neutral {
    border-left: 4px solid #8d9fa7;
}

.methods-card {
    grid-column: span 2;
}

.comparison-card {
    grid-column: span 2;
}

.comparison-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.9rem;
}

.trend-note {
    margin-top: 0.8rem;
    color: #50645c;
    font-size: 0.9rem;
}

.language-shift-detail-grid {
    margin-top: 0.8rem;
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.75rem;
}

.language-shift-panel {
    border: 1px solid #d6ddd9;
    border-radius: 10px;
    background: linear-gradient(180deg, #fafcfb 0%, #f4f6f5 100%);
    padding: 0.65rem 0.7rem;
    cursor: default;
}

.language-shift-panel h4 {
    margin: 0 0 0.35rem;
    font-size: 0.86rem;
    color: #42574d;
}

.language-shift-panel ul {
    margin: 0;
    padding-left: 1rem;
    font-size: 0.85rem;
    color: #4a5f55;
}

.language-shift-panel li {
    margin-bottom: 0.34rem;
}

.language-shift-meaning {
    margin: 0.7rem 0 0;
    padding: 0.58rem 0.65rem;
    border-radius: 9px;
    background: #f0f8f3;
    border: 1px solid #d2e5da;
    color: #2b4f40;
    font-size: 0.89rem;
    line-height: 1.45;
}

.phrase-list {
    display: grid;
    gap: 0.8rem;
}

.phrase-section-layout {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1.55fr);
    gap: 0.85rem;
    align-items: stretch;
}

.recurring-phrase-card {
    grid-column: span 2;
}

.upgraded-phrase-list {
    gap: 0.65rem;
}

.phrase-item {
    appearance: none;
    text-align: left;
    width: 100%;
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.6rem;
    align-items: start;
    border: 1px solid #d4e5db;
    border-radius: 12px;
    padding: 0.75rem 0.8rem;
    background: linear-gradient(140deg, #fbfefc 0%, #f1faf5 100%);
    cursor: pointer;
    transition: transform 0.2s ease, border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.phrase-item:hover {
    border-color: #78ac8f;
    background: linear-gradient(145deg, #eff9f2 0%, #e2f2e8 100%);
    transform: translateY(-3px);
    box-shadow: 0 10px 18px rgba(45, 97, 69, 0.14);
}

.phrase-item:focus-visible {
    outline: 2px solid #6a9f84;
    outline-offset: 2px;
}

.phrase-item.active {
    background: linear-gradient(145deg, #e9f7ef 0%, #dff2e7 100%);
    border-color: #6f9f86;
    box-shadow: 0 8px 16px rgba(45, 97, 69, 0.12);
}

.phrase-status-column {
    padding-top: 0.08rem;
}

.phrase-status-badge {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    min-width: 52px;
    padding: 0.2rem 0.45rem;
    border-radius: 999px;
    border: 1px solid #c4d9cc;
    background: #f3faf6;
    color: #4a6a5b;
    font-size: 0.72rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.03em;
}

.phrase-status-badge.done {
    border-color: #7faf94;
    background: #dff2e7;
    color: #235440;
}

.phrase-main-copy {
    min-width: 0;
}

.phrase-subtext {
    margin: 0.35rem 0 0;
    font-size: 0.8rem;
    color: #4f6c5f;
}

.phrase-advice-panel {
    border-radius: 12px;
    border: 1px dashed #c1d8c8;
    background: linear-gradient(180deg, #f7fcf9 0%, #eef9f3 100%);
    padding: 0.8rem;
    color: #2b4f3f;
}

.phrase-advice-panel.active {
    border-style: solid;
    border-color: #93be9f;
    box-shadow: inset 0 0 0 1px rgba(147, 190, 159, 0.2);
}

.phrase-advice-kicker {
    margin: 0;
    font-size: 0.72rem;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #5c7d6d;
    font-weight: 700;
}

.phrase-advice-panel h4 {
    margin: 0.35rem 0 0.4rem;
    color: #215340;
}

.phrase-advice-panel p {
    margin: 0 0 0.42rem;
    line-height: 1.45;
    font-size: 0.9rem;
}

.phrase-advice-action {
    margin-bottom: 0;
    font-weight: 700;
    color: #1f5b44;
}

.phrase-complete-row {
    margin-top: 0.55rem;
    display: grid;
    grid-template-columns: 18px 1fr;
    gap: 0.5rem;
    align-items: center;
    padding: 0.5rem 0.55rem;
    border-radius: 10px;
    border: 1px solid #c7ddce;
    background: #f2fbf6;
    color: #26533f;
    cursor: pointer;
    transition: transform 0.2s ease, border-color 0.2s ease, background-color 0.2s ease, box-shadow 0.2s ease;
}

.phrase-complete-row:hover {
    transform: translateY(-1px);
    border-color: #8cb99e;
    background: #e7f6ed;
    box-shadow: 0 8px 14px rgba(45, 97, 69, 0.12);
}

.phrase-complete-row input[type="checkbox"] {
    width: 16px;
    height: 16px;
    accent-color: #2f855a;
    cursor: pointer;
}

.phrase-complete-row span {
    font-size: 0.88rem;
    font-weight: 600;
    line-height: 1.35;
}

.phrase-complete-row.disabled {
    opacity: 0.62;
    cursor: not-allowed;
}

.phrase-complete-row.disabled:hover {
    transform: none;
    border-color: #c7ddce;
    background: #f2fbf6;
    box-shadow: none;
}

.growth-toast {
    position: fixed;
    right: 1.4rem;
    bottom: 1.4rem;
    z-index: 70;
    max-width: 360px;
    border: 1px solid #8ebda0;
    background: linear-gradient(160deg, #f4fff6 0%, #e5f8eb 100%);
    color: #1f5a42;
    border-radius: 12px;
    padding: 0.72rem 0.85rem;
    box-shadow: 0 10px 20px rgba(37, 82, 56, 0.15);
    animation: growthToastIn 0.22s ease-out;
}

.growth-toast p {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.38;
    font-weight: 700;
}

@keyframes growthToastIn {
    from {
        opacity: 0;
        transform: translateY(8px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

.evidence-list {
    margin: 0.45rem 0 0;
    padding-left: 1.1rem;
    color: #4e5f58;
    display: block;
    font-size: 0.88rem;
}

.evidence-list li {
    margin-bottom: 0.38rem;
}

.key-signals-card {
    border-color: #d1e0d8;
    background: #f8fcfa;
}

.key-signals-intro {
    margin: 0 0 0.55rem;
    color: #456157;
    font-size: 0.93rem;
    line-height: 1.45;
}

.key-signals-list {
    list-style-type: disc;
    list-style-position: outside;
    padding-left: 1.35rem;
    color: #2c443a;
    columns: 2;
    column-gap: 1.5rem;
}

.key-signals-list li {
    break-inside: avoid;
    margin-bottom: 0.45rem;
}

.input-tip {
    margin: 0.65rem 0 0;
    font-size: 0.88rem;
    color: #556d62;
}

.short-input-modal {
    max-width: 560px;
}

.methods-list {
    margin: 0.2rem 0 0;
    padding-left: 1.2rem;
    display: grid;
    gap: 0.5rem;
}

.mode-pills {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
}

.mode-pill {
    padding: 0.35rem 0.7rem;
    border-radius: 999px;
    background: #e8efea;
    color: #3e4f47;
    font-size: 0.82rem;
    font-weight: 600;
}

@media (max-width: 980px) {
    .insights-grid-long {
        grid-template-columns: 1fr;
    }

    .timeline-card,
    .methods-card,
    .comparison-card,
    .hero-insight-card {
        grid-column: span 1;
    }

    .comparison-grid {
        grid-template-columns: 1fr;
    }

    .language-shift-detail-grid {
        grid-template-columns: 1fr;
    }

    .key-signals-list {
        columns: 1;
    }

    .phrase-section-layout {
        grid-template-columns: 1fr;
    }
}

/* =======================================
   VIEW 1: INPUT MODE STYLES
   ======================================= */
.input-mode-container {
    max-width: 800px;
    margin: 0 auto;
    display: flex;
    flex-direction: column;
    align-items: center;
}

.header-centered {
    text-align: center;
    margin-bottom: 3rem;
}

.pill-badge {
    display: inline-block;
    background-color: #E8F0EB;
    color: var(--primary-green);
    padding: 0.5rem 1rem;
    border-radius: 999px;
    font-size: 0.75rem;
    font-weight: 600;
    letter-spacing: 0.05em;
    margin-bottom: 1.5rem;
}

.serif-title {
    font-family: var(--font-serif);
    font-size: 3rem;
    color: var(--text-main);
    margin: 0 0 1rem 0;
    font-weight: 500;
}

.italic-subtitle {
    font-style: italic;
    color: var(--text-muted);
    font-size: 1.1rem;
    margin: 0;
}

.input-controls {
    width: 100%;
    display: flex;
    justify-content: flex-start;
    margin-bottom: 1rem;
}

.input-toggle {
    display: flex;
    gap: 0.5rem;
}

.toggle-btn {
    background: #F0F2F1;
    color: var(--text-main);
    border: none;
    padding: 0.6rem 1.2rem;
    border-radius: 8px;
    font-family: var(--font-sans);
    font-weight: 500;
    font-size: 0.9rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.toggle-btn.active {
    background: var(--primary-green);
    color: white;
}

.main-input-box {
    width: 100%;
    margin-bottom: 2rem;
}

.main-input-box textarea {
    width: 100%;
    height: 300px;
    padding: 1.5rem;
    border-radius: 16px;
    border: 1px solid var(--border-color);
    background: white;
    font-family: var(--font-sans);
    font-size: 1.1rem;
    color: var(--text-main);
    resize: none;
    box-sizing: border-box;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.03);
}

.main-input-box textarea:focus {
    outline: none;
    border-color: var(--primary-green);
}

/* 🟢 HIGHLIGHT: Emotional Focus Selector */
.focus-selector {
    width: 100%;
    margin-bottom: 2rem;
}

.focus-label {
    display: block;
    font-size: 0.9rem;
    font-weight: 500;
    color: var(--text-main);
    margin-bottom: 0.75rem;
}

.focus-buttons {
    display: flex;
    gap: 0.75rem;
    flex-wrap: wrap;
}

.focus-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: #F0F2F1;
    color: var(--text-main);
    border: 2px solid transparent;
    padding: 0.6rem 1.2rem;
    border-radius: 8px;
    font-family: var(--font-sans);
    font-weight: 500;
    font-size: 0.9rem;
    cursor: pointer;
    transition: all 0.2s ease;
}

.focus-btn:hover {
    background: #E4E8E5;
}

.focus-btn.active {
    background: var(--primary-green);
    color: white;
    border-color: var(--primary-green);
}

.focus-icon {
    font-size: 1rem;
}

/* 🟢 HIGHLIGHT: New CSS specifically for the Voice Mode Tab */
.voice-mode-box {
    background: white;
    border: 1px solid var(--border-color);
    border-radius: 16px;
    padding: 1.5rem;
    min-height: 300px;
    box-sizing: border-box;
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.03);
    display: flex;
    flex-direction: column;
    gap: 1rem;
}

.voice-interface {
    display: flex;
    flex-direction: column;
    height: 100%;
    gap: 1rem;
}

.voice-toolbar {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-bottom: 1px solid var(--border-color);
    padding-bottom: 1rem;
}

.voice-actions {
    display: flex;
    gap: 0.8rem;
    align-items: center;
}

.btn-record {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    background: var(--primary-green);
    color: white;
    border: none;
    padding: 0.6rem 1.2rem;
    border-radius: 999px;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.2s;
    font-family: var(--font-sans);
}

.btn-record:disabled {
    background: #C0CCC6;
    cursor: not-allowed;
}

.btn-record.is-recording {
    background: #D9534F;
    animation: pulse 1.5s infinite;
}

@keyframes pulse {
    0% {
        opacity: 1;
    }

    50% {
        opacity: 0.8;
    }

    100% {
        opacity: 1;
    }
}

.record-icon {
    width: 10px;
    height: 10px;
    background: white;
    border-radius: 50%;
}

.btn-record.is-recording .record-icon {
    border-radius: 2px;
    /* Changes the circle to a stop square */
}

.btn-clear {
    background: transparent;
    border: 1px solid var(--border-color);
    color: var(--text-muted);
    padding: 0.5rem 1rem;
    border-radius: 8px;
    cursor: pointer;
    font-family: var(--font-sans);
}

.btn-clear:hover {
    background: #f5f5f5;
    color: var(--text-main);
}

.btn-edit {
    background: transparent;
    border: 1px solid var(--border-color);
    color: var(--text-main);
    padding: 0.45rem 0.9rem;
    border-radius: 8px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.5rem;
    font-family: var(--font-sans);
}

.btn-edit:hover {
    background: #f5f5f5;
}

.edit-icon {
    width: 16px;
    height: 16px;
    display: inline-block;
    line-height: 0;
}

.voice-settings select {
    padding: 0.5rem;
    border-radius: 8px;
    border: 1px solid var(--border-color);
    font-family: var(--font-sans);
    color: var(--text-main);
}

.voice-status-bar {
    display: flex;
    gap: 0.5rem;
    font-size: 0.8rem;
}

.voice-duration-tip {
    margin: 0;
    font-size: 0.85rem;
    color: #587066;
    background: #edf5f1;
    border: 1px solid #d6e5dd;
    border-radius: 9px;
    padding: 0.5rem 0.65rem;
}

.status-pill {
    background: #F0F2F1;
    padding: 0.3rem 0.6rem;
    border-radius: 4px;
    color: var(--text-muted);
}

.status-pill.timer {
    color: #D9534F;
    font-weight: 600;
    background: #FDE8E7;
}

.transcript-display {
    flex: 1;
    font-size: 1.1rem;
    line-height: 1.5;
    color: var(--text-main);
    overflow-y: auto;
    padding: 0.5rem 0;
}

.interim {
    color: var(--text-muted);
    font-style: italic;
}

.placeholder-text {
    color: #A0B0A8;
    font-style: italic;
    margin: 0;
}

/* Base button styles */
.btn-begin-reflection {
    width: 100%;
    background: var(--primary-green);
    color: white;
    border: none;
    padding: 1.2rem;
    border-radius: 12px;
    font-size: 1.1rem;
    font-weight: 500;
    cursor: pointer;
    transition: background 0.2s ease;
}

.btn-begin-reflection:hover:not(:disabled) {
    background: var(--primary-green-hover);
}

.btn-begin-reflection:disabled {
    background: #C0CCC6;
    cursor: not-allowed;
}

.analysis-modal {
    position: fixed;
    inset: 0;
    z-index: 1200;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 1.25rem;
}

.analysis-modal-backdrop {
    position: absolute;
    inset: 0;
    background: rgba(37, 47, 42, 0.52);
    backdrop-filter: blur(3px);
}

.analysis-modal-content {
    position: relative;
    z-index: 1;
    width: min(680px, 100%);
    background: linear-gradient(160deg, #FFFFFF 0%, #F3FAF6 100%);
    border: 1px solid #D7E6DE;
    border-radius: 20px;
    padding: 2rem 2rem 1.6rem;
    box-shadow: 0 20px 60px rgba(26, 42, 35, 0.25);
    text-align: center;
}

.analysis-breath-ring {
    width: 74px;
    height: 74px;
    border-radius: 50%;
    margin: 0 auto 1rem;
    border: 2px solid rgba(74, 93, 83, 0.3);
    display: flex;
    align-items: center;
    justify-content: center;
    animation: breathExpand 2.4s ease-in-out infinite;
}

.analysis-breath-core {
    width: 24px;
    height: 24px;
    border-radius: 50%;
    background: var(--primary-green);
    box-shadow: 0 0 0 0 rgba(74, 93, 83, 0.35);
    animation: analysisPulse 1.8s ease-in-out infinite;
}

.analysis-modal-kicker {
    margin: 0;
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: #5D7268;
}

.analysis-modal-title {
    margin: 0.5rem 0 0;
    font-family: var(--font-serif);
    font-size: clamp(1.45rem, 2.4vw, 2rem);
    color: var(--text-main);
}

.analysis-modal-subtitle {
    margin: 0.75rem 0 1rem;
    font-size: 1rem;
    color: var(--text-muted);
    line-height: 1.45;
}

.analysis-progress-track {
    width: 100%;
    height: 8px;
    border-radius: 999px;
    background: #DDEBE4;
    overflow: hidden;
}

.analysis-progress-fill {
    height: 100%;
    width: 45%;
    border-radius: 999px;
    background: linear-gradient(90deg, #4A5D53 0%, #6B8A7A 100%);
    animation: analysisSlide 1.4s ease-in-out infinite;
}

.analysis-modal-note {
    margin: 0.95rem 0 0;
    font-size: 0.92rem;
    color: #5D7268;
    font-style: italic;
}

.welcome-modal-content {
    text-align: left;
    max-width: 720px;
}

.welcome-directions {
    margin: 1rem 0 1.1rem;
    padding: 0.9rem 1rem;
    border-radius: 12px;
    background: #f7fbf9;
    border: 1px solid #d7e6de;
    color: #42564d;
    line-height: 1.45;
}

.welcome-directions p {
    margin: 0.35rem 0;
    font-size: 0.95rem;
}

.welcome-name-label {
    display: block;
    margin-top: 1rem;
    margin-bottom: 0.45rem;
    font-size: 0.9rem;
    font-weight: 600;
    color: #34463f;
}

.welcome-name-input {
    width: 100%;
    box-sizing: border-box;
    border: 1px solid #cbded4;
    background: #ffffff;
    border-radius: 10px;
    padding: 0.8rem 0.9rem;
    font-size: 1rem;
    color: var(--text-main);
    margin-bottom: 1rem;
}

.welcome-name-input:focus {
    outline: none;
    border-color: var(--primary-green);
    box-shadow: 0 0 0 3px rgba(104, 128, 113, 0.14);
}

@keyframes analysisPulse {
    0% {
        box-shadow: 0 0 0 0 rgba(74, 93, 83, 0.45);
    }

    70% {
        box-shadow: 0 0 0 12px rgba(74, 93, 83, 0);
    }

    100% {
        box-shadow: 0 0 0 0 rgba(74, 93, 83, 0);
    }
}

@keyframes breathExpand {
    0% {
        transform: scale(0.95);
        border-color: rgba(74, 93, 83, 0.24);
    }

    50% {
        transform: scale(1.05);
        border-color: rgba(74, 93, 83, 0.42);
    }

    100% {
        transform: scale(0.95);
        border-color: rgba(74, 93, 83, 0.24);
    }
}

@keyframes analysisSlide {
    0% {
        transform: translateX(-120%);
    }

    100% {
        transform: translateX(280%);
    }
}

/* =======================================
   VIEW 2: ANALYSIS MODE STYLES
   ======================================= */
.analysis-mode-container {
    max-width: 900px;
    margin: 0 auto;
}

.analysis-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    margin-bottom: 3rem;
}

.analysis-header-actions {
    display: flex;
    align-items: center;
    gap: 0.65rem;
    flex-wrap: wrap;
    justify-content: flex-end;
}

.eyebrow {
    font-size: 0.75rem;
    color: var(--text-muted);
    letter-spacing: 0.1em;
    text-transform: uppercase;
}

.serif-title-left {
    font-family: var(--font-serif);
    font-size: 2.5rem;
    color: var(--text-main);
    margin: 0.5rem 0;
    font-weight: 500;
}

.timestamp {
    color: var(--text-muted);
    font-size: 0.9rem;
    margin: 0;
}

.btn-outline {
    background: transparent;
    border: 1px solid var(--border-color);
    padding: 0.6rem 1.2rem;
    border-radius: 999px;
    color: var(--text-main);
    font-weight: 500;
    cursor: pointer;
    background: white;
}

.btn-outline-soft-disabled {
    opacity: 0.6;
    cursor: not-allowed;
}

.insights-grid {
    display: flex;
    flex-direction: column;
    gap: 1.5rem;
}

.original-reflection-section {
    margin-bottom: 0.5rem;
}

.original-reflection-text {
    font-size: 1rem;
    line-height: 1.6;
    color: var(--text-main);
    margin: 0;
    white-space: pre-wrap;
    word-wrap: break-word;
}

.grid-row-2 {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.5rem;
}

.insight-card {
    background: white;
    border: 1px solid var(--border-color);
    border-radius: 16px;
    padding: 1.5rem;
}

.fallback-card p {
    margin-top: 0;
    color: var(--text-muted);
    font-style: italic;
}

.card-label {
    display: block;
    font-size: 0.7rem;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.08em;
    margin-bottom: 1rem;
}

.card-label.light {
    color: rgba(255, 255, 255, 0.7);
}

.essence-text {
    font-size: 1.1rem;
    line-height: 1.5;
    font-style: italic;
    color: var(--text-main);
    margin: 0;
}

.essence-text :deep(strong) {
    font-weight: 700;
    color: #2f4a40;
}

.growth-summary :deep(strong),
.growth-plan-list :deep(strong),
.growth-list :deep(strong),
.timeline-body :deep(strong),
.key-signals-list :deep(strong) {
    font-weight: 700;
    color: #213b31;
}

.emotion-list {
    display: flex;
    flex-wrap: wrap;
    gap: 0.65rem;
}

.emotion-item {
    display: inline-flex;
    align-items: center;
    background: #edf5f0;
    border: 1px solid #d1e2d8;
    border-radius: 999px;
    padding: 0.4rem 0.75rem;
}

.emotion-name {
    font-size: 0.85rem;
    font-weight: 600;
    color: #365147;
    margin: 0;
    text-transform: capitalize;
}

.emotion-description {
    font-size: 0.9rem;
    color: var(--text-secondary);
    margin: 0;
    line-height: 1.4;
}

.pattern-item {
    margin-bottom: 1.5rem;
}

.pattern-item:last-child {
    margin-bottom: 0;
}

.pattern-header {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    margin-bottom: 0.5rem;
}

.pattern-icon {
    width: 32px;
    height: 32px;
    background: #4A5D53;
    border-radius: 8px;
}

.pattern-header h4 {
    margin: 0;
    font-size: 1.1rem;
    color: var(--text-main);
}

.pattern-desc {
    font-size: 0.95rem;
    color: var(--text-main);
    margin: 0 0 1rem 0;
    line-height: 1.4;
}

.pattern-evidence {
    background: #FAFAFA;
    padding: 1rem;
    border-radius: 8px;
    font-size: 0.9rem;
    font-style: italic;
    color: var(--text-muted);
}

.next-step-card {
    background: #4A5D53;
    color: white;
    border: none;
}

.next-step-content {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
}

.next-step-headline {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}

.next-step-kicker {
    font-size: 0.78rem;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: rgba(255, 255, 255, 0.78);
    font-weight: 600;
}

.next-step-text {
    font-size: 1.08rem;
    line-height: 1.55;
    font-style: normal;
    margin: 0;
    background: rgba(255, 255, 255, 0.1);
    border: 1px solid rgba(255, 255, 255, 0.2);
    border-radius: 12px;
    padding: 0.85rem 0.9rem;
}

.chat-bubble-text {
    position: relative;
    border-radius: 14px;
    background: rgba(255, 255, 255, 0.16);
    border: 1px solid rgba(255, 255, 255, 0.28);
    box-shadow: 0 6px 14px rgba(16, 31, 23, 0.16);
}

.chat-bubble-text::after {
    content: "";
    position: absolute;
    left: 1.05rem;
    bottom: -8px;
    width: 14px;
    height: 14px;
    background: rgba(255, 255, 255, 0.16);
    border-left: 1px solid rgba(255, 255, 255, 0.28);
    border-bottom: 1px solid rgba(255, 255, 255, 0.28);
    transform: rotate(-45deg);
}

.next-steps-list {
    margin: 0.18rem 0 0;
    padding: 0 0 0 1.05rem;
    display: flex;
    flex-direction: column;
    gap: 0.48rem;
    font-size: 0.94rem;
    line-height: 1.52;
    list-style: disc;
}

.next-step-item {
    padding-left: 0.18rem;
}

.next-step-item::marker {
    color: #d5f2e3;
}

.inline-insights-link {
    margin-top: 0.2rem;
    border: none;
    background: transparent;
    color: #d8f7e7;
    font-size: 0.9rem;
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 3px;
    cursor: pointer;
    padding: 0;
    width: fit-content;
}

.inline-insights-link:disabled {
    color: rgba(255, 255, 255, 0.72);
    cursor: not-allowed;
}

.long-term-unlock-modal {
    max-width: 660px;
}

.long-term-unlock-actions {
    margin-top: 1rem;
    display: flex;
    justify-content: flex-end;
    gap: 0.6rem;
    flex-wrap: wrap;
}

.insight-section {
    margin-top: 2rem;
}

.section-title {
    font-family: var(--font-sans);
    font-size: 1.2rem;
    margin-bottom: 1.5rem;
}

.reframe-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 1.5rem;
    margin-bottom: 1.5rem;
}

.reframe-card {
    background: white;
    border: 1px solid var(--border-color);
    border-radius: 16px;
    padding: 1.5rem;
}

.reframe-card.highlight-border {
    border: 1px solid var(--primary-green);
}

.reframe-quote {
    font-size: 1.1rem;
    font-style: italic;
    color: var(--text-main);
    margin: 0 0 1rem 0;
    line-height: 1.4;
}

.reframe-reason {
    font-size: 0.85rem;
    color: var(--text-muted);
    margin: 0;
}

.reflection-notes-card {
    margin-top: 1rem;
    border: 1px solid #e3d8ad;
    background: linear-gradient(180deg, #fffdf2 0%, #fff9dd 100%);
}

.notes-workspace-card {
    grid-column: span 2;
    margin-top: 0;
}

.long-term-note-input {
    width: 100%;
    min-height: 120px;
    border: 1px solid #d9c889;
    border-radius: 10px;
    padding: 0.65rem 0.75rem;
    box-sizing: border-box;
    resize: vertical;
    background: rgba(255, 255, 255, 0.6);
    color: #4a3f18;
    font-size: 0.92rem;
    line-height: 1.45;
}

.long-term-note-input:focus {
    outline: 2px solid rgba(205, 171, 80, 0.45);
    outline-offset: 1px;
}

.long-term-note-meta {
    margin: 0.45rem 0 0.65rem;
    font-size: 0.8rem;
    color: #7d6725;
}

.notes-aggregate-subtitle {
    margin-top: 0.25rem;
}

.reflection-note-list {
    list-style: none;
    margin: 0.75rem 0 0;
    padding: 0;
    display: grid;
    gap: 0.7rem;
}

.reflection-note-item {
    border: 1px solid #eadb9f;
    border-radius: 10px;
    padding: 0.7rem 0.85rem;
    background: linear-gradient(180deg, #fffef6 0%, #fff8cf 100%);
}

.reflection-note-item p {
    margin: 0.4rem 0 0.7rem;
    color: #4e4118;
    white-space: pre-wrap;
    line-height: 1.45;
}

.reflection-note-meta {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    align-items: baseline;
    flex-wrap: wrap;
}

.reflection-note-meta span {
    font-size: 0.82rem;
    color: #79621f;
}

.reflection-note-footer {
    display: flex;
    justify-content: space-between;
    gap: 0.6rem;
    align-items: center;
    flex-wrap: wrap;
}

.reflection-note-footer span {
    font-size: 0.8rem;
    color: #8a6f24;
}

.reflection-note-empty {
    margin: 0.75rem 0 0;
    color: #7f6723;
    font-size: 0.9rem;
}

.reflection-sticky-note {
    position: fixed;
    top: 1rem;
    right: 1rem;
    z-index: 35;
}

.sticky-note-open-button {
    border: 1px solid #d5b56d;
    border-radius: 10px;
    background: linear-gradient(180deg, #fff9cc 0%, #f7eca7 100%);
    color: #4d3e17;
    padding: 0.5rem 0.8rem;
    font-size: 0.85rem;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 8px 16px rgba(57, 45, 8, 0.2);
    touch-action: none;
}

.reflection-sticky-note.has-content .sticky-note-open-button {
    border-color: #c49a3a;
}

.sticky-note-panel {
    width: min(360px, calc(100vw - 2rem));
    min-height: 280px;
    border: 1px solid #cfae5f;
    border-radius: 14px;
    background: linear-gradient(180deg, #fff7b8 0%, #f4e594 100%);
    box-shadow: 0 16px 28px rgba(56, 44, 9, 0.22);
    display: flex;
    flex-direction: column;
    overflow: hidden;
}

.sticky-note-header {
    display: flex;
    justify-content: space-between;
    gap: 0.5rem;
    align-items: flex-start;
    padding: 0.65rem 0.75rem 0.5rem;
    cursor: grab;
    touch-action: none;
}

.sticky-note-header:active {
    cursor: grabbing;
}

.sticky-note-header h3 {
    margin: 0;
    font-size: 0.9rem;
    color: #4d3f16;
}

.sticky-note-actions {
    display: flex;
    gap: 0.35rem;
    flex-wrap: wrap;
    justify-content: flex-end;
}

.sticky-note-actions button {
    border: 1px solid #a98233;
    background: rgba(255, 255, 255, 0.55);
    border-radius: 8px;
    color: #5b461a;
    font-size: 0.72rem;
    font-weight: 700;
    padding: 0.2rem 0.45rem;
    cursor: pointer;
}

.sticky-note-panel textarea {
    margin: 0 0.75rem;
    width: calc(100% - 1.5rem);
    min-height: 190px;
    border: 1px solid rgba(109, 84, 28, 0.35);
    border-radius: 10px;
    background: rgba(255, 255, 255, 0.5);
    color: #35290d;
    resize: vertical;
    padding: 0.7rem;
    box-sizing: border-box;
    line-height: 1.45;
    font-size: 0.92rem;
}

.sticky-note-panel textarea:focus {
    outline: 2px solid rgba(141, 110, 44, 0.38);
    outline-offset: 1px;
}

.sticky-note-hint {
    margin: 0.45rem 0.8rem 0.75rem;
    font-size: 0.78rem;
    color: #5d4b1f;
}

.reflection-sticky-note.fullscreen {
    top: 0;
    right: 0;
    width: 100vw;
    height: 100vh;
    background: rgba(15, 13, 7, 0.34);
    display: flex;
    justify-content: flex-end;
    padding: 1rem;
    box-sizing: border-box;
}

.reflection-sticky-note.fullscreen .sticky-note-panel {
    width: min(920px, 100%);
    height: calc(100vh - 2rem);
    min-height: 0;
}

.reflection-sticky-note.fullscreen .sticky-note-panel textarea {
    flex: 1;
    min-height: 0;
    resize: none;
}

@media (max-width: 900px) {
    .reflection-sticky-note {
        top: 0.65rem;
        right: 0.65rem;
    }

    .reflection-sticky-note.fullscreen {
        padding: 0.6rem;
    }

    .reflection-sticky-note.fullscreen .sticky-note-panel {
        height: calc(100vh - 1.2rem);
    }
}
</style>
