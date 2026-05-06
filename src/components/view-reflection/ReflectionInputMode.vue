<script setup lang="ts">
import { nextTick, ref } from "vue";

interface Props {
  userFirstName: string;
  activeInputTab: string;
  emotionalFocus: string;
  typedInput: string;
  isSpeechSupported: boolean;
  isListening: boolean;
  isBusy: boolean;
  recognitionLanguage: string;
  permissionChipText: string;
  spokenClock: string;
  finalTranscript: string;
  interimTranscript: string;
  showKeepGoingHintText: boolean;
  showKeepGoingHintVoice: boolean;
  hasCurrentReflectionInput: boolean;
  isRunningAnalysis: boolean;
  activeAnalysisMessage: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: "update:activeInputTab", value: string): void;
  (e: "update:emotionalFocus", value: string): void;
  (e: "update:typedInput", value: string): void;
  (e: "update:recognitionLanguage", value: string): void;
  (e: "start-listening"): void;
  (e: "stop-listening"): void;
  (e: "clear-all"): void;
  (e: "begin-reframe"): void;
}>();

const typedInputRef = ref<HTMLTextAreaElement | null>(null);

function switchToTextEditFromVoiceClick() {
  emit("update:activeInputTab", "text");
  nextTick(() => {
    typedInputRef.value?.focus();
  });
}
</script>

<template>
  <div class="input-mode-container">
    <div class="header-centered">
      <span class="pill-badge">NEW REFRAME SESSION</span>
      <h1 class="serif-title">What's on your mind{{ props.userFirstName ? `, ${props.userFirstName}` : "" }}?</h1>
      <p class="italic-subtitle">Speak freely, and Reframe will provide a tailored emotional reflection for you.</p>
    </div>

    <div class="input-controls">
      <div class="input-toggle">
        <button class="toggle-btn" :class="{ active: props.activeInputTab === 'voice' }" @click="emit('update:activeInputTab', 'voice')">
          <span class="icon">🎤</span> Voice Input
        </button>
        <button class="toggle-btn" :class="{ active: props.activeInputTab === 'text' }" @click="emit('update:activeInputTab', 'text')">
          <span class="icon">T</span> Text Input
        </button>
      </div>
    </div>

    <div class="focus-selector">
      <label class="focus-label">What would you like to focus on?</label>
      <div class="focus-buttons">
        <button class="focus-btn" :class="{ active: props.emotionalFocus === 'stressed' }" @click="emit('update:emotionalFocus', 'stressed')">
          <span class="focus-icon">😤</span> Stressed
        </button>
        <button class="focus-btn" :class="{ active: props.emotionalFocus === 'anxious' }" @click="emit('update:emotionalFocus', 'anxious')">
          <span class="focus-icon">😰</span> Anxious
        </button>
        <button class="focus-btn" :class="{ active: props.emotionalFocus === 'overwhelmed' }" @click="emit('update:emotionalFocus', 'overwhelmed')">
          <span class="focus-icon">😵</span> Overwhelmed
        </button>
        <button class="focus-btn" :class="{ active: props.emotionalFocus === 'sad' }" @click="emit('update:emotionalFocus', 'sad')">
          <span class="focus-icon">😢</span> Sad
        </button>
        <button class="focus-btn" :class="{ active: props.emotionalFocus === 'confused' }" @click="emit('update:emotionalFocus', 'confused')">
          <span class="focus-icon">😕</span> Confused
        </button>
      </div>
    </div>

    <div v-if="props.activeInputTab === 'text'" class="main-input-box">
      <textarea ref="typedInputRef" :value="props.typedInput" placeholder="Start typing your reflection..." @input="(e) => emit('update:typedInput', (e.target as HTMLTextAreaElement).value)"></textarea>
      <p v-if="props.showKeepGoingHintText" class="input-tip keep-going">Keep going — add a few more sentences so we can give stronger feedback.</p>
      <p v-else class="input-tip">Tip: try to type at least 3 sentences so your feedback can be more specific and useful.</p>
    </div>

    <div v-if="props.activeInputTab === 'voice'" class="main-input-box voice-mode-box">
      <div v-if="!props.isSpeechSupported" class="warning">
        Web Speech API is not supported in this browser. Please use Text Input.
      </div>

      <div v-else class="voice-interface">
        <div class="voice-toolbar">
          <div class="voice-actions">
            <button class="btn-record" :class="{ 'is-recording': props.isListening }" :disabled="!props.isSpeechSupported || props.isBusy" @click="props.isListening ? emit('stop-listening') : emit('start-listening')">
              <span class="record-icon"></span>
              {{ props.isListening ? "Stop Recording" : (props.isBusy ? "Preparing..." : "Start Recording") }}
            </button>
            <button class="btn-clear" @click="emit('clear-all')">Clear</button>
            <button class="btn-edit" @click="switchToTextEditFromVoiceClick()">
              <span class="edit-icon" aria-hidden="true">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" focusable="false" role="img">
                  <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z" fill="currentColor" />
                  <path d="M20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z" fill="currentColor" />
                </svg>
              </span>
              Edit
            </button>
          </div>

          <div class="voice-settings">
            <select :value="props.recognitionLanguage" :disabled="props.isListening || props.isBusy" @change="(e) => emit('update:recognitionLanguage', (e.target as HTMLSelectElement).value)">
              <option value="en-US">English (US)</option>
              <option value="en-GB">English (UK)</option>
            </select>
          </div>
        </div>

        <div class="voice-status-bar">
          <span class="status-pill">{{ props.permissionChipText }}</span>
          <span v-if="props.isListening" class="status-pill timer pulse">Spoken time: {{ props.spokenClock }}</span>
        </div>

        <p v-if="props.showKeepGoingHintVoice" class="voice-duration-tip keep-going">Keep going — say a few more sentences so Reframe can provide better feedback.</p>
        <p v-else class="voice-duration-tip">Tip: try speaking at least 3 full sentences so your reflection has enough detail for stronger feedback.</p>

        <div class="transcript-display">
          <p v-if="props.finalTranscript || props.interimTranscript">
            {{ props.finalTranscript }} <span class="interim">{{ props.interimTranscript }}</span>
          </p>
          <p v-else class="placeholder-text">Press Start Recording and speak naturally. Your words will appear here...</p>
        </div>
      </div>
    </div>

    <button class="btn-begin-reflection" :disabled="!props.hasCurrentReflectionInput || props.isRunningAnalysis" @click="emit('begin-reframe')">
      {{ props.isRunningAnalysis ? "Analyzing..." : "Begin Reframe" }}
    </button>

    <div v-if="props.isRunningAnalysis" class="analysis-modal" role="status" aria-live="polite" aria-label="Reflection analysis in progress">
      <div class="analysis-modal-backdrop"></div>
      <div class="analysis-modal-content">
        <div class="analysis-breath-ring" aria-hidden="true">
          <div class="analysis-breath-core"></div>
        </div>
        <p class="analysis-modal-kicker">Take a gentle breath</p>
        <h2 class="analysis-modal-title">Holding space for your thoughts</h2>
        <p class="analysis-modal-subtitle">{{ props.activeAnalysisMessage }}</p>
        <div class="analysis-progress-track" aria-hidden="true">
          <div class="analysis-progress-fill"></div>
        </div>
        <p class="analysis-modal-note">You are doing something kind for yourself right now.</p>
      </div>
    </div>
  </div>
</template>
