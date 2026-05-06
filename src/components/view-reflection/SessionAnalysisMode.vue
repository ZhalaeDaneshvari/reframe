<script setup lang="ts">
interface AnalysisStructured {
  summary?: string;
  emotions?: Array<{ name: string }>;
  patterns?: Array<Record<string, string>>;
  reframing?: Array<Record<string, string>>;
  nextStep?: string;
  nextSteps?: string[];
}

interface AnalysisResult {
  kind?: string;
  structured?: AnalysisStructured;
}

interface Props {
  displayAnalysis: AnalysisResult | null;
  viewedSession: Record<string, any>;
  insightsData: Record<string, any>;
  sessionInsightsCtaLabel: string;
  formatDateTime: (value: string) => string;
  getReflectionHeader: (session: Record<string, any>) => string;
  formatEssenceWithHighlights: (value: string) => string;
  getRenderablePatterns: (structured: AnalysisStructured) => Array<Record<string, string>>;
  getPrimaryNextStep: (structured: AnalysisStructured) => string;
  getRenderableNextSteps: (structured: AnalysisStructured) => string[];
  getRenderableReframes: (structured: AnalysisStructured) => Array<Record<string, string>>;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: "open-long-term-insights"): void;
  (e: "start-new-session"): void;
}>();
</script>

<template>
  <div class="analysis-mode-container">
    <header class="analysis-header">
      <div>
        <span class="eyebrow">SESSION ANALYSIS</span>
        <h1 class="serif-title-left">Reframe Insights</h1>
        <p class="timestamp">{{ props.formatDateTime(String(props.viewedSession.createdAt || '')) }}</p>
        <p class="notes-guidance-text">Use the Notes sticky in the top-right to capture key takeaways from this reflection. Your notes are saved per reflection and collected in Long-term Insights.</p>
      </div>
      <div class="analysis-header-actions">
        <button class="btn-outline" :class="{ 'btn-outline-soft-disabled': !props.insightsData.unlocked }" @click="emit('open-long-term-insights')" :disabled="!props.insightsData.unlocked">{{ props.sessionInsightsCtaLabel }}</button>
        <button class="btn-outline" @click="emit('start-new-session')">New Session</button>
      </div>
    </header>

    <div v-if="props.displayAnalysis?.kind === 'single'" class="insights-grid">
      <div class="original-reflection-section">
        <div class="insight-card">
          <span class="card-label">{{ props.getReflectionHeader(props.viewedSession) }}</span>
          <p class="original-reflection-text">{{ props.viewedSession.llmInput }}</p>
        </div>
      </div>

      <h3 class="text-xl mb-0">Your Analysis</h3>
      <div class="insight-card">
        <span class="card-label">THE ESSENCE</span>
        <p class="essence-text" v-html="props.formatEssenceWithHighlights(String(props.displayAnalysis?.structured?.summary || ''))"></p>
      </div>

      <div class="insight-card">
        <span class="card-label">EMOTIONS DETECTED</span>
        <div class="emotion-list">
          <div v-for="(emotion, idx) in props.displayAnalysis?.structured?.emotions || []" :key="idx" class="emotion-item">
            <span class="emotion-name">{{ emotion.name }}</span>
          </div>
        </div>
      </div>

      <div class="grid-row-2">
        <div class="insight-card">
          <span class="card-label">THINKING PATTERNS</span>
          <div v-for="(pattern, idx) in props.getRenderablePatterns(props.displayAnalysis?.structured || {})" :key="idx" class="pattern-item">
            <div class="pattern-header">
              <div class="pattern-icon"></div>
              <h4>{{ pattern.name }}</h4>
            </div>
            <p class="pattern-desc">{{ pattern.description }}</p>
            <div class="pattern-evidence">
              "{{ pattern.evidence }}"
            </div>
          </div>
        </div>

        <div class="insight-card next-step-card">
          <span class="card-label light">NEXT STEP</span>
          <div class="next-step-content">
            <div class="next-step-headline">
              <span class="next-step-kicker">Personal action plan</span>
            </div>
            <p class="next-step-text chat-bubble-text">
              {{ props.getPrimaryNextStep(props.displayAnalysis?.structured || {}) }}
            </p>
            <ul v-if="props.getRenderableNextSteps(props.displayAnalysis?.structured || {}).length" class="next-steps-list">
              <li v-for="(step, idx) in props.getRenderableNextSteps(props.displayAnalysis?.structured || {})" :key="idx" class="next-step-item">
                {{ step }}
              </li>
            </ul>
            <button type="button" class="inline-insights-link" @click="emit('open-long-term-insights')" :disabled="!props.insightsData.unlocked">
              {{ props.insightsData.unlocked ? 'Choose my next step from long-term insights' : `Need ${props.insightsData.reflectionsNeeded} more reflection${props.insightsData.reflectionsNeeded === 1 ? '' : 's'} to unlock long-term insights` }}
            </button>
          </div>
        </div>
      </div>

      <div class="insight-section">
        <h3 class="section-title">Reframing Perspectives</h3>
        <div class="reframe-grid" v-for="(reframe, idx) in props.getRenderableReframes(props.displayAnalysis?.structured || {})" :key="idx">
          <div class="reframe-card">
            <span class="card-label">ORIGINAL THOUGHT</span>
            <p class="reframe-quote">"{{ reframe.original }}"</p>
          </div>
          <div class="reframe-card highlight-border">
            <span class="card-label">NEW PERSPECTIVE</span>
            <p class="reframe-quote">"{{ reframe.suggested }}"</p>
            <p class="reframe-reason">{{ reframe.reason }}</p>
          </div>
        </div>
      </div>
    </div>

    <div v-else class="insight-card fallback-card">
      <p>No analysis generated for this entry.</p>
      <div class="reframe-card">
        <span class="card-label">YOUR INPUT</span>
        <p>{{ props.viewedSession.llmInput }}</p>
      </div>
    </div>
  </div>
</template>
