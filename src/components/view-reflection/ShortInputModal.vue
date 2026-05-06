<script setup lang="ts">
interface Props {
  open: boolean;
  message: string;
}

const props = defineProps<Props>();
const emit = defineEmits<{ (e: "close"): void }>();
</script>

<template>
  <div v-if="props.open" class="analysis-modal" role="dialog" aria-modal="true" aria-labelledby="short-input-title">
    <div class="analysis-modal-backdrop" @click="emit('close')"></div>
    <div class="analysis-modal-content short-input-modal">
      <p class="analysis-modal-kicker">Add a little more detail</p>
      <h2 id="short-input-title" class="analysis-modal-title">Almost there</h2>
      <p class="analysis-modal-subtitle">{{ props.message }}</p>
      <button type="button" class="btn-begin-reflection" @click="emit('close')">Got it</button>
    </div>
  </div>
</template>
