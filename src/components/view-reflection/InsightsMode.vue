<script setup lang="ts">
interface Props {
  insightsData: Record<string, any>;
  personalizedInsightsSubtitle: string;
  showInsightsGettingStartedTip: boolean;
  growthSummary: string;
  growthHighlights: Array<{ label: string; text: string }>;
  activeGrowthSteps: string[];
  completedGrowthSteps: string[];
  completedPhraseAdviceItems: Array<Record<string, any>>;
  aggregatedReflectionNotes: Array<Record<string, any>>;
  selectedRecurringPhrase: string;
  recurringPhraseHitCount: number;
  filteredTimelineEntries: Array<Record<string, any>>;
  insightFirstVsLatest: Record<string, any> | null;
  languageShiftDetails: Record<string, any>;
  insightRecurringPhrases: Array<Record<string, any>>;
  selectedRecurringPhraseEntry: Record<string, any> | null;
  longTermInsightsNoteText: string;
  longTermInsightsNoteCharacterCount: number;
  longTermInsightsNoteUpdatedLabel: string;
  insightSnapshotChips: string[];
  formatDateTime: (value: string) => string;
  formatShortDate: (value: string) => string;
  formatEssenceWithHighlights: (value: string) => string;
  formatLongTermTextWithHighlights: (value: string) => string;
  getToneClass: (value: string) => string;
  timelineMatchesSelectedPhrase: (entry: Record<string, any>) => boolean;
  summarizeRecurringPhrase: (value: string) => string;
  isPhraseAdviceCompleted: (value: string) => boolean;
  getPhraseAdvice: (entry: Record<string, any> | null) => Record<string, string>;
  isGrowthStepCompleted: (step: string) => boolean;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: "scroll-to-insights", sectionId: string): void;
  (e: "start-new-session"): void;
  (e: "dismiss-insights-tip"): void;
  (e: "toggle-growth-step", step: string, checked: boolean): void;
  (e: "update-long-term-note", value: string): void;
  (e: "open-reflection", entryId: string): void;
  (e: "toggle-recurring-phrase", phrase: string): void;
  (e: "toggle-phrase-advice", phrase: string, checked: boolean): void;
}>();
</script>

<template>
  <div class="insights-mode-container">
    <header class="analysis-header">
      <div>
        <span class="eyebrow">LONG-TERM INSIGHTS</span>
        <h1 class="serif-title-left">Your patterns over time</h1>
        <p class="timestamp insights-subtitle">{{ props.personalizedInsightsSubtitle }}</p>
        <p class="insights-purpose-helper">Start with "How to grow next," choose one step, and check in after your next reflection.</p>
      </div>
    </header>

    <section class="start-here-strip" aria-label="How to use long-term insights">
      <p class="start-here-title">Appendix: What is on this page</p>
      <p class="start-here-intro">This follows the same order as the layout below. Jump to any section when insights are unlocked.</p>
      <ul class="start-here-list appendix-list">
        <li>
          <button type="button" class="appendix-link-btn" :disabled="!props.insightsData.unlocked" @click="emit('scroll-to-insights', 'insights-section-snapshot')">1. Personal Snapshot</button>
          <span>Fast summary of what matters most right now.</span>
        </li>
        <li>
          <button type="button" class="appendix-link-btn" :disabled="!props.insightsData.unlocked" @click="emit('scroll-to-insights', 'insights-section-grow-next')">2. How To Grow Next</button>
          <span>Choose one practical action step.</span>
        </li>
        <li v-if="props.growthSummary || props.growthHighlights.length">
          <button type="button" class="appendix-link-btn" :disabled="!props.insightsData.unlocked" @click="emit('scroll-to-insights', 'insights-section-growth-change')">3. What Changed Since Your First Reflection</button>
          <span>Review growth evidence from early to recent reflections.</span>
        </li>
        <li>
          <button type="button" class="appendix-link-btn" :disabled="!props.insightsData.unlocked" @click="emit('scroll-to-insights', 'insights-section-notes')">4. Your Reflection Notes</button>
          <span>Write long-term notes and review aggregated reflection notes.</span>
        </li>
        <li>
          <button type="button" class="appendix-link-btn" :disabled="!props.insightsData.unlocked" @click="emit('scroll-to-insights', 'insights-section-timeline')">5. Emotional Timeline</button>
          <span>See shifts across reflections over time.</span>
        </li>
        <li v-if="props.insightFirstVsLatest">
          <button type="button" class="appendix-link-btn" :disabled="!props.insightsData.unlocked" @click="emit('scroll-to-insights', 'insights-section-language')">6. What Changed In Your Language</button>
          <span>Compare first vs latest reflection wording.</span>
        </li>
        <li v-if="props.insightRecurringPhrases.length">
          <button type="button" class="appendix-link-btn" :disabled="!props.insightsData.unlocked" @click="emit('scroll-to-insights', 'insights-section-recurring')">7. What Keeps Showing Up</button>
          <span>Explore repeated phrases and coaching suggestions.</span>
        </li>
      </ul>
      <p class="insights-notes-helper">Use "Your Reflection Notes" to write your own long-term insights note and review yellow notes from each reflection so you can track language, triggers, and wins over time.</p>
    </section>

    <div v-if="!props.insightsData.unlocked" class="insight-card lock-card">
      <span class="card-label">INSIGHTS LOCKED</span>
      <h3>Need {{ props.insightsData.reflectionsNeeded }} more reflection{{ props.insightsData.reflectionsNeeded === 1 ? '' : 's' }} to unlock</h3>
      <p>
        Long-term insights unlock at 3 reflections so trends are meaningful.
        Your progress updates after each new reflection.
      </p>
      <p class="lock-progress-text">{{ `${Math.min(props.insightsData.totalReflections || 0, Math.max(3, (props.insightsData.totalReflections || 0) + (props.insightsData.reflectionsNeeded || 0)))} of ${Math.max(3, (props.insightsData.totalReflections || 0) + (props.insightsData.reflectionsNeeded || 0))} reflections completed` }}</p>
      <div class="progress-pips">
        <span v-for="n in 3" :key="n" class="pip" :class="{ filled: n <= props.insightsData.totalReflections }"></span>
      </div>
      <button type="button" class="btn-begin-reflection lock-primary-cta" @click="emit('start-new-session')">Start next reflection</button>
      <p class="lock-expectation-note">Each new reflection updates your pattern map.</p>
    </div>

    <div v-else class="insights-grid-long">
      <div id="insights-section-snapshot" class="insight-card hero-insight-card">
        <span class="card-label">PERSONAL SNAPSHOT</span>
        <h3 class="hero-insight-title">What matters most right now</h3>
        <p v-if="props.insightsData.overallNarrative" class="insight-narrative" v-html="props.formatEssenceWithHighlights(props.insightsData.overallNarrative)"></p>
        <p class="essence-text" v-html="props.formatEssenceWithHighlights(props.insightsData.trendSummary)"></p>
        <div class="snapshot-chip-list">
          <span v-for="(chip, idx) in props.insightSnapshotChips" :key="`snapshot-chip-${idx}`" class="snapshot-chip">{{ chip }}</span>
        </div>
        <p v-if="props.insightsData.lastUpdatedAt" class="timestamp">Updated: {{ props.formatDateTime(props.insightsData.lastUpdatedAt) }}</p>
      </div>

      <div id="insights-section-grow-next" class="insight-card growth-plan-card">
        <span class="card-label">HOW TO GROW NEXT</span>
        <p class="growth-plan-subtitle">Grounded, specific steps based on your recent reflections:</p>
        <div v-if="props.showInsightsGettingStartedTip" class="insights-start-tip" role="note" aria-live="polite">
          <p>This is your action center. Pick one step and complete it before your next reflection.</p>
          <button type="button" class="insights-start-tip-dismiss" @click="emit('dismiss-insights-tip')">Got it</button>
        </div>
        <ul class="methods-list growth-plan-list">
          <li v-for="(step, idx) in props.activeGrowthSteps" :key="`grounded-step-${idx}`" class="growth-plan-item">
            <label class="growth-check-row">
              <input type="checkbox" :checked="props.isGrowthStepCompleted(step)" @change="emit('toggle-growth-step', step, ($event.target as HTMLInputElement).checked)" />
              <span v-html="props.formatLongTermTextWithHighlights(step)"></span>
            </label>
          </li>
        </ul>
        <p v-if="!props.activeGrowthSteps.length" class="growth-plan-empty-note">You completed these steps. Add a new reflection to unlock fresh next-step coaching.</p>
      </div>

      <div id="insights-section-growth-change" class="insight-card progress-card" v-if="props.growthSummary || props.growthHighlights.length">
        <span class="card-label">WHAT CHANGED SINCE YOUR FIRST REFLECTION</span>
        <p class="growth-summary" v-html="props.formatLongTermTextWithHighlights(props.growthSummary)"></p>
        <ul v-if="props.growthHighlights.length" class="evidence-list growth-list">
          <li v-for="(signal, idx) in props.growthHighlights" :key="`growth-signal-${idx}`">
            <strong>{{ signal.label }}:</strong> <span v-html="props.formatLongTermTextWithHighlights(signal.text)"></span>
          </li>
        </ul>

        <div v-if="props.completedGrowthSteps.length" class="completed-steps-block">
          <h4>Steps You Have Already Taken</h4>
          <ul class="completed-steps-list">
            <li v-for="(step, idx) in props.completedGrowthSteps" :key="`completed-step-${idx}`" v-html="props.formatLongTermTextWithHighlights(step)"></li>
          </ul>
        </div>

        <div v-if="props.completedPhraseAdviceItems.length" class="completed-steps-block">
          <h4>Coaching Suggestions You Completed</h4>
          <ul class="completed-steps-list phrase-advice-completed-list">
            <li v-for="(item, idx) in props.completedPhraseAdviceItems" :key="`completed-phrase-${idx}`">
              <strong>{{ item.summary }}:</strong> {{ item.action }}
            </li>
          </ul>
        </div>
      </div>

      <div id="insights-section-notes" class="insight-card reflection-notes-card notes-workspace-card">
        <span class="card-label">YOUR REFLECTION NOTES</span>
        <p class="timestamp">Use this area to write notes specifically about your long-term trends, patterns, and next focus.</p>
        <textarea class="long-term-note-input" :value="props.longTermInsightsNoteText" placeholder="Write your long-term insights note here..." @input="emit('update-long-term-note', ($event.target as HTMLTextAreaElement).value)"></textarea>
        <p class="long-term-note-meta">{{ props.longTermInsightsNoteCharacterCount }} characters · {{ props.longTermInsightsNoteUpdatedLabel }}</p>

        <p class="timestamp notes-aggregate-subtitle">Notes from each saved reflection:</p>
        <ul v-if="props.aggregatedReflectionNotes.length" class="reflection-note-list">
          <li v-for="note in props.aggregatedReflectionNotes" :key="`note-${note.id}`" class="reflection-note-item">
            <div class="reflection-note-meta">
              <strong>{{ note.label }}</strong>
              <span>{{ props.formatShortDate(note.date) }} · {{ note.mode }}</span>
            </div>
            <p>{{ note.note }}</p>
            <div class="reflection-note-footer">
              <span>{{ note.updatedAt ? `Updated ${props.formatDateTime(note.updatedAt)}` : "No timestamp yet" }}</span>
              <button type="button" class="timeline-open-btn" @click="emit('open-reflection', note.id)">Open this reflection</button>
            </div>
          </li>
        </ul>
        <p v-else class="reflection-note-empty">No sticky notes yet. Add one on any reflection page and it will appear here.</p>
      </div>

      <div id="insights-section-timeline" class="insight-card timeline-card">
        <span class="card-label">EMOTIONAL TIMELINE</span>
        <p v-if="props.selectedRecurringPhrase" class="timestamp">
          Filtering by phrase: "{{ props.selectedRecurringPhrase }}" ({{ props.recurringPhraseHitCount }} reflection{{ props.recurringPhraseHitCount === 1 ? '' : 's' }})
        </p>
        <div class="timeline-list">
          <div v-for="(entry, idx) in props.filteredTimelineEntries" :key="entry.id" class="timeline-row" :class="[props.getToneClass(entry.dominantEmotion), { 'is-phrase-match': props.timelineMatchesSelectedPhrase(entry) }]">
            <div class="timeline-marker" aria-hidden="true">
              <span class="timeline-dot"></span>
              <span v-if="idx !== props.filteredTimelineEntries.length - 1" class="timeline-line"></span>
            </div>
            <div class="timeline-content">
              <div class="timeline-date">{{ props.formatShortDate(entry.date) }}</div>
              <div class="timeline-body">
                <h4>{{ entry.dominantEmotion }}</h4>
                <p v-html="props.formatLongTermTextWithHighlights(entry.summary)"></p>
              </div>
              <button type="button" class="timeline-open-btn" @click="emit('open-reflection', entry.id)">Open this reflection</button>
            </div>
          </div>
        </div>
      </div>

      <div id="insights-section-language" v-if="props.insightFirstVsLatest" class="insight-card comparison-card">
        <span class="card-label">WHAT CHANGED IN YOUR LANGUAGE</span>
        <div class="comparison-grid">
          <div class="reframe-card">
            <span class="card-label">FIRST REFLECTION</span>
            <p class="reframe-quote">"{{ props.insightFirstVsLatest.firstQuote }}"</p>
          </div>
          <div class="reframe-card highlight-border">
            <span class="card-label">LATEST REFLECTION</span>
            <p class="reframe-quote">"{{ props.insightFirstVsLatest.latestQuote }}"</p>
          </div>
        </div>
        <p class="trend-note">{{ props.insightFirstVsLatest.shiftSummary }}</p>
        <div class="language-shift-detail-grid">
          <div class="language-shift-panel">
            <h4>What is similar</h4>
            <ul>
              <li v-for="(item, idx) in props.languageShiftDetails.similarities" :key="`lang-sim-${idx}`" v-html="props.formatLongTermTextWithHighlights(item)"></li>
            </ul>
          </div>
          <div class="language-shift-panel">
            <h4>What is different</h4>
            <ul>
              <li v-for="(item, idx) in props.languageShiftDetails.differences" :key="`lang-diff-${idx}`" v-html="props.formatLongTermTextWithHighlights(item)"></li>
            </ul>
          </div>
        </div>
        <p class="language-shift-meaning" v-html="props.formatLongTermTextWithHighlights(props.languageShiftDetails.meaning)"></p>
      </div>

      <div id="insights-section-recurring" v-if="props.insightRecurringPhrases.length" class="insight-card recurring-phrase-card">
        <span class="card-label">WHAT KEEPS SHOWING UP</span>
        <div class="phrase-section-layout">
          <div class="phrase-list upgraded-phrase-list">
            <button type="button" v-for="(entry, idx) in props.insightRecurringPhrases" :key="`phrase-${idx}`" class="phrase-item" :class="{ active: props.selectedRecurringPhrase === entry.phrase }" @click="emit('toggle-recurring-phrase', entry.phrase)">
              <div class="phrase-status-column">
                <span class="phrase-status-badge" :class="{ done: props.isPhraseAdviceCompleted(entry.phrase) }">
                  {{ props.isPhraseAdviceCompleted(entry.phrase) ? "Done" : "To do" }}
                </span>
              </div>
              <div class="phrase-main-copy">
                <div class="metric-meta">
                  <strong>{{ props.summarizeRecurringPhrase(entry.phrase) }}</strong>
                </div>
                <p class="phrase-subtext">Tap to get tailored next-step advice</p>
              </div>
            </button>
          </div>
          <aside class="phrase-advice-panel" :class="{ active: Boolean(props.selectedRecurringPhrase) }">
            <p class="phrase-advice-kicker">Coach Suggestion</p>
            <h4>{{ props.getPhraseAdvice(props.selectedRecurringPhraseEntry).title }}</h4>
            <p>{{ props.getPhraseAdvice(props.selectedRecurringPhraseEntry).body }}</p>
            <p class="phrase-advice-action">{{ props.getPhraseAdvice(props.selectedRecurringPhraseEntry).action }}</p>
            <label class="phrase-complete-row" :class="{ disabled: !props.selectedRecurringPhrase }">
              <input type="checkbox" :disabled="!props.selectedRecurringPhrase" :checked="props.selectedRecurringPhrase && props.isPhraseAdviceCompleted(props.selectedRecurringPhrase)" @change="emit('toggle-phrase-advice', props.selectedRecurringPhrase, ($event.target as HTMLInputElement).checked)" />
              <span>I completed this coaching suggestion</span>
            </label>
          </aside>
        </div>
      </div>
    </div>
  </div>
</template>
