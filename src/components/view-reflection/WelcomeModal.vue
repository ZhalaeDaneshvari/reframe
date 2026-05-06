<script setup lang="ts">
import { ref, watch } from "vue";

interface Props {
  open: boolean;
  initialFirstName: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ (e: "submit", value: string): void }>();

const localName = ref("");

watch(
  () => props.open,
  (open) => {
    if (open) localName.value = String(props.initialFirstName || "");
  },
  { immediate: true }
);

function submit() {
  const normalized = String(localName.value || "").replace(/\s+/g, " ").trim();
  if (!normalized) return;
  emit("submit", normalized);
}
</script>

<template>
  <div v-if="props.open" class="analysis-modal" role="dialog" aria-modal="true" aria-labelledby="welcome-modal-title">
    <div class="analysis-modal-backdrop"></div>
    <form class="analysis-modal-content welcome-modal-content" @submit.prevent="submit">
      <p class="analysis-modal-kicker">Welcome to Reframe</p>
      <h2 id="welcome-modal-title" class="analysis-modal-title">A kind space to untangle what you are carrying.</h2>
      <p class="analysis-modal-subtitle">Reframe helps you pause and uses AI analysis to reflect on your feelings.</p>

      <div class="welcome-directions">
        <p><strong>How to use Reframe:</strong></p>
        <p>1. Choose voice or text and share what is on your mind honestly.</p>
        <p>2. Pick the emotion focus that fits this moment.</p>
        <p>3. After each saved reflection, use the top-right Notes sticky to capture key thoughts or action items.</p>
        <p>4. Start your reframe and get warm, personalized coaching, plus practical next steps.</p>
        <p>5. In Long-term Insights, review the yellow "Your Reflection Notes" section to see all notes aggregated by reflection.</p>
      </div>

      <label class="welcome-name-label" for="welcome-first-name">What is your first name?</label>
      <input id="welcome-first-name" v-model="localName" class="welcome-name-input" type="text" maxlength="32" autocomplete="given-name" placeholder="Enter your first name" />

      <button type="submit" class="btn-begin-reflection" :disabled="!localName.trim()">Start My Reframe</button>
    </form>
  </div>
</template>
