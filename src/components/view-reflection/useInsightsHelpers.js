import { computed, onBeforeUnmount, onMounted, ref, unref, watch } from "vue";

const INSIGHTS_TIP_DISMISSED_KEY = "reframe:insights-start-tip-dismissed";
const GROWTH_TOAST_MESSAGES = [
  "Nice work. You just made your reflection real with action.",
  "Momentum unlocked. Small steps are how rewiring happens.",
  "Strong move. You are practicing the change you want.",
  "That counts. Progress is built one grounded step at a time.",
  "Proud of this follow-through. You are showing up for yourself.",
];

function dedupeBy(items = [], keyBuilder = () => "") {
  const seen = new Set();
  return items.filter((item) => {
    const key = String(keyBuilder(item) || "").trim().toLowerCase();
    if (!key || seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function toTitleCase(value = "") {
  return String(value || "")
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

function extractMeaningfulKeywords(text = "", limit = 8) {
  const stopWords = new Set([
    "about", "after", "again", "almost", "also", "always", "because", "being", "could", "every", "feels", "first", "from", "have", "into", "just", "kind", "like", "more", "most", "much", "only", "other", "really", "should", "still", "that", "them", "then", "there", "these", "they", "this", "those", "through", "today", "very", "want", "were", "what", "when", "where", "which", "while", "with", "would", "your", "you", "been", "feel", "feeling", "thought", "thoughts", "reflection",
  ]);

  const words = String(text || "")
    .toLowerCase()
    .replace(/[^a-z\s]/g, " ")
    .split(/\s+/)
    .filter((word) => word.length >= 4 && !stopWords.has(word));

  return dedupeBy(words, (word) => word).slice(0, limit);
}

function buildLanguageShiftMeaning(similarities = [], differences = [], overlapCount = 0, recentUniqueCount = 0) {
  if (overlapCount >= 2 && recentUniqueCount >= 2) {
    return "This usually means your core concern is stable, but your reflection style is maturing into clearer and more intentional self-language.";
  }
  if (differences.length > similarities.length) {
    return "This suggests you are actively reframing the problem and testing newer mental models, which is a strong growth signal.";
  }
  return "This suggests emotional continuity with gradual cognitive growth: you are holding the same themes with more clarity and steadiness.";
}

function buildStablePhraseSeed(value = "") {
  let hash = 0;
  for (const char of String(value || "")) {
    hash = ((hash << 5) - hash + char.charCodeAt(0)) | 0;
  }
  return Math.abs(hash);
}

function extractPhraseFocusWord(value = "") {
  const words = String(value || "")
    .split(/\s+/)
    .map((word) => word.replace(/[^a-z]/g, ""))
    .filter((word) => word.length >= 4);

  if (!words.length) return "this";
  return words.sort((a, b) => b.length - a.length)[0];
}

function categorizeRecurringPhrase(value = "") {
  const text = String(value || "");
  if (/(should|must|have to|need to|not enough|behind|failing|failure|perfect|never good)/.test(text)) return "self-pressure";
  if (/(can't|cannot|stuck|hopeless|pointless|nothing works|give up|no way)/.test(text)) return "helplessness";
  if (/(worry|anxious|what if|uncertain|unknown|afraid|panic|nervous)/.test(text)) return "anxiety";
  if (/(too much|overwhelmed|exhausted|drained|burned|burnt|tired|no energy)/.test(text)) return "overload";
  if (/(they|them|family|friend|partner|boss|team|people think|judge)/.test(text)) return "relationships";
  return "default";
}

function buildCategoryAdvice(category = "default", quoteText = "", focusWord = "this", seed = 0) {
  const quote = quoteText || "This thought";
  const adviceByCategory = {
    "self-pressure": [
      {
        body: `Your recurring quote is "${quote}". It reads like a performance rule, where ${focusWord} has to be perfect to count.`,
        action: `Try: "I can move ${focusWord} forward with one imperfect step." Then complete a 10-minute version now.`,
      },
      {
        body: `You often repeat "${quote}". That phrasing adds pressure and shrinks your sense of progress.`,
        action: `Replace it with a process sentence: "Today I only need one concrete action on ${focusWord}." Do that action before stopping.`,
      },
    ],
    helplessness: [
      {
        body: `The quote "${quote}" sounds like shutdown mode. Your mind is bracing for disappointment before testing options.`,
        action: `Write: "One part of ${focusWord} I can influence is..." and finish that exact action today.`,
      },
      {
        body: `"${quote}" signals that control feels far away right now.`,
        action: `Make a tiny agency list for ${focusWord} with 2 items and do item one immediately.`,
      },
    ],
    anxiety: [
      {
        body: `Your recurring quote "${quote}" points to anticipatory worry around ${focusWord}.`,
        action: `Split a note into "known facts" and "future guesses" for ${focusWord}, then act on one fact-based next step.`,
      },
      {
        body: `"${quote}" suggests your brain is over-forecasting risk.`,
        action: `Use a 5-minute uncertainty reset: name worst case, likely case, and first helpful move for ${focusWord}.`,
      },
    ],
    overload: [
      {
        body: `The line "${quote}" sounds like overload. When everything feels urgent, clear thinking gets crowded out.`,
        action: `Choose only 3 priorities tied to ${focusWord}, pick one minimum step, and finish just that first.`,
      },
      {
        body: `"${quote}" is an overload signal, not a personal failure signal.`,
        action: `Run a triage pass: keep, delay, delegate. Then take one keep-task action for ${focusWord} right away.`,
      },
    ],
    relationships: [
      {
        body: `You repeat "${quote}", which sounds tied to interpersonal tension around ${focusWord}.`,
        action: `Draft one boundary sentence: "I can do X by time Y, and I cannot do Z today." Rehearse it once before your next interaction.`,
      },
      {
        body: `"${quote}" suggests social pressure may be driving your stress loop.`,
        action: `Write one direct request connected to ${focusWord} and send it in one concise message.`,
      },
    ],
    default: [
      {
        body: `The quote "${quote}" marks a repeated thought pivot in your reflections.`,
        action: `Use it as a cue: when this line appears, pause and write one grounded fact about ${focusWord}.`,
      },
      {
        body: `"${quote}" appears to be one of your recurring trigger phrases.`,
        action: `Create a replacement line for ${focusWord} and read it once out loud each time this thought returns.`,
      },
    ],
  };

  const options = adviceByCategory[category] || adviceByCategory.default;
  return options[seed % options.length];
}

function escapeHtml(value = "") {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function formatQuoteForDisplay(value = "") {
  const cleaned = String(value || "")
    .replace(/[\r\n]+/g, " ")
    .replace(/\s+/g, " ")
    .replace(/^['"]+|['"]+$/g, "")
    .trim();

  if (!cleaned) return "";
  const normalizedI = cleaned.replace(/\bi\b/g, "I");
  return normalizedI.charAt(0).toUpperCase() + normalizedI.slice(1);
}

function buildEssenceSnippet(value = "") {
  const cleaned = String(value || "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").replace(/^"|"$/g, "").trim();
  if (!cleaned) return "No reflection essence available yet.";
  if (cleaned.length <= 130) return cleaned;
  return `${cleaned.slice(0, 127).trim()}...`;
}

export function useInsightsHelpers(options) {
  const {
    longTermInsights,
    userFirstName,
    longTermInsightsNote,
    longTermInsightsNoteUpdatedAt,
    showInsightsMode,
    formatDateTime,
  } = options;

  const hasDismissedInsightsStartTip = ref(false);
  const selectedRecurringPhrase = ref("");
  const completedGrowthStepMap = ref({});
  const retiredGrowthStepMap = ref({});
  const completedPhraseAdviceMap = ref({});
  const showGrowthToast = ref(false);
  const growthToastMessage = ref("");
  let growthToastTimer = null;

  const insightsData = computed(() => {
    const fallback = {
      unlocked: false,
      totalReflections: 0,
      reflectionsNeeded: 3,
      topEmotions: [],
      topPatterns: [],
      timeline: [],
      dominantModes: [],
      trendSummary: "Add more reflections to identify trend shifts over time.",
      methods: [],
    };
    const current = unref(longTermInsights);
    return current && typeof current === "object" ? current : fallback;
  });

  const sessionInsightsCtaLabel = computed(() => {
    if (insightsData.value.unlocked) return "Review progress over time";
    const needed = Math.max(0, Number(insightsData.value.reflectionsNeeded || 0));
    return `Unlock long-term insights in ${needed} reflection${needed === 1 ? "" : "s"}`;
  });

  const insightRecurringPhrases = computed(() => {
    const items = Array.isArray(insightsData.value.recurringPhrases) ? insightsData.value.recurringPhrases : [];
    return items.slice(0, 5);
  });

  const selectedRecurringPhraseEntry = computed(() => {
    const selected = String(selectedRecurringPhrase.value || "").trim().toLowerCase();
    if (!selected) return null;
    return insightRecurringPhrases.value.find((entry) => String(entry?.phrase || "").trim().toLowerCase() === selected) || null;
  });

  const filteredTimelineEntries = computed(() => {
    const timeline = Array.isArray(insightsData.value.timeline) ? insightsData.value.timeline : [];
    const phrase = String(selectedRecurringPhrase.value || "").trim().toLowerCase();
    if (!phrase) return timeline;
    return timeline.filter((entry) => {
      const summary = String(entry?.summary || "").toLowerCase();
      const sourceText = String(entry?.sourceText || "").toLowerCase();
      return summary.includes(phrase) || sourceText.includes(phrase);
    });
  });

  const recurringPhraseHitCount = computed(() => {
    const phrase = String(selectedRecurringPhrase.value || "").trim();
    if (!phrase) return 0;
    return filteredTimelineEntries.value.length;
  });

  const insightFirstVsLatest = computed(() => {
    const value = insightsData.value.firstVsLatest;
    return value && typeof value === "object" ? value : null;
  });

  const topEmotionName = computed(() => {
    const first = Array.isArray(insightsData.value.topEmotions) ? insightsData.value.topEmotions[0] : null;
    return first?.name || "";
  });

  const topPatternName = computed(() => {
    const first = Array.isArray(insightsData.value.topPatterns) ? insightsData.value.topPatterns[0] : null;
    return first?.name || "";
  });

  const personalizedInsightsSubtitle = computed(() => {
    const name = String(unref(userFirstName) || "").trim();
    if (!name) return "This page helps you spot emotional patterns over time and pick one concrete action for this week.";
    return `${name}, this page helps you spot emotional patterns over time and pick one concrete action for this week.`;
  });

  const showInsightsGettingStartedTip = computed(() => {
    return Boolean(unref(showInsightsMode)) && insightsData.value.unlocked && !hasDismissedInsightsStartTip.value;
  });

  const insightSnapshotChips = computed(() => {
    const chips = [`${insightsData.value.totalReflections || 0} reflections analyzed`];
    if (topEmotionName.value) chips.push(`Most frequent emotion: ${topEmotionName.value}`);
    if (topPatternName.value) chips.push(`Main pattern: ${topPatternName.value}`);
    return chips;
  });

  const timelineEntries = computed(() => {
    return Array.isArray(insightsData.value.timeline) ? insightsData.value.timeline : [];
  });

  const aggregatedReflectionNotes = computed(() => {
    return Array.isArray(insightsData.value.reflectionNotes) ? insightsData.value.reflectionNotes : [];
  });

  const longTermInsightsNoteText = computed(() => String(unref(longTermInsightsNote) || ""));
  const longTermInsightsNoteCharacterCount = computed(() => longTermInsightsNoteText.value.length);
  const longTermInsightsNoteUpdatedLabel = computed(() => {
    const updatedAt = unref(longTermInsightsNoteUpdatedAt);
    if (!updatedAt) return "Not saved yet";
    return `Last updated ${formatDateTime(updatedAt)}`;
  });

  const firstTimelineEntry = computed(() => timelineEntries.value[0] || null);
  const latestTimelineEntry = computed(() => timelineEntries.value[timelineEntries.value.length - 1] || null);

  const growthSummary = computed(() => {
    const firstEmotion = String(firstTimelineEntry.value?.dominantEmotion || "").trim();
    const latestEmotion = String(latestTimelineEntry.value?.dominantEmotion || "").trim();

    if (firstEmotion && latestEmotion && firstEmotion.toLowerCase() !== latestEmotion.toLowerCase()) {
      return `Emotionally, your reflections shift from ${firstEmotion} early on toward ${latestEmotion} more recently.`;
    }
    if (firstEmotion && latestEmotion) {
      return `Your emotional thread stays centered on ${latestEmotion}, but your reflections show clearer self-awareness over time.`;
    }
    return insightFirstVsLatest.value?.shiftSummary || "Your reflections show gradual growth from the beginning entries to your most recent ones.";
  });

  const growthHighlights = computed(() => {
    const beginningEssence = buildEssenceSnippet(insightFirstVsLatest.value?.firstQuote || firstTimelineEntry.value?.summary || "");
    const recentEssence = buildEssenceSnippet(insightFirstVsLatest.value?.latestQuote || latestTimelineEntry.value?.summary || "");
    const items = [
      { label: "Beginning essence", text: beginningEssence },
      { label: "Recent essence", text: recentEssence },
    ];
    return items.filter((item) => item.text && item.text !== "No reflection essence available yet.").slice(0, 2);
  });

  const groundedNextSteps = computed(() => {
    const steps = [];
    const methods = Array.isArray(insightsData.value.methods) ? insightsData.value.methods : [];
    for (const method of methods) {
      if (steps.length >= 3) break;
      if (method) steps.push(method);
    }

    const recurring = Array.isArray(insightsData.value.recurringPhrases) ? insightsData.value.recurringPhrases[0] : null;
    if (recurring?.phrase && steps.length < 4) {
      steps.push(`When you notice "${recurring.phrase}", pause and rewrite it as one kinder, more flexible sentence.`);
    }

    if (topPatternName.value && steps.length < 4) {
      steps.push(`When "${topPatternName.value}" appears, write one concrete fact that challenges the thought spiral.`);
    }

    return dedupeBy(steps, (item) => item).slice(0, 4);
  });

  function getGrowthStepKey(step = "") {
    return String(step || "").trim().toLowerCase();
  }

  function getRecurringPhraseKey(phrase = "") {
    return String(phrase || "").trim().toLowerCase();
  }

  const activeGrowthSteps = computed(() => {
    return groundedNextSteps.value.filter((step) => !retiredGrowthStepMap.value[getGrowthStepKey(step)]);
  });

  function isGrowthStepCompleted(step = "") {
    return Boolean(completedGrowthStepMap.value[getGrowthStepKey(step)]);
  }

  const completedGrowthSteps = computed(() => {
    return groundedNextSteps.value.filter((step) => isGrowthStepCompleted(step));
  });

  const completedPhraseAdviceItems = computed(() => {
    return Object.values(completedPhraseAdviceMap.value || {})
      .filter((item) => item && item.phrase && item.action)
      .sort((a, b) => new Date(b.completedAt || 0).getTime() - new Date(a.completedAt || 0).getTime())
      .slice(0, 8);
  });

  const languageShiftDetails = computed(() => {
    const firstQuote = String(insightFirstVsLatest.value?.firstQuote || firstTimelineEntry.value?.summary || "").trim();
    const latestQuote = String(insightFirstVsLatest.value?.latestQuote || latestTimelineEntry.value?.summary || "").trim();

    if (!firstQuote && !latestQuote) {
      return {
        similarities: [],
        differences: [],
        meaning: "Add a few more reflections to unlock a deeper language-shift explanation.",
      };
    }

    const firstKeywords = extractMeaningfulKeywords(firstQuote, 8);
    const latestKeywords = extractMeaningfulKeywords(latestQuote, 8);
    const overlap = firstKeywords.filter((word) => latestKeywords.includes(word)).slice(0, 3);
    const firstUnique = firstKeywords.filter((word) => !latestKeywords.includes(word)).slice(0, 3);
    const latestUnique = latestKeywords.filter((word) => !firstKeywords.includes(word)).slice(0, 3);

    const similarities = [];
    if (overlap.length) {
      similarities.push(`Both reflections keep returning to ${overlap.map((word) => `\"${toTitleCase(word)}\"`).join(", ")}.`);
    }
    if (firstTimelineEntry.value?.dominantEmotion && latestTimelineEntry.value?.dominantEmotion && String(firstTimelineEntry.value.dominantEmotion).toLowerCase() === String(latestTimelineEntry.value.dominantEmotion).toLowerCase()) {
      similarities.push(`Your core emotional tone stays centered on ${toTitleCase(firstTimelineEntry.value.dominantEmotion)}.`);
    }
    if (!similarities.length) {
      similarities.push("Both entries show a consistent desire to understand what you are feeling and move forward constructively.");
    }

    const differences = [];
    if (firstUnique.length) {
      differences.push(`Early language emphasizes ${firstUnique.map((word) => `\"${toTitleCase(word)}\"`).join(", ")}.`);
    }
    if (latestUnique.length) {
      differences.push(`Recent language emphasizes ${latestUnique.map((word) => `\"${toTitleCase(word)}\"`).join(", ")}.`);
    }
    if (firstTimelineEntry.value?.dominantEmotion && latestTimelineEntry.value?.dominantEmotion && String(firstTimelineEntry.value.dominantEmotion).toLowerCase() !== String(latestTimelineEntry.value.dominantEmotion).toLowerCase()) {
      differences.push(`Your emotional framing shifts from ${toTitleCase(firstTimelineEntry.value.dominantEmotion)} to ${toTitleCase(latestTimelineEntry.value.dominantEmotion)}.`);
    }
    if (!differences.length) {
      differences.push("The wording is becoming more specific and action-oriented, even when the topic stays similar.");
    }

    return {
      similarities: similarities.slice(0, 3),
      differences: differences.slice(0, 3),
      meaning: buildLanguageShiftMeaning(similarities, differences, overlap.length, latestUnique.length),
    };
  });

  function summarizeRecurringPhrase(phrase = "") {
    const normalized = String(phrase || "").toLowerCase();
    const focusWord = toTitleCase(extractPhraseFocusWord(normalized));
    const category = categorizeRecurringPhrase(normalized);
    const summaryByCategory = {
      "self-pressure": `High pressure around ${focusWord}`,
      helplessness: `Feeling stuck with ${focusWord}`,
      anxiety: `Worry loop about ${focusWord}`,
      overload: `Overload signals around ${focusWord}`,
      relationships: `Relationship stress tied to ${focusWord}`,
      default: `Recurring thought tied to ${focusWord}`,
    };
    return summaryByCategory[category] || summaryByCategory.default;
  }

  function isPhraseAdviceCompleted(phrase = "") {
    const key = getRecurringPhraseKey(phrase);
    if (!key) return false;
    return Boolean(completedPhraseAdviceMap.value[key]);
  }

  function showGrowthCelebration(step = "") {
    const totalCompleted = Object.values(completedGrowthStepMap.value).filter(Boolean).length;
    const seed = buildStablePhraseSeed(`${step}::${totalCompleted}`);
    growthToastMessage.value = GROWTH_TOAST_MESSAGES[seed % GROWTH_TOAST_MESSAGES.length];
    showGrowthToast.value = true;

    if (growthToastTimer) clearTimeout(growthToastTimer);
    growthToastTimer = setTimeout(() => {
      showGrowthToast.value = false;
      growthToastTimer = null;
    }, 2200);
  }

  function toggleGrowthStepCompletion(step = "", checked = false) {
    const key = getGrowthStepKey(step);
    if (!key) return;

    completedGrowthStepMap.value = {
      ...completedGrowthStepMap.value,
      [key]: Boolean(checked),
    };

    if (!checked) return;

    retiredGrowthStepMap.value = {
      ...retiredGrowthStepMap.value,
      [key]: true,
    };

    showGrowthCelebration(step);
  }

  function getPhraseAdvice(entry = null) {
    const phrase = String(entry?.phrase || selectedRecurringPhrase.value || "").trim();
    if (!phrase) {
      return {
        title: "Pick a phrase",
        body: "Select a recurring phrase to see an actionable coaching suggestion.",
        action: "After selecting one, write a kinder alternative sentence and one next action.",
      };
    }

    const normalized = phrase.toLowerCase();
    const seed = buildStablePhraseSeed(normalized);
    const focusWord = extractPhraseFocusWord(normalized);
    const category = categorizeRecurringPhrase(normalized);
    const quoteText = formatQuoteForDisplay(phrase);
    const categoryAdvice = buildCategoryAdvice(category, quoteText, focusWord, seed);
    const summaryText = summarizeRecurringPhrase(phrase);

    const titleVariants = [
      `When this keeps showing up: ${summaryText}`,
      `Coaching focus: ${summaryText}`,
      `Reframe plan: ${summaryText}`,
    ];

    return {
      title: titleVariants[seed % titleVariants.length],
      body: categoryAdvice.body,
      action: categoryAdvice.action,
    };
  }

  function togglePhraseAdviceCompletion(phrase = "", checked = false) {
    const normalizedPhrase = String(phrase || "").trim();
    const key = getRecurringPhraseKey(normalizedPhrase);
    if (!key) return;

    if (!checked) {
      const next = { ...completedPhraseAdviceMap.value };
      delete next[key];
      completedPhraseAdviceMap.value = next;
      return;
    }

    const entry = selectedRecurringPhraseEntry.value && getRecurringPhraseKey(selectedRecurringPhraseEntry.value?.phrase) === key
      ? selectedRecurringPhraseEntry.value
      : { phrase: normalizedPhrase };
    const advice = getPhraseAdvice(entry);

    completedPhraseAdviceMap.value = {
      ...completedPhraseAdviceMap.value,
      [key]: {
        phrase: normalizedPhrase,
        summary: summarizeRecurringPhrase(normalizedPhrase),
        action: String(advice?.action || "").trim() || "Completed recurring phrase coaching suggestion.",
        completedAt: new Date().toISOString(),
      },
    };

    showGrowthCelebration(`phrase:${normalizedPhrase}`);
  }

  watch(
    groundedNextSteps,
    (steps) => {
      const allowed = new Set((steps || []).map((step) => getGrowthStepKey(step)));
      const nextState = {};
      Object.keys(completedGrowthStepMap.value || {}).forEach((key) => {
        if (allowed.has(key)) nextState[key] = Boolean(completedGrowthStepMap.value[key]);
      });
      completedGrowthStepMap.value = nextState;

      const nextRetiredState = {};
      Object.keys(retiredGrowthStepMap.value || {}).forEach((key) => {
        if (allowed.has(key)) nextRetiredState[key] = true;
      });
      retiredGrowthStepMap.value = nextRetiredState;
    },
    { immediate: true }
  );

  function toggleRecurringPhrase(phrase = "") {
    const normalized = String(phrase || "").trim();
    if (!normalized) return;
    selectedRecurringPhrase.value = selectedRecurringPhrase.value === normalized ? "" : normalized;
  }

  function dismissInsightsGettingStartedTip() {
    hasDismissedInsightsStartTip.value = true;
    if (typeof window !== "undefined") {
      window.localStorage.setItem(INSIGHTS_TIP_DISMISSED_KEY, "1");
    }
  }

  onMounted(() => {
    if (typeof window === "undefined") return;
    hasDismissedInsightsStartTip.value = window.localStorage.getItem(INSIGHTS_TIP_DISMISSED_KEY) === "1";
  });

  onBeforeUnmount(() => {
    if (growthToastTimer) {
      clearTimeout(growthToastTimer);
      growthToastTimer = null;
    }
  });

  function getToneClass(emotion = "") {
    const value = String(emotion || "").toLowerCase();
    if (/(calm|hope|relief|grateful|grounded)/.test(value)) return "tone-positive";
    if (/(stressed|anxious|overwhelmed|sad|confused|frustrated|tense)/.test(value)) return "tone-heavy";
    return "tone-neutral";
  }

  function timelineMatchesSelectedPhrase(entry = {}) {
    const phrase = String(selectedRecurringPhrase.value || "").trim().toLowerCase();
    if (!phrase) return false;
    const summary = String(entry?.summary || "").toLowerCase();
    const sourceText = String(entry?.sourceText || "").toLowerCase();
    return summary.includes(phrase) || sourceText.includes(phrase);
  }

  function formatEssenceWithHighlights(value = "") {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    if (!text) return "";

    const stopWords = new Set([
      "about", "after", "again", "against", "because", "being", "between", "could", "doing", "feels", "first", "from", "have", "into", "just", "like", "more", "most", "only", "other", "over", "really", "seems", "should", "still", "their", "there", "these", "they", "this", "those", "through", "today", "very", "with", "your", "you", "that", "what", "when", "where", "while", "want", "much", "into", "than", "then", "also", "feel", "feeling", "thought", "thoughts", "reflection",
    ]);

    const candidates = text
      .split(/\s+/)
      .map((part) => part.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, ""))
      .map((part) => part.toLowerCase())
      .filter((part) => part.length >= 5 && !stopWords.has(part));

    const keywords = [];
    for (const word of candidates) {
      if (!keywords.includes(word)) keywords.push(word);
      if (keywords.length >= 4) break;
    }

    if (!keywords.length) return escapeHtml(text);

    return text
      .split(/\s+/)
      .map((part) => {
        const clean = part.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "").toLowerCase();
        const escaped = escapeHtml(part);
        return keywords.includes(clean) ? `<strong>${escaped}</strong>` : escaped;
      })
      .join(" ");
  }

  function getLongTermHighlightKeywords(text = "") {
    const source = String(text || "").replace(/\s+/g, " ").trim();
    if (!source) return [];

    const extracted = source
      .split(/\s+/)
      .map((part) => part.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "").toLowerCase())
      .filter((part) => part.length >= 6)
      .slice(0, 3);

    const contextWords = [
      String(topEmotionName.value || "").toLowerCase(),
      String(topPatternName.value || "").toLowerCase(),
      ...String(selectedRecurringPhrase.value || "").toLowerCase().split(/\s+/),
      "emotion",
      "shift",
      "grounded",
      "growth",
      "reframe",
    ]
      .map((word) => word.replace(/[^a-z]/g, "").trim())
      .filter((word) => word.length >= 4);

    return dedupeBy([...contextWords, ...extracted], (item) => item).slice(0, 10);
  }

  function formatLongTermTextWithHighlights(value = "") {
    const text = String(value || "").replace(/\s+/g, " ").trim();
    if (!text) return "";
    const keywords = getLongTermHighlightKeywords(text);
    if (!keywords.length) return escapeHtml(text);

    return text
      .split(/\s+/)
      .map((part) => {
        const clean = part.replace(/^[^A-Za-z]+|[^A-Za-z]+$/g, "").toLowerCase();
        const escaped = escapeHtml(part);
        return keywords.includes(clean) ? `<strong>${escaped}</strong>` : escaped;
      })
      .join(" ");
  }

  return {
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
  };
}
