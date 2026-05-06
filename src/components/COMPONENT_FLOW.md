# Reframe Component Flow

This map shows exact data movement: which file owns state, which function transforms it, and which event writes it back.

## State Ownership

- `storageComponent.vue` is the single source of truth.
- It owns:
  - Input state: `typedInput`, `finalTranscript`, `interimTranscript`, `formattedTranscript`, `combinedInput`
  - Session state: `savedSessions`, `selectedSessionId`, `viewedSession`, `analysisResponse`
  - Insights state: `longTermInsights`, `longTermInsightsNote`, `longTermInsightsNoteUpdatedAt`
  - UI state: `activeViewMode`, `showWelcomeModal`, `showLongTermUnlockModal`, `draftReflectionNote`, `draftReflectionNoteUpdatedAt`

## ViewReflectionPage Role

- `ViewReflectionPage.vue` is now an orchestrator.
- It does 4 jobs only:
  - Chooses which mode to render using `showInputMode`, `showSessionAnalysisMode`, `showInsightsMode`
  - Wires child events back up to `storageComponent.vue` through `emit(...)`
  - Wires composable outputs into child props
  - Handles local view-only helpers (date formatting, scroll-to-section, sticky-note labels)

## Composable Responsibilities

- `view-reflection/useReflectionInput.js`
  - Owns input-mode logic and short-input validation.
  - Main outputs used by `ViewReflectionPage.vue`:
    - State: `activeInputTab`, `emotionalFocus`, `isRunningAnalysis`, `showShortInputModal`, `shortInputWarningMessage`
    - Computed: `showKeepGoingHintText`, `showKeepGoingHintVoice`, `hasCurrentReflectionInput`, `activeAnalysisMessage`
    - Actions: `sendCombinedInputToLlm`, `closeShortInputModal`
  - Main write paths:
    - Emits `update:typedInput` during transcript sync
    - Emits `save-reflection-session` after `analyzeSingleReflection(...)`

- `view-reflection/useSessionAnalysisHelpers.js`
  - Owns reflection-analysis shaping for session view.
  - Main outputs:
    - `displayAnalysis`
    - `getReflectionHeader(...)`
    - `getRenderablePatterns(...)`
    - `getRenderableReframes(...)`
    - `getPrimaryNextStep(...)`
    - `getRenderableNextSteps(...)`

- `view-reflection/useInsightsHelpers.js`
  - Owns long-term insights derivation + coaching behavior.
  - Main outputs:
    - Derived state: `insightsData`, `insightRecurringPhrases`, `filteredTimelineEntries`, `growthSummary`, `languageShiftDetails`
    - UI helpers: `formatEssenceWithHighlights(...)`, `formatLongTermTextWithHighlights(...)`, `summarizeRecurringPhrase(...)`, `getToneClass(...)`
    - Interaction actions: `toggleRecurringPhrase(...)`, `toggleGrowthStepCompletion(...)`, `togglePhraseAdviceCompletion(...)`, `dismissInsightsGettingStartedTip(...)`

## Exact Event/Data Routes

Reflection input typing/voice sync:

- `ReflectionInputMode.vue` emits `update:typedInput`
- `ViewReflectionPage.vue` forwards with `emit("update:typedInput", value)`
- `storageComponent.vue` mutates `typedInput`
- Updated `typedInput` re-enters `useReflectionInput.js` computed pipeline

Begin analysis flow:

- `ReflectionInputMode.vue` emits `begin-reframe`
- `ViewReflectionPage.vue` calls `sendCombinedInputToLlm()` from `useReflectionInput.js`
- `useReflectionInput.js` calls prop function `analyzeSingleReflection(currentReflectionInput, emotionalFocus, userFirstName)`
- On completion, composable emits `save-reflection-session`
- `storageComponent.vue` persists the session and updates `savedSessions`, `analysisResponse`, selection state

Session analysis rendering:

- `storageComponent.vue` sends `selectedSessionId`, `viewedSession`, `analysisResponse`
- `useSessionAnalysisHelpers.js` computes `displayAnalysis` and formatting helpers
- `SessionAnalysisMode.vue` receives final render props only (no ownership)

Sticky note save path:

- `ReflectionStickyNote.vue` emits `update:text`
- `ViewReflectionPage.vue` handles with `updateStickyNote(...)`
- It emits `update-reflection-note` with `{ sessionId, note }`
- `storageComponent.vue` writes either draft note or session note and timestamps

Insights note save path:

- `InsightsMode.vue` emits `update-long-term-note`
- `ViewReflectionPage.vue` forwards with `emit("update-long-term-insights-note", value)`
- `storageComponent.vue` saves `longTermInsightsNote` + `longTermInsightsNoteUpdatedAt`

Timeline open-reflection path:

- `InsightsMode.vue` emits `open-reflection`
- `ViewReflectionPage.vue` calls `openReflectionFromTimeline(entryId)`
- It emits `open-reflection` to `storageComponent.vue`
- Parent updates selected reflection session, then view scroll resets via `nextTick`

## Child Component Contracts

- `ReflectionInputMode.vue`
  - Input props: listening state, transcripts, text input, focus mode, analysis state
  - Output events: `update:activeInputTab`, `update:emotionalFocus`, `update:typedInput`, `start-listening`, `stop-listening`, `begin-reframe`

- `SessionAnalysisMode.vue`
  - Input props: finalized analysis object + rendering helper functions
  - Output events: `open-long-term-insights`, `start-new-session`

- `InsightsMode.vue`
  - Input props: all pre-derived insights datasets and formatter helpers
  - Output events: `scroll-to-insights`, `toggle-growth-step`, `toggle-recurring-phrase`, `toggle-phrase-advice`, `open-reflection`, `update-long-term-note`, `dismiss-insights-tip`

- `ReflectionStickyNote.vue`
  - Input props: visibility, heading, current text, updated label
  - Output events: `update:text`

## Rule of Thumb

- Components render and emit.
- Composables derive and decide.
- `storageComponent.vue` owns and persists.
