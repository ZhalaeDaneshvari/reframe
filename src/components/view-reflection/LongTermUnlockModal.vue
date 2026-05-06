<script setup lang="ts">
interface Props {
  open: boolean;
}

const props = defineProps<Props>();
const emit = defineEmits<{
  (e: "close"): void;
  (e: "open-insights"): void;
}>();
</script>

<template>
  <div v-if="props.open" class="analysis-modal" role="dialog" aria-modal="true" aria-labelledby="long-term-unlock-title">
    <div class="analysis-modal-backdrop" @click="emit('close')"></div>
    <div class="analysis-modal-content long-term-unlock-modal">
      <p class="analysis-modal-kicker">Long-term insights unlocked</p>
      <h2 id="long-term-unlock-title" class="analysis-modal-title">We heard you across your first 3 reflections.</h2>
      <p class="analysis-modal-subtitle">We recognized patterns in how you have been feeling, what has been hard, and where you are growing. We can now show deeper long-term insights about how you have been doing and what specific steps can help next.</p>
      <div class="long-term-unlock-actions">
        <button type="button" class="btn-outline" @click="emit('close')">Not now</button>
        <button type="button" class="btn-begin-reflection" @click="emit('open-insights')">Review progress over time</button>
      </div>
    </div>
  </div>
</template>
