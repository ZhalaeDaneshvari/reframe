<script setup>
import { onMounted, ref } from "vue";
import WebLlmChatEngine from "../lib/WebLlmChatEngine";

const status = ref("");
const progressText = ref("");
const isEngineReady = ref(false);
const activeModelId = ref("");

const MAX_REFLECTIONS_FOR_INSIGHTS = 6;
const MAX_CHARS_PER_REFLECTION = 850;
const SINGLE_TOTAL_BUDGET_MS = 15000;
const SINGLE_ANALYSIS_TIMEOUT_MS = 12000;
const SINGLE_REPAIR_MIN_WINDOW_MS = 2500;
const SINGLE_ANALYSIS_MAX_TOKENS = 300;
const SINGLE_REPAIR_MAX_TOKENS = 220;
const ENGINE_READY_GRACE_MS = 700;
const HYBRID_ITEMS_PER_CATEGORY = 3;
const ENABLE_BACKGROUND_MODEL_WARMUP = false;
const HYBRID_LLM_INIT_GRACE_MS = 2800;
const HYBRID_LLM_RESPONSE_TIMEOUT_MS = 7000;
const HYBRID_MIN_VISIBLE_LOADING_MS = 1200;
const LONG_TERM_LLM_TIMEOUT_MS = 9000;

const MODE_PROFILES = {
  stress: {
    summaryCue: "pressure and overloaded expectations",
    defaultEmotions: ["stressed", "tense", "self-critical"],
    templates: [
      {
        name: "Pressure from too many demands",
        description: "Multiple obligations are pulling your attention at the same time.",
        regex: /stress|pressure|deadline|behind|too much|overloaded|swamped/i,
        suggested: "I can choose one priority for now and let the rest wait.",
        reason: "Narrowing scope lowers pressure and restores control.",
        step: "List the top 3 tasks, then commit to only the first one for 15 minutes.",
      },
      {
        name: "Obligation-heavy self-talk",
        description: "Your language leans on should/must/have to, which raises internal pressure.",
        regex: /should|must|have to|supposed to|need to/i,
        suggested: "I could start with one manageable action.",
        reason: "Shifting from obligation to choice increases agency.",
        step: "Rewrite one 'I should' sentence as 'I could'.",
      },
      {
        name: "All-at-once thinking",
        description: "Everything feels urgent at once rather than sequenced.",
        regex: /everything|all at once|no time|can't keep up|never enough/i,
        suggested: "I do not have to solve everything in one pass.",
        reason: "Sequencing tasks reduces cognitive overload.",
        step: "Pick one thing to postpone intentionally and write that decision down.",
      },
    ],
    fallbackSteps: [
      "Take one slow breath cycle and label the next tiny action.",
      "Set a 10-minute timer and work only until it ends.",
      "End by noting one thing you completed.",
    ],
  },
  anxiety: {
    summaryCue: "future-focused worry and uncertainty",
    defaultEmotions: ["anxious", "worried", "tense"],
    templates: [
      {
        name: "Future-focused worry loop",
        description: "Your attention is pulled toward what might go wrong next.",
        regex: /what if|worried|anxious|afraid|nervous|uncertain/i,
        suggested: "Right now I can focus on the next concrete step.",
        reason: "Present-focus reduces spiraling uncertainty.",
        step: "Write one concrete action you can do in the next 10 minutes.",
      },
      {
        name: "Threat amplification",
        description: "Possible problems feel certain and immediate.",
        regex: /catastrophe|disaster|ruin|terrible|worst/i,
        suggested: "A difficult outcome is possible, but not guaranteed.",
        reason: "Probability-based thinking softens catastrophic certainty.",
        step: "List one feared outcome and one more likely neutral outcome.",
      },
      {
        name: "Reassurance-seeking tension",
        description: "You seem to be searching for certainty before acting.",
        regex: /need certainty|can't decide|keep checking|reassure|confirm/i,
        suggested: "I can act with partial certainty and adjust later.",
        reason: "Flexible action prevents paralysis from uncertainty.",
        step: "Decide one small action now without re-checking.",
      },
    ],
    fallbackSteps: [
      "Name five things you can see, then continue.",
      "Do one grounding breath and relax your shoulders.",
      "Finish one tiny action before evaluating feelings again.",
    ],
  },
  overwhelmed: {
    summaryCue: "mental overload and reduced processing bandwidth",
    defaultEmotions: ["overwhelmed", "drained", "pressured"],
    templates: [
      {
        name: "Cognitive overload",
        description: "There is more incoming demand than available capacity.",
        regex: /overwhelmed|too much|can't keep up|drowning|swamped|buried/i,
        suggested: "I can reduce load by handling one small piece at a time.",
        reason: "Load reduction restores clarity faster than pushing harder.",
        step: "Brain-dump everything, then circle one item to do first.",
      },
      {
        name: "Task saturation",
        description: "Too many open loops are competing for attention.",
        regex: /too many|everything|so much|all over the place|scattered/i,
        suggested: "I can close one loop before opening another.",
        reason: "Closing loops lowers background cognitive strain.",
        step: "Close one easy loop completely before starting anything new.",
      },
      {
        name: "Low bandwidth decision fatigue",
        description: "Decision-making effort itself is becoming exhausting.",
        regex: /can't decide|exhausted|drained|mentally tired|no energy/i,
        suggested: "Simple defaults can carry me when energy is low.",
        reason: "Reducing decisions conserves limited mental energy.",
        step: "Choose one default next step and follow it without debating.",
      },
    ],
    fallbackSteps: [
      "Pause for 60 seconds before choosing the next task.",
      "Ask: what can wait until tomorrow, then defer one item.",
      "Keep only one tab/task open for the next 15 minutes.",
    ],
  },
  sadness: {
    summaryCue: "heaviness, discouragement, and low activation",
    defaultEmotions: ["sad", "discouraged", "tired"],
    templates: [
      {
        name: "Emotional heaviness",
        description: "Your wording suggests low emotional energy and weight.",
        regex: /sad|down|empty|heavy|hopeless|low/i,
        suggested: "This feeling is hard, and I can still take one gentle step.",
        reason: "Validation plus action supports recovery better than self-criticism.",
        step: "Pick one low-effort self-support action and do it now.",
      },
      {
        name: "Negative self-appraisal",
        description: "You may be interpreting pain as personal failure.",
        regex: /i'm failing|not enough|worthless|i can't do anything right/i,
        suggested: "My struggle today does not define my worth.",
        reason: "Separating identity from state reduces emotional collapse.",
        step: "Write one factual sentence about effort you did make today.",
      },
      {
        name: "Disconnection from support",
        description: "There are signs of pulling inward when connection could help.",
        regex: /alone|isolated|nobody|disconnected|withdrawn/i,
        suggested: "A brief connection could make this moment lighter.",
        reason: "Social contact often reduces depressive inertia.",
        step: "Send one short message to someone you trust.",
      },
    ],
    fallbackSteps: [
      "Drink water and step outside for two minutes.",
      "Do one gentle body movement to restart momentum.",
      "Note one thing that felt even slightly supportive today.",
    ],
  },
  confused: {
    summaryCue: "unclear priorities and mixed signals",
    defaultEmotions: ["confused", "uncertain", "frustrated"],
    templates: [
      {
        name: "Unclear direction",
        description: "Your words suggest uncertainty about what matters most right now.",
        regex: /confused|not sure|unclear|don't know|mixed up/i,
        suggested: "I can choose a temporary direction and revise after new information.",
        reason: "Provisional decisions prevent stalled progress.",
        step: "Write one decision you can treat as temporary for today.",
      },
      {
        name: "Competing interpretations",
        description: "You may be holding multiple explanations at once without resolution.",
        regex: /maybe|on the other hand|but also|at the same time|conflicting/i,
        suggested: "I can test one interpretation instead of solving all possibilities now.",
        reason: "Small experiments create clarity faster than rumination.",
        step: "Run one small test that helps choose between two options.",
      },
      {
        name: "Decision hesitation",
        description: "There is friction around committing to a next move.",
        regex: /can't decide|stuck|hesitant|frozen|paralyzed/i,
        suggested: "A reversible first step is enough for now.",
        reason: "Reversible action lowers the fear of choosing wrong.",
        step: "Pick one reversible step and complete it in under 10 minutes.",
      },
    ],
    fallbackSteps: [
      "Write the question you are trying to answer in one line.",
      "List two options and one benefit for each.",
      "Choose one next action that is easy to reverse.",
    ],
  },
};

const emit = defineEmits(["assistant-response"]);

function handleAssistantContent() { }

function handleEngineStateChange({ status: nextStatus, progressText: nextProgressText, isReady, modelId }) {
  status.value = nextStatus;
  progressText.value = nextProgressText;
  isEngineReady.value = isReady;
  activeModelId.value = modelId || "";
}

const llmEngine = new WebLlmChatEngine(
  [
    "SmolLM2-360M-Instruct-q4f16_1-MLC",
    "Qwen2.5-0.5B-Instruct-q4f16_1-MLC",
  ],
  handleAssistantContent,
  handleEngineStateChange
);

onMounted(() => {
  if (!ENABLE_BACKGROUND_MODEL_WARMUP) return;

  const warmup = () => {
    void llmEngine.init().catch(() => null);
  };

  if (typeof window !== "undefined" && typeof window.requestIdleCallback === "function") {
    window.requestIdleCallback(warmup, { timeout: 500 });
  } else {
    window.setTimeout(warmup, 0);
  }
});

function normalizeReflectionText(input = "") {
  const normalized = String(input).replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
  return normalized;
}

function sanitizeReflectionForAnchors(text = "") {
  return String(text || "")
    .replace(/user reflection \(typed\):/gi, " ")
    .replace(/user reflection \(speech transcript, cleaned for llm\):/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function splitIntoSentences(text = "") {
  return String(text)
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 3)
    .slice(0, 20);
}

function buildReflectionSpine(reflectionText = "") {
  const sentenceAnchors = splitIntoSentences(sanitizeReflectionForAnchors(reflectionText));
  if (!sentenceAnchors.length) {
    return {
      sentenceAnchors: [],
      condensedReflection: normalizeReflectionText(reflectionText).slice(0, 360),
      sourceSentenceCount: 0,
    };
  }

  const first = sentenceAnchors[0];
  const middle = sentenceAnchors[Math.floor((sentenceAnchors.length - 1) / 2)];
  const last = sentenceAnchors[sentenceAnchors.length - 1];
  const dedupedSpine = [first, middle, last].filter((sentence, idx, arr) => arr.indexOf(sentence) === idx);

  return {
    sentenceAnchors: dedupedSpine,
    condensedReflection: dedupedSpine.join(" "),
    sourceSentenceCount: sentenceAnchors.length,
  };
}

function normalizeMode(mode = "") {
  const value = String(mode || "").toLowerCase().trim();
  const aliases = {
    stressed: "stress",
    stress: "stress",
    anxious: "anxiety",
    anxiety: "anxiety",
    overwhelmed: "overwhelmed",
    sad: "sadness",
    sadness: "sadness",
    confused: "confused",
  };
  const normalized = aliases[value] || "stress";
  return MODE_PROFILES[normalized] ? normalized : "stress";
}

function normalizeFirstName(name = "") {
  const compact = String(name || "").replace(/\s+/g, " ").trim();
  if (!compact) return "";
  return compact.split(" ")[0].slice(0, 32);
}

function formatEmotionLabel(emotion = "") {
  return String(emotion || "")
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function ensureCount(items = [], target = HYBRID_ITEMS_PER_CATEGORY, fillerFactory = (index) => `Item ${index + 1}`) {
  const normalized = Array.isArray(items) ? items.filter(Boolean) : [];
  const result = normalized.slice(0, target);
  while (result.length < target) {
    result.push(fillerFactory(result.length));
  }
  return result;
}

function buildSectionSentencePlan(reflectionText = "") {
  const baseSentences = splitIntoSentences(sanitizeReflectionForAnchors(reflectionText));
  const dedupedSentences = baseSentences.filter((sentence, index, arr) => arr.indexOf(sentence) === index);
  const fallback = normalizeReflectionText(reflectionText).slice(0, 160) || "I am trying to process a lot right now.";
  const sentences = dedupedSentences.length ? dedupedSentences : [fallback];

  const keys = ["emotions", "patterns", "reframing"];
  const anchors = {
    emotions: [],
    patterns: [],
    reframing: [],
  };

  const maxTotal = Math.min(sentences.length, HYBRID_ITEMS_PER_CATEGORY * keys.length);
  for (let i = 0; i < maxTotal; i += 1) {
    const key = keys[i % keys.length];
    anchors[key].push(sentences[i]);
  }

  return {
    sentences,
    anchors,
  };
}

function trimHybridStructuredCounts(structured, reflectionText = "") {
  const safe = structured && typeof structured === "object" ? structured : {};
  const sentencePlan = buildSectionSentencePlan(reflectionText);
  const emotionAnchors = sentencePlan.anchors.emotions.map((sentence) => normalizeText(sentence)).filter(Boolean);
  const patternAnchors = sentencePlan.anchors.patterns.map((sentence) => normalizeText(sentence)).filter(Boolean);
  const reframingAnchors = sentencePlan.anchors.reframing.map((sentence) => normalizeText(sentence)).filter(Boolean);

  const emotions = ensureCount(
    (Array.isArray(safe.emotions) ? safe.emotions : [])
      .map((entry, index) => {
        if (typeof entry === "string") {
          return {
            name: formatEmotionLabel(entry),
            description: `This emotion shows up in how you describe ${emotionAnchors[index % emotionAnchors.length].toLowerCase()}.`,
          };
        }
        return {
          name: formatEmotionLabel(entry?.name || "Reflective"),
          description: normalizeText(entry?.description) || `This emotion shows up in how you describe ${emotionAnchors[index % emotionAnchors.length].toLowerCase()}.`,
        };
      }),
    emotionAnchors.length,
    (index) => ({
      name: "Reflective",
      description: `This emotion shows up in how you describe ${emotionAnchors[index % emotionAnchors.length].toLowerCase()}.`,
    })
  );

  const patterns = ensureCount(
    (Array.isArray(safe.patterns) ? safe.patterns : []).map((entry, index) => ({
      name: normalizeText(entry?.name) || "Emerging Pattern",
      description: normalizeText(entry?.description) || "Pattern inferred from your reflection.",
      evidence: normalizeText(entry?.evidence) || patternAnchors[index % patternAnchors.length],
    })),
    patternAnchors.length,
    (index) => ({
      name: "Emerging Pattern",
      description: "Pattern inferred from your reflection.",
      evidence: patternAnchors[index % patternAnchors.length],
    })
  );

  const reframing = ensureCount(
    (Array.isArray(safe.reframing) ? safe.reframing : []).map((entry, index) => ({
      original: normalizeText(entry?.original) || reframingAnchors[index % reframingAnchors.length],
      suggested: normalizeText(entry?.suggested) || "I can take one manageable step and reassess.",
      reason: normalizeText(entry?.reason) || "Small actions create momentum without requiring certainty.",
    })),
    reframingAnchors.length,
    (index) => ({
      original: reframingAnchors[index % reframingAnchors.length],
      suggested: "I can take one manageable step and reassess.",
      reason: "Small actions create momentum without requiring certainty.",
    })
  );

  const stepTarget = Math.min(
    HYBRID_ITEMS_PER_CATEGORY,
    Math.max(1, patternAnchors.length || sentencePlan.sentences.length)
  );
  const nextSteps = ensureCount(
    (Array.isArray(safe.nextSteps) ? safe.nextSteps : []).map((step) => normalizeText(step)).filter(Boolean),
    stepTarget,
    (index) => `Take one manageable action based on: ${patternAnchors[index % patternAnchors.length] || sentencePlan.sentences[index % sentencePlan.sentences.length]}`
  );

  return {
    ...safe,
    emotions,
    patterns,
    reframing,
    nextStep: normalizeText(safe.nextStep) || nextSteps[0],
    nextSteps,
  };
}

function buildHybridSingleAnalysis(reflectionText = "", emotionalFocus = "stress") {
  const mode = normalizeMode(emotionalFocus);
  const profile = MODE_PROFILES[mode];
  const sentencePlan = buildSectionSentencePlan(reflectionText);
  const emotionAnchors = sentencePlan.anchors.emotions.map((sentence) => normalizeText(sentence)).filter(Boolean);
  const patternAnchors = sentencePlan.anchors.patterns.map((sentence) => normalizeText(sentence)).filter(Boolean);
  const reframingAnchors = sentencePlan.anchors.reframing.map((sentence) => normalizeText(sentence)).filter(Boolean);
  const lower = String(reflectionText || "").toLowerCase();

  const emotionPool = [];
  for (const emotion of profile.defaultEmotions || []) {
    emotionPool.push(emotion);
  }
  for (const emotion of detectEmotionsFromText(reflectionText)) {
    emotionPool.push(emotion);
  }

  const seenEmotions = new Set();
  const emotions = [];
  for (const emotion of emotionPool) {
    if (!emotionAnchors.length) break;
    const key = String(emotion || "").toLowerCase().trim();
    if (!key || seenEmotions.has(key)) continue;
    seenEmotions.add(key);
    const idx = emotions.length;
    emotions.push({
      name: formatEmotionLabel(key),
      description: `Detected in your reflection: "${emotionAnchors[idx % emotionAnchors.length]}"`,
    });
    if (emotions.length >= emotionAnchors.length) break;
  }

  const matchedTemplates = (profile.templates || []).filter((template) => template.regex?.test(lower));
  const orderedTemplates = [...matchedTemplates, ...(profile.templates || [])];
  const selectedTemplates = [];
  const seenTemplateNames = new Set();
  for (const template of orderedTemplates) {
    const key = normalizeText(template?.name).toLowerCase();
    if (!key || seenTemplateNames.has(key)) continue;
    seenTemplateNames.add(key);
    selectedTemplates.push(template);
    if (selectedTemplates.length >= patternAnchors.length) break;
  }

  const patterns = ensureCount(
    selectedTemplates.map((template, index) => ({
      name: template.name,
      description: `${template.description} This appears in: "${patternAnchors[index % patternAnchors.length]}"`,
      evidence: patternAnchors[index % patternAnchors.length],
    })),
    patternAnchors.length,
    (index) => ({
      name: "Emerging Pattern",
      description: "Pattern inferred from your reflection.",
      evidence: patternAnchors[index % patternAnchors.length],
    })
  );

  const reframing = ensureCount(
    selectedTemplates.slice(0, reframingAnchors.length).map((template, index) => ({
      original: reframingAnchors[index % reframingAnchors.length],
      suggested: template.suggested,
      reason: template.reason,
    })),
    reframingAnchors.length,
    (index) => ({
      original: reframingAnchors[index % reframingAnchors.length],
      suggested: "I can take one manageable step and reassess.",
      reason: "Small actions create momentum without requiring certainty.",
    })
  );

  const stepTarget = Math.min(
    HYBRID_ITEMS_PER_CATEGORY,
    Math.max(1, patternAnchors.length || sentencePlan.sentences.length)
  );
  const nextSteps = ensureCount(
    selectedTemplates.map((template) => template.step),
    stepTarget,
    (index) => profile.fallbackSteps?.[index] || "Choose one small step you can finish today."
  );

  return {
    summary: `Your reflection shows ${profile.summaryCue}. You seem to be working through this while trying to find a clearer next move.`,
    emotions,
    patterns,
    reframing,
    nextStep: buildSentenceAnchoredNextStep(reflectionText, emotionalFocus),
    nextSteps,
  };
}

function getFirstNonEmptySentence(sentences = []) {
  return sentences.find((sentence) => String(sentence || "").trim().length > 0) || "";
}

function detectEmotionsFromText(text = "") {
  const lower = String(text || "").toLowerCase();
  const rules = [
    { emotion: "overwhelmed", terms: ["overwhelmed", "too much", "happening at once", "can't keep up"] },
    { emotion: "stressed", terms: ["stress", "pressure", "tense", "anxious"] },
    { emotion: "frustrated", terms: ["frustrated", "annoyed", "upset"] },
    { emotion: "tired", terms: ["exhausted", "drained", "tired", "fatigue"] },
    { emotion: "self-critical", terms: ["not enough", "behind", "should have", "supposed to"] },
    { emotion: "hopeful", terms: ["reset", "try again", "tomorrow", "clearer mind", "got through"] },
  ];

  const found = rules
    .filter((rule) => rule.terms.some((term) => lower.includes(term)))
    .map((rule) => rule.emotion);

  return found.length ? found.slice(0, 6) : ["stressed", "overwhelmed", "reflective"];
}

function findEvidenceSentence(sentences = [], terms = [], excludeIndices = new Set()) {
  const lowerTerms = terms.map((term) => term.toLowerCase());

  // Find all matching sentences with their match count
  const matches = sentences
    .map((sentence, idx) => {
      if (excludeIndices.has(idx)) return null;
      const s = sentence.toLowerCase();
      const matchCount = lowerTerms.filter((term) => s.includes(term)).length;
      return matchCount > 0 ? { sentence, idx, matchCount } : null;
    })
    .filter(Boolean)
    .sort((a, b) => b.matchCount - a.matchCount);

  // Return best match, or first non-empty sentence if no keywords match
  if (matches.length > 0) {
    return matches[0].sentence;
  }

  // Fallback to first available sentence not in excludeIndices
  const fallback = sentences.find((_, idx) => !excludeIndices.has(idx)) || "";
  return fallback || "No direct sentence extracted.";
}

function buildHeuristicSingleAnalysis(reflectionText = "") {
  const anchorText = sanitizeReflectionForAnchors(reflectionText);
  const sentences = splitIntoSentences(anchorText);
  const lower = String(reflectionText || "").toLowerCase();

  // Extract key issues DIRECTLY from the reflection text
  const extractedPatterns = [];
  const extractedReframes = [];

  // Look for actual problems mentioned in the text
  const issues = [
    {
      pattern: /overwhelm|too much|happening at once|can't keep up|buried|swamped/i,
      extract: (matched) => ({
        name: "Feeling overwhelmed by volume",
        description: `You mention "${matched}" - sensing too much happening simultaneously`,
        evidence: sentences.find(s => s.toLowerCase().includes(matched.toLowerCase())) || matched,
        reframeFrom: `I can't handle all of this`,
        reframeTo: `I can pick one piece to focus on right now`,
        reframeReason: `focuses on what's controllable right now instead of the whole volume`
      })
    },
    {
      pattern: /should|supposed to|need to|have to|must|can't|can't help but/i,
      extract: (matched) => ({
        name: "Rigid thinking about what's required",
        description: `You say "${matched}" - language of obligation and pressure`,
        evidence: sentences.find(s => s.toLowerCase().includes(matched.toLowerCase())) || matched,
        reframeFrom: `I ${matched}...`,
        reframeTo: `I could choose to... / I could try...`,
        reframeReason: `shifts from obligation to agency`
      })
    },
    {
      pattern: /not enough|behind|failing|messing up|no good|not doing well/i,
      extract: (matched) => ({
        name: "Self-judgment about performance",
        description: `You describe things as "${matched}" - judging yourself harshly`,
        evidence: sentences.find(s => s.toLowerCase().includes(matched.toLowerCase())) || matched,
        reframeFrom: matched,
        reframeTo: `I'm doing what I can under current circumstances`,
        reframeReason: `replaces judgment with compassionate observation of reality`
      })
    },
    {
      pattern: /stuck|frozen|can't start|procrastinating|avoiding|paralyzed|blocked/i,
      extract: (matched) => ({
        name: "Getting stuck before starting",
        description: `You mention "${matched}" - difficulty initiating action`,
        evidence: sentences.find(s => s.toLowerCase().includes(matched.toLowerCase())) || matched,
        reframeFrom: `I'm ${matched}`,
        reframeTo: `I can take one tiny first step`,
        reframeReason: `breaks the pattern by reducing pressure to solve everything`
      })
    },
    {
      pattern: /anxious|worried|scared|afraid|nervous|uncertain|what if/i,
      extract: (matched) => ({
        name: "Focusing on potential future problems",
        description: `You express "${matched}" - attention on what could go wrong`,
        evidence: sentences.find(s => s.toLowerCase().includes(matched.toLowerCase())) || matched,
        reframeFrom: `What if ${matched}?`,
        reframeTo: `Right now, in this moment, I can...`,
        reframeReason: `grounds attention in the present where you have influence`
      })
    },
    {
      pattern: /don't care|doesn't matter|why bother|pointless|hopeless|give up/i,
      extract: (matched) => ({
        name: "Hopelessness or disconnection",
        description: `You express "${matched}" - feeling that effort won't matter`,
        evidence: sentences.find(s => s.toLowerCase().includes(matched.toLowerCase())) || matched,
        reframeFrom: matched,
        reframeTo: `One small thing could shift how I feel`,
        reframeReason: `reconnects to the possibility that small actions have value`
      })
    }
  ];

  // Scan reflection for patterns that match
  const usedSentences = new Set();
  for (const issue of issues) {
    const matches = anchorText.match(issue.pattern);
    if (matches) {
      const matched = matches[0];
      const extracted = issue.extract(matched);

      // Only add if evidence is from actual text
      if (sentences.includes(extracted.evidence)) {
        usedSentences.add(extracted.evidence);
        extractedPatterns.push({
          name: extracted.name,
          description: extracted.description,
          evidence: extracted.evidence
        });
        extractedReframes.push({
          original: extracted.reframeFrom,
          suggested: extracted.reframeTo,
          reason: extracted.reframeReason
        });
      }
    }
  }

  // Generate next steps specific to the patterns found
  const nextSteps = [];
  if (extractedPatterns.some(p => p.name.includes("overwhelm"))) {
    nextSteps.push("Write down the 3 most pressing things on your mind right now.");
    nextSteps.push("Circle the ONE that, if it moved forward, would reduce your stress the most.");
    nextSteps.push("Spend 15 minutes on just that one thing.");
  }
  if (extractedPatterns.some(p => p.name.includes("rigid"))) {
    nextSteps.push("Find one sentence in your reflection where you use 'should' or 'have to'.");
    nextSteps.push("Rewrite it as 'I could...' instead.");
  }
  if (extractedPatterns.some(p => p.name.includes("judgment"))) {
    nextSteps.push("Write down one self-critical thing you said about yourself.");
    nextSteps.push("Rewrite it as just the facts without judgment.");
    nextSteps.push("Notice how the factual version feels different.");
  }
  if (extractedPatterns.some(p => p.name.includes("stuck"))) {
    nextSteps.push("Identify what the smallest possible first step would be (think 2 minutes).");
    nextSteps.push("Do only that step today.");
    nextSteps.push("Don't do anything else related to this - just that one tiny step.");
  }
  if (extractedPatterns.some(p => p.name.includes("future"))) {
    nextSteps.push("Notice one thing that's actually okay or working right now.");
    nextSteps.push("Describe it in detail - what you see, what's working about it.");
  }
  if (extractedPatterns.some(p => p.name.includes("hopeless"))) {
    nextSteps.push("Do one thing today that usually makes you feel slightly better (even if small).");
    nextSteps.push("Notice what shifts, even a tiny bit.");
  }

  const summary = sentences.slice(0, 2).join(" ") || "You're reflecting on what's weighing on you.";

  return {
    summary: summary,
    emotions: detectEmotionsFromText(reflectionText).map(emotion => ({
      name: emotion,
      description: `Detected from your language choices in this reflection`
    })),
    patterns: extractedPatterns.length > 0 ? extractedPatterns : [],
    reframing: extractedReframes.length > 0 ? extractedReframes : [],
    nextStep: nextSteps[0] || "Take one small action that feels manageable right now.",
    nextSteps: nextSteps.slice(0, 8),
  };
}

function extractFirstJsonObject(text = "") {
  const content = String(text || "").trim();
  const fencedMatch = content.match(/```json\s*([\s\S]*?)```/i) || content.match(/```\s*([\s\S]*?)```/);
  if (fencedMatch?.[1]) {
    const fencedContent = fencedMatch[1].trim();
    const start = fencedContent.indexOf("{");
    const end = fencedContent.lastIndexOf("}");
    if (start !== -1 && end !== -1 && end > start) {
      return fencedContent.slice(start, end + 1);
    }
  }

  const firstBrace = content.indexOf("{");
  const lastBrace = content.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
    return null;
  }
  return content.slice(firstBrace, lastBrace + 1);
}

function normalizeJsonLikeText(text = "") {
  return String(text || "")
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\r/g, "")
    .trim();
}

function tryParseJson(text = "") {
  const normalized = normalizeJsonLikeText(text);
  if (!normalized) return null;

  try {
    return JSON.parse(normalized);
  } catch {
    const repaired = normalized
      .replace(/([{,]\s*)([A-Za-z_][A-Za-z0-9_]*)(\s*:)/g, '$1"$2"$3')
      .replace(/,\s*([}\]])/g, "$1");
    try {
      return JSON.parse(repaired);
    } catch {
      return null;
    }
  }
}

function extractLabeledValue(text = "", label = "") {
  if (!label) return "";
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`${escaped}\\s*:\\s*([\\s\\S]*?)(?=\\n\\s*[A-Za-z][A-Za-z\\s/_-]*\\s*:|$)`, "i");
  const match = String(text || "").match(pattern);
  return String(match?.[1] || "").trim();
}

function extractLabeledListBlock(text = "", label = "") {
  if (!label) return [];
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const pattern = new RegExp(`${escaped}\\s*:\\s*([\\s\\S]*?)(?=\\n\\s*[A-Za-z][A-Za-z\\s/_-]*\\s*:|$)`, "i");
  const match = String(text || "").match(pattern);
  const block = String(match?.[1] || "").trim();
  if (!block) return [];

  const bullets = block
    .split(/\n+/)
    .map((line) => line.replace(/^[-*\d.)\s]+/, "").trim())
    .filter(Boolean);

  if (bullets.length) return bullets;
  return block.split(/[,;]\s+/).map((entry) => entry.trim()).filter(Boolean);
}

function coercePatternArray(value, fallback = []) {
  if (value && !Array.isArray(value) && typeof value === 'object') {
    value = [value];
  }
  if (!Array.isArray(value)) return fallback;
  return value
    .map((entry) => ({
      name:
        typeof entry === "string"
          ? String(entry).trim()
          : String(entry?.name || entry?.pattern || entry?.thinking_pattern || entry?.title || "").trim(),
      description: String(entry?.description || entry?.summary || entry?.explanation || "").trim(),
      evidence: String(entry?.evidence || entry?.quote || entry?.support || "").trim(),
    }))
    .filter((entry) => entry.name || entry.description || entry.evidence)
    .map((entry) => ({
      name: entry.name || "Pattern",
      description: entry.description || "Pattern detected in reflection.",
      evidence: entry.evidence || "No direct sentence extracted.",
    }));
}

function coerceReframingArray(value, fallback = []) {
  if (value && !Array.isArray(value) && typeof value === 'object') {
    value = [value];
  }
  if (!Array.isArray(value)) return fallback;
  return value
    .map((entry) => ({
      original:
        typeof entry === "string"
          ? "Original thought not captured."
          : String(entry?.original || entry?.thought || entry?.current_thought || "").trim(),
      suggested:
        typeof entry === "string"
          ? String(entry).trim()
          : String(entry?.suggested || entry?.reframed || entry?.new_perspective || entry?.newPerspective || entry?.alternative || "").trim(),
      reason: String(entry?.reason || entry?.rationale || entry?.why || "").trim(),
    }))
    .filter((entry) => entry.original || entry.suggested || entry.reason)
    .map((entry) => ({
      original: entry.original || "Original thought not captured.",
      suggested: entry.suggested || "Alternative thought not generated.",
      reason: entry.reason || "This reframing can reduce emotional intensity and increase agency.",
    }));
}

function normalizeText(value = "") {
  return String(value || "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim();
}

function toSecondPersonVoice(value = "") {
  return String(value || "")
    .replace(/\bI\s+am\b/gi, "you are")
    .replace(/\bI'm\b/gi, "you're")
    .replace(/\bI\s+was\b/gi, "you were")
    .replace(/\bI\s+have\b/gi, "you have")
    .replace(/\bI've\b/gi, "you've")
    .replace(/\bI\s+had\b/gi, "you had")
    .replace(/\bI\s+would\b/gi, "you would")
    .replace(/\bI'd\b/gi, "you'd")
    .replace(/\bI\s+will\b/gi, "you will")
    .replace(/\bI'll\b/gi, "you'll")
    .replace(/\bI\s+can\b/gi, "you can")
    .replace(/\bI\s+could\b/gi, "you could")
    .replace(/\bI\s+should\b/gi, "you should")
    .replace(/\bI\s+need\b/gi, "you need")
    .replace(/\bI\s+feel\b/gi, "you feel")
    .replace(/\bI\b/gi, "you")
    .replace(/\bmyself\b/gi, "yourself")
    .replace(/\bmine\b/gi, "yours")
    .replace(/\bmy\b/gi, "your")
    .replace(/\bme\b/gi, "you")
    .replace(/\s+/g, " ")
    .trim();
}

function stripWrappingQuotes(value = "") {
  const text = normalizeText(value);
  if (!text) return "";
  return text
    .replace(/^['"“”]+|['"“”]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function stripQuoteMarks(value = "") {
  return normalizeText(value).replace(/["“”]/g, "").trim();
}

function removeAnyNameMention(value = "", name = "") {
  const text = normalizeText(value);
  const safeName = normalizeFirstName(name);
  if (!safeName || !text) return text;
  const escaped = safeName.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return text
    .replace(new RegExp(`\\b${escaped}\\b,?\\s*`, "gi"), "")
    .replace(/\s+/g, " ")
    .trim();
}

function buildSentenceAnchoredNextStep(reflectionText = "", emotionalFocus = "stress", userFirstName = "") {
  const safeName = normalizeFirstName(userFirstName);

  const sentences = splitIntoSentences(sanitizeReflectionForAnchors(reflectionText))
    .map((sentence) => normalizeText(sentence))
    .filter(Boolean);
  const first = toSecondPersonVoice(sentences[0] || "you are carrying a lot right now");
  const second = toSecondPersonVoice(sentences[1] || sentences[0] || "it feels hard to organize your next move");

  const modeActions = {
    stress: "pick one concrete task and give it a focused 15-minute block",
    anxiety: "choose one uncertainty and write one fact you know plus one next action",
    overwhelmed: "do a two-minute brain dump and circle a single priority",
    sadness: "choose one gentle, low-effort action that supports you right now",
    confused: "write two options and test one small reversible step",
  };

  const mode = normalizeMode(emotionalFocus);
  const action = modeActions[mode] || modeActions.stress;
  const message = `I hear that ${first.toLowerCase()} and ${second.toLowerCase()}. For your next step, ${action}, then write one sentence about what felt different after doing it.`;
  return safeName ? withNamePrefix(safeName, message) : message;
}

function buildWarmPersonalSummary(reflectionText = "", userFirstName = "") {
  const safeName = normalizeFirstName(userFirstName);
  const anchors = splitIntoSentences(sanitizeReflectionForAnchors(reflectionText))
    .map((sentence) => normalizeText(sentence))
    .filter(Boolean);

  const first = toSecondPersonVoice(anchors[0] || "you are carrying a lot right now").replace(/[.!?]+$/, "");
  const second = toSecondPersonVoice(anchors[1] || anchors[0] || "you are trying to figure out a steadier next move").replace(/[.!?]+$/, "");

  const opener = safeName
    ? `${safeName}, I hear you.`
    : "I hear you.";

  return `${opener} You shared that ${first.toLowerCase()}, and ${second.toLowerCase()}. You are showing real courage by naming this so honestly.`;
}

function buildSpecificNextSteps(reflectionText = "", emotionalFocus = "stress") {
  const mode = normalizeMode(emotionalFocus);
  const sentences = splitIntoSentences(sanitizeReflectionForAnchors(reflectionText))
    .map((sentence) => normalizeText(sentence))
    .filter(Boolean);

  const firstAnchor = toSecondPersonVoice(sentences[0] || "you are carrying too much at once").replace(/[.!?]+$/, "");
  const secondAnchor = toSecondPersonVoice(sentences[1] || sentences[0] || "you need one clear first move").replace(/[.!?]+$/, "");

  const modeSpecificPlans = {
    stress: [
      `Write down one sentence from your reflection: "${firstAnchor}." Then choose the single task inside it that matters most today.`,
      `Set a 15-minute timer for that task only and ignore every other demand until the timer ends.`,
      `After the timer, finish this sentence in your notes: "When I focused on one thing instead of everything, I noticed..."`,
    ],
    anxiety: [
      `Use this worry line from what you shared: "${firstAnchor}." Split a note into two columns: facts you know vs fears you are predicting.`,
      `Pick one fact from that list and take one 10-minute action based only on that fact.`,
      `Write one calmer replacement line for "${secondAnchor}" and read it once before your next task.`,
    ],
    overwhelmed: [
      `Copy this line into your notes: "${firstAnchor}." Under it, list everything pulling at you right now in a quick brain dump.`,
      `Circle just one item from that list that would reduce the most pressure if moved forward today.`,
      `Do only the first tiny step on that one item for 10 minutes, then pause and note what feels lighter.`,
    ],
    sadness: [
      `Start by writing this in your own words: "${firstAnchor}." Add one kind sentence you wish someone would say back to you.`,
      `Choose one gentle action tied to what you said (water, short walk, message a trusted person) and do it within the next 20 minutes.`,
      `Before ending today, write one proof that you still showed up, even in a small way, despite "${secondAnchor}."`,
    ],
    confused: [
      `Turn this into a decision prompt: "${firstAnchor}." Write two possible paths and one benefit for each.`,
      `Pick the more reversible path and test only the smallest first step for 10 minutes.`,
      `Reflect with one line: "After trying that step, I now know..." to reduce uncertainty in your next move.`,
    ],
  };

  return modeSpecificPlans[mode] || modeSpecificPlans.stress;
}

function withNamePrefix(name = "", value = "") {
  const safeName = normalizeFirstName(name);
  const text = normalizeText(value);
  if (!safeName || !text) return text;
  const lowerName = safeName.toLowerCase();
  if (text.toLowerCase().startsWith(`${lowerName},`)) return text;
  return `${safeName}, ${text.charAt(0).toLowerCase()}${text.slice(1)}`;
}

function personalizeStructuredForUser(structured, userFirstName = "") {
  if (!structured || typeof structured !== "object") return structured;

  const safeName = normalizeFirstName(userFirstName);
  const emotions = Array.isArray(structured.emotions)
    ? structured.emotions.map((emotion) => ({
      ...emotion,
      name: stripWrappingQuotes(emotion?.name || ""),
      description: stripQuoteMarks(removeAnyNameMention(stripWrappingQuotes(emotion?.description || ""), safeName)),
    }))
    : [];

  const patterns = Array.isArray(structured.patterns)
    ? structured.patterns.map((pattern) => ({
      ...pattern,
      name: stripWrappingQuotes(pattern?.name || ""),
      description: removeAnyNameMention(stripWrappingQuotes(pattern?.description || ""), safeName),
      evidence: stripWrappingQuotes(pattern?.evidence || ""),
    }))
    : [];

  const reframing = Array.isArray(structured.reframing)
    ? structured.reframing.map((item) => ({
      ...item,
      original: stripWrappingQuotes(item?.original || ""),
      suggested: stripWrappingQuotes(item?.suggested || ""),
      reason: removeAnyNameMention(stripWrappingQuotes(item?.reason || ""), safeName),
    }))
    : [];

  const nextSteps = Array.isArray(structured.nextSteps)
    ? structured.nextSteps.map((step) => removeAnyNameMention(stripWrappingQuotes(step || ""), safeName)).filter(Boolean)
    : [];

  const cleanedSummary = stripQuoteMarks(removeAnyNameMention(stripWrappingQuotes(structured.summary || ""), safeName));
  const cleanedNextStep = removeAnyNameMention(stripWrappingQuotes(structured.nextStep || ""), safeName);
  const personalizedNextStep = safeName && cleanedNextStep ? withNamePrefix(safeName, cleanedNextStep) : cleanedNextStep;

  return {
    ...structured,
    summary: cleanedSummary || structured.summary,
    emotions,
    patterns,
    reframing,
    nextStep: personalizedNextStep || structured.nextStep,
    nextSteps,
  };
}

function isPlaceholderText(value = "") {
  const text = normalizeText(value);
  if (!text) return true;

  return [
    /^no summary generated\.?$/i,
    /^no emotions identified\.?$/i,
    /^no pattern identified\.?$/i,
    /^no patterns? identified\.?$/i,
    /^no direct sentence extracted\.?$/i,
    /^original thought not (captured|extracted)\.?$/i,
    /^alternative thought not generated\.?$/i,
    /^no reframing (reason|strategy) generated\.?$/i,
    /^no next step generated\.?$/i,
    /^write one concrete, realistic action you can complete today\.?$/i,
    /^placeholder$/i,
    /^none$/i,
    /^n\/a$/i,
  ].some((pattern) => pattern.test(text));
}

function pickFirstMeaningfulText(...candidates) {
  for (const candidate of candidates.flat()) {
    const text = normalizeText(candidate);
    if (text && !isPlaceholderText(text)) {
      return text;
    }
  }

  return "";
}

function parseSingleReflectionFromLabeledText(rawResponse = "") {
  const emotionStrings =
    extractLabeledListBlock(rawResponse, "Emotions") ||
    extractLabeledListBlock(rawResponse, "Key themes/emotions") ||
    ["No emotions identified."];

  const emotions = emotionStrings.map(emotion => ({
    name: emotion,
    description: "Emotional state detected in reflection."
  }));

  const patternName = extractLabeledValue(rawResponse, "Thinking pattern") || "Pattern";
  const patternDescription = extractLabeledValue(rawResponse, "Pattern description") || "Pattern detected in reflection.";
  const patternEvidence = extractLabeledValue(rawResponse, "Evidence") || "No direct sentence extracted.";

  const originalThought = extractLabeledValue(rawResponse, "Original thought") || "Original thought not extracted.";
  const reframedThought =
    extractLabeledValue(rawResponse, "Reframed thought") ||
    extractLabeledValue(rawResponse, "Suggested thought") ||
    "Alternative thought not generated.";
  const reframingReason = extractLabeledValue(rawResponse, "Reason") || "This reframing supports a more balanced perspective.";

  return {
    summary: extractLabeledValue(rawResponse, "Summary") || "No summary generated.",
    emotions,
    patterns: [
      {
        name: patternName,
        description: patternDescription,
        evidence: patternEvidence,
      },
    ],
    reframing: [
      {
        original: originalThought,
        suggested: reframedThought,
        reason: reframingReason,
      },
    ],
    nextStep:
      extractLabeledValue(rawResponse, "Next step") ||
      extractLabeledValue(rawResponse, "Actionable suggestion") ||
      "Write one concrete, realistic action you can complete today.",
    nextSteps: extractLabeledListBlock(rawResponse, "Next steps"),
  };
}

function parseMultiReflectionFromLabeledText(rawResponse = "") {
  return {
    repeated_themes:
      extractLabeledListBlock(rawResponse, "Repeated themes") ||
      extractLabeledListBlock(rawResponse, "Repeated theme") ||
      ["No repeated themes found."],
    common_thinking_patterns:
      extractLabeledListBlock(rawResponse, "Common thinking patterns") ||
      extractLabeledListBlock(rawResponse, "Thinking patterns") ||
      ["No common patterns found."],
    suggested_reframing_strategies:
      extractLabeledListBlock(rawResponse, "Suggested reframing strategies") ||
      extractLabeledListBlock(rawResponse, "Reframing strategies") ||
      ["No reframing strategy generated."],
  };
}

function coerceStringArray(value, fallback = []) {
  if (typeof value === 'string') {
    const lines = value
      .split(/\r?\n|[;|]+|(?:^|\n)\s*(?:[-*•]|\d+[.)])\s*/)
      .map((line) => line.trim())
      .filter(Boolean);
    return lines.length ? lines : fallback;
  }

  if (value && !Array.isArray(value) && typeof value === 'object') {
    return [String(value.emotion || value.name || value.value || JSON.stringify(value)).trim()].filter(Boolean);
  }

  if (!Array.isArray(value)) return fallback;
  return value.map((entry) => {
    if (typeof entry === 'string') {
      return entry.trim();
    } else if (typeof entry === 'object' && entry !== null) {
      return String(entry.emotion || entry.name || entry.value || entry).trim();
    } else {
      return String(entry || "").trim();
    }
  }).filter(Boolean);
}

function coerceEmotionArray(value, fallback = []) {
  if (!Array.isArray(value)) return fallback;
  return value
    .map((entry) => {
      if (typeof entry === 'string') {
        return { name: entry.trim(), description: "" };
      } else if (typeof entry === 'object' && entry !== null) {
        return {
          name: String(entry.name || entry.emotion || entry).trim(),
          description: String(entry.description || "").trim(),
        };
      } else {
        return { name: String(entry || "").trim(), description: "" };
      }
    })
    .filter((entry) => entry.name)
    .map((entry) => ({
      name: entry.name || "Emotion",
      description: entry.description || "Emotional state detected in reflection.",
    }));
}

function unwrapResponseObject(parsed) {
  if (!parsed || typeof parsed !== 'object') return parsed;
  if (
    'summary' in parsed ||
    'emotions' in parsed ||
    'patterns' in parsed ||
    'reframing' in parsed ||
    'nextStep' in parsed ||
    'nextSteps' in parsed
  ) {
    return parsed;
  }

  const candidateKeys = ['output', 'result', 'analysis', 'data'];
  for (const key of candidateKeys) {
    if (parsed[key] && typeof parsed[key] === 'object') {
      return unwrapResponseObject(parsed[key]);
    }
  }
  return parsed;
}

function parseSingleReflectionResponse(rawResponse = "") {
  const jsonPayload = extractFirstJsonObject(rawResponse);
  const rawParsed = tryParseJson(jsonPayload || "") || tryParseJson(rawResponse);
  const parsed = unwrapResponseObject(rawParsed);
  if (parsed && typeof parsed === "object") {
    const normalizedPatterns = coercePatternArray(
      parsed.patterns || parsed.pattern || parsed.thinking_patterns || parsed.thinkingPatterns || parsed.common_thinking_patterns,
      coercePatternArray([
        {
          name: pickFirstMeaningfulText(parsed.thinking_pattern, parsed.pattern_name, parsed.pattern_title, parsed.patternLabel) || "Pattern",
          description: pickFirstMeaningfulText(parsed.pattern_description, parsed.thinking_pattern_description, parsed.patternSummary) || "Pattern detected in reflection.",
          evidence: pickFirstMeaningfulText(parsed.pattern_evidence, parsed.evidence) || "No direct sentence extracted.",
        },
      ])
    );

    const normalizedReframing = coerceReframingArray(
      parsed.reframing || parsed.reframe || parsed.alternative_thoughts || parsed.alternativeThoughts || parsed.new_perspectives || parsed.newPerspectives,
      coerceReframingArray([
        {
          original: pickFirstMeaningfulText(parsed.original_thought, parsed.current_thought, parsed.thought) || "Original thought not captured.",
          suggested: pickFirstMeaningfulText(parsed.reframed_thought, parsed.suggested_thought, parsed.new_perspective, parsed.alternative_thought, parsed.alternativeThought) || "Alternative thought not generated.",
          reason: pickFirstMeaningfulText(parsed.reframing_reason, parsed.reason, parsed.rationale) || "This reframe can help reduce all-or-nothing thinking.",
        },
      ])
    );

    const normalizedNextSteps = coerceStringArray(
      parsed.nextSteps || parsed.next_steps || parsed.next_step_list || parsed.actionable_steps || parsed.action_steps || parsed.micro_steps,
      []
    ).filter((step) => !isPlaceholderText(step));

    const normalizedNextStep = pickFirstMeaningfulText(
      parsed.nextStep,
      parsed.next_step,
      parsed.actionable_suggestion,
      parsed.actionable_step,
      parsed.next_action,
      normalizedNextSteps[0]
    );

    return {
      summary: pickFirstMeaningfulText(parsed.summary, parsed.overview, parsed.reflection_summary, parsed.essence) || "No summary generated.",
      emotions: coerceEmotionArray(parsed.emotions || parsed.key_themes_emotions || parsed.key_themes || parsed.themes, [{ name: "No emotions identified.", description: "" }]),
      patterns: normalizedPatterns.length
        ? normalizedPatterns
        : [{ name: "Pattern", description: "No pattern identified.", evidence: "No evidence extracted." }],
      reframing: normalizedReframing.length
        ? normalizedReframing
        : [{ original: "Original thought missing.", suggested: "Alternative thought missing.", reason: "No reframing reason generated." }],
      nextStep: normalizedNextStep || "No next step generated.",
      nextSteps: normalizedNextSteps.length ? normalizedNextSteps : (normalizedNextStep ? [normalizedNextStep] : []),
    };
  }

  return parseSingleReflectionFromLabeledText(rawResponse);
}

function parseMultiReflectionResponse(rawResponse = "") {
  const jsonPayload = extractFirstJsonObject(rawResponse);
  const parsed = tryParseJson(jsonPayload || "") || tryParseJson(rawResponse);
  if (parsed && typeof parsed === "object") {
    return {
      repeated_themes: coerceStringArray(parsed.repeated_themes, ["No repeated themes found."]),
      common_thinking_patterns: coerceStringArray(parsed.common_thinking_patterns, ["No common patterns found."]),
      suggested_reframing_strategies: coerceStringArray(
        parsed.suggested_reframing_strategies,
        ["No reframing strategy generated."]
      ),
    };
  }

  return parseMultiReflectionFromLabeledText(rawResponse);
}

function buildSingleReflectionMessages(reflectionText = "", emotionalFocus = "stress", userFirstName = "") {
  const spine = buildReflectionSpine(reflectionText);
  const safeName = normalizeFirstName(userFirstName);
  const inputJson = JSON.stringify(
    {
      reflection_excerpt: spine.condensedReflection,
      source_sentence_count: spine.sourceSentenceCount,
      strategy: "analyze beginning-middle-end sentence spine",
    },
    null,
    2
  );
  const anchorsJson = JSON.stringify({ sentenceAnchors: spine.sentenceAnchors }, null, 2);

  const modeSystemPromptMap = {
    stress: [
      "You are a reflection analysis assistant for personal journaling.",
      "Mode: stress.",
      "Prioritize workload pressure, overload signals, urgency language, and role/expectation conflicts.",
      "Favor practical coping: prioritization, pacing, boundary-setting, recovery breaks, and load reduction.",
      "Tone should feel grounded, stabilizing, and action-oriented.",
    ].join("\n"),
    anxiety: [
      "You are a reflection analysis assistant for personal journaling.",
      "Mode: anxiety.",
      "Prioritize uncertainty, catastrophizing, future-focused fear, rumination, and safety-checking patterns.",
      "Favor cognitive calming: probability checks, uncertainty tolerance, present-focus, and short grounding actions.",
      "Tone should feel reassuring, clear, and de-escalating.",
    ].join("\n"),
    sadness: [
      "You are a reflection analysis assistant for personal journaling.",
      "Mode: sadness.",
      "Prioritize loss, disconnection, hopelessness language, reduced energy, and self-worth pain.",
      "Favor compassionate meaning-making: emotional validation, gentle reframe, connection, and low-friction activation.",
      "Tone should feel warm, validating, and restorative.",
    ].join("\n"),
  };

  const modeSystemPrompt = modeSystemPromptMap[emotionalFocus] || modeSystemPromptMap["stress"];

  return [
    {
      role: "system",
      content: [
        modeSystemPrompt,
        "CRITICAL: Analyze the SPECIFIC phrases and word choices the user actually wrote, not generic patterns.",
        "CRITICAL: EVERY single thing you return must be SPECIFICALLY about THEIR reflection. No generic advice.",
        "CRITICAL: If you cannot generate something specific to what they said, DO NOT OUTPUT IT.",
        "Use a warm coach voice that sounds personal, kind, and human.",
        "Write in first-person coach voice (for example: 'I hear you', 'I am with you') while speaking directly to the user as 'you'.",
        safeName ? `Use the user's first name '${safeName}' only in nextStep, and nowhere else.` : "Use the word 'you' naturally and avoid overusing direct naming.",
        "Use 'you' rather than 'the user' to create a more empathetic tone.",
        "Return only valid JSON with these exact keys:",
        "summary, emotions, patterns, reframing, nextStep, nextSteps.",
        "Keep responses concise so the full JSON can be generated quickly.",
        "",
        "FORBIDDEN: Do not output any of these generic responses under any circumstances:",
        "- 'Pattern detected in reflection' (must describe WHAT pattern)",
        "- 'Emotional state detected' (must explain WHICH phrase caused it)",
        "- 'No pattern identified' or similar placeholders",
        "- Generic advice that could apply to anyone",
        "- Suggestions not tied to specific words or situations they mentioned",
        "",
        "SPECIFICITY RULES (MUST FOLLOW):",
        "- Analyze only the provided reflection excerpt and sentence anchors",
        "- Every piece of analysis MUST reference exact ideas from the reflection without overusing quote marks",
        "- Every 'original' thought MUST be an actual phrase they used",
        "- Every 'suggested' reframe MUST directly address their specific phrasing",
        "- Every nextStep MUST be tailored to their specific situation, not generic",
        "",
        "Requirements:",
        "- summary: 1-2 warm, personal sentences that reflect what they said in plain language, with no quote marks",
        "- emotions: array of 3-4 emotion objects detected from SPECIFIC PHRASES in the text",
        "  - name: a real emotion (e.g., 'overwhelmed', 'frustrated', 'anxious', 'sad', 'hopeful')",
        "  - description: explain briefly in plain language with no quote marks",
        "  - base emotions on at least 2 different sentences from the reflection",
        "- patterns: array of 3-4 DISTINCT thinking patterns from the specific reflection",
        "  - name: specific to THEIR situation (e.g., 'perfectionism about work deadlines' NOT 'perfectionism')",
        "  - description: explain using THEIR specific words and concerns",
        "  - evidence: EXACT sentence from sentenceAnchors showing this pattern",
        "- reframing: array of 3-4 DISTINCT reframes for statements they actually made",
        "  - original: EXACT QUOTE from their reflection (use their words)",
        "  - suggested: reframe of THAT SPECIFIC QUOTE (not generic)",
        "  - reason: explain why this specific reframe helps them based on what they said",
        "- nextStep: one concrete, specific action for THEIR situation today that blends at least 2 ideas from their sentences",
        "- nextSteps: array of exactly 3 concrete steps specific to their situation",
        "- Keep each description/reason to one short sentence",
        "",
        "Rejection criteria: Reject response if:",
        "- Any description uses generic language like 'pattern detected', 'emotional state'",
        "- Any nextStep could apply to anyone (not specific to THEIR reflection)",
        "- Original thoughts are paraphrased instead of quoted",
        "- Any field has less than 10 meaningful characters",
        "- do not use empty arrays, placeholders, or generic filler",
        "No markdown. No extra keys.",
      ].join("\n"),
    },
    {
      role: "user",
      content: `Analyze this condensed reflection input JSON and produce the required analysis JSON.\n\nBe SPECIFIC: Reference exact phrases, not general patterns.\n\n${inputJson}\n\n${safeName ? `User first name: ${safeName}` : "User first name: not provided"}\n\nUse these sentence anchors when selecting evidence - ONLY use these exact sentences:\n\n${anchorsJson}`,
    },
  ];
}

function ensureThreePatternsAndReframes(structured, heuristicStructured, reflectionText = "") {
  const safeStructured = structured && typeof structured === "object" ? structured : {};
  const safeHeuristic = heuristicStructured && typeof heuristicStructured === "object" ? heuristicStructured : {};
  const anchors = splitIntoSentences(sanitizeReflectionForAnchors(reflectionText));

  const tokenize = (value = "") =>
    normalizeText(value)
      .toLowerCase()
      .split(/[^a-z0-9']+/)
      .filter((token) => token.length > 2);

  const pickAnchoredSentence = (primary = "", secondary = "", fallback = "") => {
    const primaryText = normalizeText(primary);
    if (!anchors.length) return primaryText || fallback;

    const normalizedPrimary = primaryText.toLowerCase();
    const direct = anchors.find((anchor) => {
      const normalizedAnchor = anchor.toLowerCase();
      return normalizedAnchor === normalizedPrimary || normalizedAnchor.includes(normalizedPrimary) || normalizedPrimary.includes(normalizedAnchor);
    });
    if (direct) return direct;

    const queryTokens = new Set([...tokenize(primary), ...tokenize(secondary)]);
    if (!queryTokens.size) return anchors[0];

    let best = anchors[0];
    let bestScore = -1;
    for (const anchor of anchors) {
      const anchorTokens = tokenize(anchor);
      const score = anchorTokens.reduce((sum, token) => sum + (queryTokens.has(token) ? 1 : 0), 0);
      if (score > bestScore) {
        bestScore = score;
        best = anchor;
      }
    }

    return best;
  };

  const pickAnchoredOriginal = (candidateOriginal = "", candidateSuggested = "") =>
    pickAnchoredSentence(candidateOriginal, candidateSuggested, "Original thought not captured.");

  const pickAnchoredEvidence = (candidateEvidence = "", candidatePatternName = "", candidatePatternDescription = "") =>
    pickAnchoredSentence(candidateEvidence, `${candidatePatternName} ${candidatePatternDescription}`, "No direct sentence extracted.");

  const normalizePattern = (entry) => ({
    name: normalizeText(entry?.name) || "Pattern",
    description: normalizeText(entry?.description) || "Pattern detected in reflection.",
    evidence: pickAnchoredEvidence(entry?.evidence, entry?.name, entry?.description),
  });

  const normalizeReframe = (entry) => ({
    original: pickAnchoredOriginal(entry?.original, entry?.suggested),
    suggested: normalizeText(entry?.suggested) || "Alternative thought not generated.",
    reason: normalizeText(entry?.reason) || "This reframing can reduce emotional intensity and increase agency.",
  });

  const dedupeBy = (items, keyBuilder) => {
    const seen = new Set();
    return items.filter((item) => {
      const key = keyBuilder(item);
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const semanticKey = (value = "") => {
    const stopWords = new Set([
      "the", "a", "an", "and", "or", "to", "of", "for", "in", "on", "at", "with", "from", "that", "this", "is", "are", "was", "were", "be", "been", "it", "as", "by", "you", "your",
    ]);

    return tokenize(value)
      .filter((token) => !stopWords.has(token))
      .slice(0, 12)
      .join("|");
  };

  const dedupeBySimilarity = (items, textSelector) => {
    const seen = new Set();
    return items.filter((item) => {
      const key = semanticKey(textSelector(item));
      if (!key) return false;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  };

  const mergedPatterns = dedupeBySimilarity(
    [
      ...(Array.isArray(safeStructured.patterns) ? safeStructured.patterns : []).map(normalizePattern),
      ...(Array.isArray(safeHeuristic.patterns) ? safeHeuristic.patterns : []).map(normalizePattern),
    ],
    (item) => `${item.name} ${item.description} ${item.evidence}`
  );

  const finalPatterns = dedupeBy(
    mergedPatterns,
    (item) => `${item.name.toLowerCase()}::${item.evidence.toLowerCase()}`
  ).slice(0, 6);

  const mergedReframing = dedupeBySimilarity(
    [
      ...(Array.isArray(safeStructured.reframing) ? safeStructured.reframing : []).map(normalizeReframe),
      ...(Array.isArray(safeHeuristic.reframing) ? safeHeuristic.reframing : []).map(normalizeReframe),
    ],
    (item) => `${item.suggested} ${item.reason}`
  );

  const finalReframing = dedupeBy(
    mergedReframing,
    (item) => `${item.original.toLowerCase()}::${item.suggested.toLowerCase()}`
  ).slice(0, 6);

  return {
    ...safeStructured,
    patterns: finalPatterns,
    reframing: finalReframing,
  };
}

function hasLowQualitySingleAnalysis(structured) {
  if (!structured || typeof structured !== "object") return true;

  const summary = normalizeText(structured.summary);
  const emotions = Array.isArray(structured.emotions) ? structured.emotions.filter(Boolean) : [];
  const patterns = Array.isArray(structured.patterns) ? structured.patterns : [];
  const reframing = Array.isArray(structured.reframing) ? structured.reframing : [];
  const nextStep = normalizeText(structured.nextStep);
  const nextSteps = Array.isArray(structured.nextSteps) ? structured.nextSteps : [];

  const hasGenericSummary = !summary || isPlaceholderText(summary);
  const hasPatternEvidence = patterns.some((p) => {
    const evidence = normalizeText(p?.evidence);
    const name = normalizeText(p?.name);
    const description = normalizeText(p?.description);
    return evidence && !isPlaceholderText(evidence) && evidence.length >= 10 && !isPlaceholderText(name) && !isPlaceholderText(description);
  });
  const hasReframing = reframing.some((r) => {
    const original = normalizeText(r?.original);
    const suggested = normalizeText(r?.suggested);
    return original && suggested && !isPlaceholderText(original) && !isPlaceholderText(suggested);
  });

  const hasValidEmotions = emotions.some((e) => {
    if (typeof e === 'string') return String(e).trim().length > 0;
    return normalizeText(e?.name).length > 0 && !isPlaceholderText(e?.name);
  });

  const hasNextStep = !isPlaceholderText(nextStep) || nextSteps.some((step) => !isPlaceholderText(step));
  const hasEnoughDistinctPatterns = patterns.length >= 2;
  const hasEnoughDistinctReframing = reframing.length >= 2;

  return hasGenericSummary || !hasValidEmotions || !hasPatternEvidence || !hasReframing || !hasNextStep || !hasEnoughDistinctPatterns || !hasEnoughDistinctReframing;
}

function buildSingleRepairMessages(reflectionText = "", priorResponse = "") {
  const spine = buildReflectionSpine(reflectionText);
  const anchorsJson = JSON.stringify({ sentenceAnchors: spine.sentenceAnchors }, null, 2);

  return [
    {
      role: "system",
      content: [
        "You are repairing a reflection analysis to be MAXIMALLY SPECIFIC and NOT GENERIC.",
        "CRITICAL: REFUSE to output anything that could apply to anyone else.",
        "CRITICAL: Every element must be tied to EXACT PHRASES from this user's reflection.",
        "Analyze only the provided excerpt and sentence anchors.",
        "Return ONLY valid JSON with keys: summary, emotions, patterns, reframing, nextStep, nextSteps.",
        "",
        "FORBIDDEN responses (REJECT if you see these):",
        "- 'Pattern detected in reflection' → MUST describe WHAT the pattern is",
        "- 'Emotional state detected' → MUST explain WHICH phrase caused it",
        "- 'Emotional state detected in reflection' → UNACCEPTABLE",
        "- 'Pattern detected in reflection' → UNACCEPTABLE",
        "- Any description without specific reference to their words",
        "- Any advice that could apply to the general population",
        "",
        "REQUIREMENTS:",
        "- summary: Directly reflect what THEY said specifically, not generic journaling templates",
        "- emotions: Each entry must show EXACT PHRASE that revealed that emotion",
        "- patterns: 3-6 patterns specific to THEIR reflection (e.g., 'your specific concern about X')",
        "  - name: tied to their actual situation",
        "  - description: quotes or paraphrases THEIR specific words",
        "  - evidence: EXACT match to a sentence they said",
        "- reframing: 3-6 reframes for SPECIFIC statements they made",
        "  - original: DIRECT QUOTE from their reflection",
        "  - suggested: reframe specific to their wording",
        "  - reason: explain why this helps THEM based on their specific situation",
        "- nextStep and nextSteps: exactly 3 actions designed for THEIR specific context",
        "",
        "Quality check: If anything is generic or could apply to anyone, REWRITE IT to be specific.",
      ].join("\n"),
    },
    {
      role: "user",
      content: [
        `Reflection excerpt: ${spine.condensedReflection}`,
        `Source sentence count: ${spine.sourceSentenceCount}`,
        "",
        "sentenceAnchors (only use exact sentences from here for evidence):",
        anchorsJson,
        "",
        "Previous output to improve (make it MORE SPECIFIC):",
        String(priorResponse || ""),
      ].join("\n\n"),
    },
  ];
}

function buildMultiReflectionMessages(reflectionList = []) {
  const merged = reflectionList
    .map((entry, index) => `${index + 1}. ${entry}`)
    .join("\n\n");

  return [
    {
      role: "system",
      content: [
        "You are a reflection pattern analyst analyzing SPECIFIC recurring themes in this user's reflections.",
        "Identify EXACT PHRASES and SPECIFIC PATTERNS that appear across their reflections, not generic psychology.",
        "Return only valid JSON with these exact keys:",
        "repeated_themes, common_thinking_patterns, suggested_reframing_strategies.",
        "",
        "SPECIFICITY REQUIREMENTS:",
        "- repeated_themes: array of 3-6 specific recurring phrases or concerns (use their exact language)",
        "- common_thinking_patterns: array of 2-5 specific thinking patterns you see repeated (describe what they're actually doing)",
        "- suggested_reframing_strategies: array of 3-6 concrete strategies tailored to THEIR patterns",
        "",
        "Make everything traceable to specific statements across their reflections.",
        "Do NOT use generic advice or psychological terminology.",
        "No markdown. No extra keys.",
      ].join("\n"),
    },
    {
      role: "user",
      content: `Analyze these reflections and identify recurring patterns SPECIFIC to this user:\n\n${merged}`,
    },
  ];
}

function buildHeuristicLongTermInsights(reflectionData = []) {
  const entries = Array.isArray(reflectionData) ? reflectionData : [];
  const first = entries[0] || null;
  const latest = entries[entries.length - 1] || null;

  const emotionCounts = new Map();
  const phraseCounts = new Map();

  for (const entry of entries) {
    for (const emotion of entry.emotions || []) {
      const key = normalizeText(emotion).toLowerCase();
      if (!key) continue;
      emotionCounts.set(key, (emotionCounts.get(key) || 0) + 1);
    }

    for (const quote of entry.keyQuotes || []) {
      const key = normalizeText(quote).toLowerCase();
      if (!key) continue;
      phraseCounts.set(key, (phraseCounts.get(key) || 0) + 1);
    }
  }

  const topEmotions = [...emotionCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name, count]) => ({ name: formatEmotionLabel(name), count, quotes: [] }));

  const recurringPhrases = [...phraseCounts.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([phrase, count]) => ({ phrase, count, evidence: [phrase] }));

  return {
    overallNarrative: "Your reflections show recurring emotional patterns with signs of gradual change over time.",
    trendSummary: first && latest
      ? `You move from \"${(first.keyQuotes || ["your earlier reflection"])[0]}\" toward \"${(latest.keyQuotes || ["your latest reflection"])[0]}\".`
      : "Add more reflections to reveal clearer trend direction.",
    topEmotions,
    recurringPhrases,
    firstVsLatest: {
      firstQuote: (first?.keyQuotes || [first?.text || "No first reflection quote available."])[0],
      latestQuote: (latest?.keyQuotes || [latest?.text || "No latest reflection quote available."])[0],
      shiftSummary: "Recent reflections show how your language is shifting over time.",
    },
    consistentSignals: recurringPhrases.slice(0, 3).map((item) => item.phrase),
    nextSteps: [
      "Track one repeated phrase and rewrite it using a more flexible perspective.",
      "Choose one recurring emotion and pair it with a 2-minute grounding action.",
      "At the end of each reflection, note one sentence that shows forward movement.",
    ],
  };
}

function buildLongTermInsightsMessages(reflectionData = []) {
  const payload = {
    reflections: (Array.isArray(reflectionData) ? reflectionData : []).map((entry) => ({
      date: entry.date,
      mode: entry.mode,
      text: normalizeText(entry.text).slice(0, 420),
      summary: normalizeText(entry.summary).slice(0, 220),
      emotions: Array.isArray(entry.emotions) ? entry.emotions.slice(0, 6) : [],
      keyQuotes: Array.isArray(entry.keyQuotes) ? entry.keyQuotes.slice(0, 6) : [],
      patternEvidence: Array.isArray(entry.patternEvidence) ? entry.patternEvidence.slice(0, 6) : [],
    })),
  };

  return [
    {
      role: "system",
      content: [
        "You are a long-term reflection insight analyst.",
        "Use only evidence in the provided reflection data.",
        "Focus on specific quotes, phrase-level patterns, emotional consistency, and direction of change from first to latest reflection.",
        "Return ONLY valid JSON with these keys:",
        "overallNarrative, trendSummary, topEmotions, recurringPhrases, firstVsLatest, consistentSignals, nextSteps.",
        "",
        "Requirements:",
        "- overallNarrative: 2-3 sentence synthesis grounded in specific language patterns",
        "- trendSummary: concise statement about direction of change over time",
        "- topEmotions: array of 3-5 objects {name, count, quotes}",
        "- recurringPhrases: array of 3-6 objects {phrase, count, evidence}",
        "- firstVsLatest: object {firstQuote, latestQuote, shiftSummary}",
        "- consistentSignals: 3-6 short bullets based on recurring evidence",
        "- nextSteps: 3-5 actionable suggestions tied to recurring patterns",
        "",
        "Do not use generic wellness advice unless tied to quotes in the data.",
        "No markdown. No extra keys.",
      ].join("\n"),
    },
    {
      role: "user",
      content: `Analyze this reflection timeline data:\n\n${JSON.stringify(payload, null, 2)}`,
    },
  ];
}

function parseLongTermInsightsResponse(raw = "", fallback = null) {
  const heuristic = fallback || buildHeuristicLongTermInsights([]);
  const parsed = tryParseJson(raw) || tryParseJson(extractFirstJsonObject(raw) || "") || {};

  const firstVsLatest = parsed.firstVsLatest && typeof parsed.firstVsLatest === "object"
    ? parsed.firstVsLatest
    : {};

  const topEmotions = Array.isArray(parsed.topEmotions)
    ? parsed.topEmotions
      .map((item) => ({
        name: formatEmotionLabel(item?.name || ""),
        count: Number(item?.count || 0),
        quotes: coerceStringArray(item?.quotes, []).slice(0, 4),
      }))
      .filter((item) => item.name)
    : [];

  const recurringPhrases = Array.isArray(parsed.recurringPhrases)
    ? parsed.recurringPhrases
      .map((item) => ({
        phrase: normalizeText(item?.phrase || ""),
        count: Number(item?.count || 0),
        evidence: coerceStringArray(item?.evidence, []).slice(0, 4),
      }))
      .filter((item) => item.phrase)
    : [];

  const output = {
    overallNarrative: normalizeText(parsed.overallNarrative) || heuristic.overallNarrative,
    trendSummary: normalizeText(parsed.trendSummary) || heuristic.trendSummary,
    topEmotions: topEmotions.length ? topEmotions : heuristic.topEmotions,
    recurringPhrases: recurringPhrases.length ? recurringPhrases : heuristic.recurringPhrases,
    firstVsLatest: {
      firstQuote: normalizeText(firstVsLatest.firstQuote) || heuristic.firstVsLatest?.firstQuote,
      latestQuote: normalizeText(firstVsLatest.latestQuote) || heuristic.firstVsLatest?.latestQuote,
      shiftSummary: normalizeText(firstVsLatest.shiftSummary) || heuristic.firstVsLatest?.shiftSummary,
    },
    consistentSignals: coerceStringArray(parsed.consistentSignals, heuristic.consistentSignals).slice(0, 6),
    nextSteps: coerceStringArray(parsed.nextSteps, heuristic.nextSteps).slice(0, 5),
  };

  return output;
}

async function analyzeLongTermInsights(reflectionData = []) {
  const normalized = (Array.isArray(reflectionData) ? reflectionData : [])
    .filter((entry) => entry && typeof entry === "object")
    .slice(-12);

  const heuristic = buildHeuristicLongTermInsights(normalized);
  if (!normalized.length) {
    return {
      kind: "long-term",
      structured: heuristic,
      raw: "",
      meta: {
        modelId: activeModelId.value,
        source: "heuristic",
      },
    };
  }

  try {
    if (!llmEngine.engine) {
      await Promise.race([
        llmEngine.init(),
        timeoutAfter(HYBRID_LLM_INIT_GRACE_MS),
      ]);
    }
  } catch {
    // continue with heuristic
  }

  let raw = "";
  let structured = heuristic;
  let source = "heuristic";

  if (llmEngine.engine) {
    const messages = buildLongTermInsightsMessages(normalized);
    try {
      raw = await Promise.race([
        llmEngine.sendMessage(messages, {
          temperature: 0.1,
          maxTokens: 700,
          responseFormat: { type: "json_object" },
        }),
        timeoutAfter(LONG_TERM_LLM_TIMEOUT_MS),
      ]) || "";
    } catch {
      raw = "";
    }

    if (raw) {
      structured = parseLongTermInsightsResponse(raw, heuristic);
      source = "hybrid+model";
    }
  }

  return {
    kind: "long-term",
    structured,
    raw,
    meta: {
      modelId: activeModelId.value,
      source,
      usedReflections: normalized.length,
    },
  };
}

function timeoutAfter(ms) {
  return new Promise((_, reject) => {
    window.setTimeout(() => {
      reject(new Error(`analysis-timeout-${ms}`));
    }, ms);
  });
}

async function analyzeSingleReflection(userInput = "", emotionalFocus = "stress", userFirstName = "") {
  const startedAt = Date.now();
  const normalizedInput = normalizeReflectionText(userInput);
  if (!normalizedInput) return;

  const hybridStructured = buildHybridSingleAnalysis(normalizedInput, emotionalFocus);
  let structured = hybridStructured;
  let raw = "";
  let source = "hybrid-sentence-mode";

  try {
    if (!llmEngine.engine) {
      await Promise.race([
        llmEngine.init(),
        timeoutAfter(HYBRID_LLM_INIT_GRACE_MS),
      ]);
    }
  } catch {
    // Continue with hybrid baseline if model is not ready in time.
  }

  if (llmEngine.engine) {
    const messages = buildSingleReflectionMessages(normalizedInput, emotionalFocus, userFirstName);
    try {
      raw = await Promise.race([
        llmEngine.sendMessage(messages, {
          temperature: 0.05,
          maxTokens: SINGLE_ANALYSIS_MAX_TOKENS,
          responseFormat: { type: "json_object" },
        }),
        timeoutAfter(HYBRID_LLM_RESPONSE_TIMEOUT_MS),
      ]) || "";
    } catch {
      raw = "";
    }

    if (raw) {
      const parsed = parseSingleReflectionResponse(raw);
      const merged = ensureThreePatternsAndReframes(parsed, hybridStructured, normalizedInput);
      structured = trimHybridStructuredCounts(merged, normalizedInput);
      source = "hybrid+model";
    }
  }

  if (!raw) {
    structured = trimHybridStructuredCounts(hybridStructured, normalizedInput);
  }

  structured.summary = buildWarmPersonalSummary(normalizedInput, userFirstName);
  structured.nextSteps = buildSpecificNextSteps(normalizedInput, emotionalFocus).slice(0, 3);
  structured.nextStep = buildSentenceAnchoredNextStep(normalizedInput, emotionalFocus, userFirstName);

  structured = personalizeStructuredForUser(structured, userFirstName);
  structured.nextSteps = Array.isArray(structured.nextSteps) ? structured.nextSteps.slice(0, 3) : [];

  const elapsed = Date.now() - startedAt;
  if (elapsed < HYBRID_MIN_VISIBLE_LOADING_MS) {
    await new Promise((resolve) => {
      window.setTimeout(resolve, HYBRID_MIN_VISIBLE_LOADING_MS - elapsed);
    });
  }

  const result = {
    kind: "single",
    structured,
    raw,
    meta: {
      modelId: activeModelId.value,
      inputLength: normalizedInput.length,
      mode: normalizeMode(emotionalFocus),
      source,
    },
  };

  emit("assistant-response", result);
  return result;
}

async function analyzeMultipleReflections(reflections = []) {
  const normalizedReflections = (Array.isArray(reflections) ? reflections : [])
    .map((entry) => normalizeReflectionText(entry))
    .filter(Boolean)
    .map((entry) => entry.slice(0, MAX_CHARS_PER_REFLECTION))
    .slice(0, MAX_REFLECTIONS_FOR_INSIGHTS);

  if (!normalizedReflections.length) return;

  const messages = buildMultiReflectionMessages(normalizedReflections);
  const raw = await llmEngine.sendMessage(messages, {
    temperature: 0.15,
    maxTokens: 520,
    responseFormat: { type: "json_object" },
  });
  const structured = parseMultiReflectionResponse(raw || "");

  emit("assistant-response", {
    kind: "multi",
    structured,
    raw: raw || "",
    meta: {
      modelId: activeModelId.value,
      usedReflections: normalizedReflections.length,
      maxReflections: MAX_REFLECTIONS_FOR_INSIGHTS,
    },
  });
}

async function sendMessage(userInput = "") {
  const messages = [
    {
      role: "system",
      content: "You are Reframe Coach, an AI assistant that helps users reflect on experiences and emotions with warmth and care. You speak with kind first-person empathy and direct second-person support, ask thoughtful questions, and offer gentle practical steps tailored to what the user shared."
    },
    {
      role: "user",
      content: userInput || ""
    },
  ];
  const raw = await llmEngine.sendMessage(messages, { temperature: 0.4, maxTokens: 350 });
  emit("assistant-response", {
    kind: "chat",
    raw: raw || "",
    structured: null,
    meta: { modelId: activeModelId.value },
  });
}

defineExpose({
  sendMessage,
  analyzeSingleReflection,
  analyzeMultipleReflections,
  analyzeLongTermInsights,
  maxReflectionsForInsights: MAX_REFLECTIONS_FOR_INSIGHTS,
  status,
  progressText,
  isEngineReady,
});
</script>

<template>
  <div class="flex justify-center items-center gap-2">
    <div class="llm-status-bar">
      <div class="llm-status-item">
        <p><strong>Engine ready: </strong></p>
        <p :class="isEngineReady ? 'ready' : 'not-ready'">{{ isEngineReady ? 'Yes' : 'No' }}</p>
      </div>
      <div class="llm-status-item">
        <p><strong>Progress: </strong></p>
        <p>{{ progressText || 'Initializing...' }}</p>
      </div>
      <div class="llm-status-item">
        <p><strong>State: </strong></p>
        <p>{{ status || 'Idle' }}</p>
      </div>
      <div class="llm-status-item">
        <p><strong>Model: </strong></p>
        <p>{{ activeModelId || 'Selecting...' }}</p>
      </div>
    </div>
    <img src="../assets/loading.gif" alt="Loading..." class="w-7 h-7 mx-auto" v-if="!isEngineReady" />
  </div>
</template>

<style scoped>
.llm-status-bar {
  display: flex;
  align-items: center;
  gap: 1rem;
  padding: 0.75rem;
  border: 1px solid rgba(18, 47, 65, 0.22);
  border-radius: 12px;
  background: #f4f9fe;
  color: #1a2f44;
}

.llm-status-item {
  font-size: 0.92rem;
}

.ready {
  color: #166534;
  font-weight: 600;
}

.not-ready {
  color: #ac2f24;
  font-weight: 600;
}
</style>
