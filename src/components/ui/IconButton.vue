<script setup>
import { defineProps } from 'vue';
const props = defineProps({ label: { type: String, default: '' } });
</script>

<template>
    <button class="inline-flex items-center gap-2 px-3 py-1 border rounded bg-white text-sm text-gray-700 hover:bg-gray-50">
        <slot />
        <span v-if="label">{{ label }}</span>
    </button>
</template>
