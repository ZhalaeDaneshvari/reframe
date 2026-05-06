<script setup>
import { defineProps, computed } from 'vue';

const props = defineProps({
    longTermInsights: { type: Object, default: () => ({}) },
    userFirstName: { type: String, default: '' },
});

const insights = computed(() => props.longTermInsights || {});
const unlocked = computed(() => insights.value.unlocked);
const topEmotions = computed(() => insights.value.topEmotions || []);
const topPatterns = computed(() => insights.value.topPatterns || []);
const timeline = computed(() => insights.value.timeline || []);
const reflectionNotes = computed(() => insights.value.reflectionNotes || []);
const dominantModes = computed(() => insights.value.dominantModes || []);
const trendSummary = computed(() => insights.value.trendSummary || '');
const methods = computed(() => insights.value.methods || []);
const totalReflections = computed(() => insights.value.totalReflections || 0);
const reflectionsNeeded = computed(() => Math.max(0, insights.value.reflectionsNeeded || 0));
</script>

<template>
    <section class="w-full max-w-5xl mx-auto p-4 space-y-6">
        <header class="mb-6">
            <h2 class="text-3xl font-serif font-bold">Long-term Insights</h2>
            <p v-if="!unlocked" class="text-sm text-gray-600 mt-2">Complete {{ reflectionsNeeded }} more reflection{{ reflectionsNeeded === 1 ? '' : 's' }} to unlock long-term insights.</p>
            <p v-else class="text-sm text-gray-600 mt-2">Overview of patterns and growth across your {{ totalReflections }} reflection{{ totalReflections === 1 ? '' : 's' }}.</p>
        </header>

        <div v-if="unlocked" class="space-y-6">
            <!-- Trend Summary -->
            <div class="p-4 bg-gradient-to-r from-green-50 to-blue-50 border border-green-200 rounded-lg">
                <h3 class="font-semibold text-gray-800 mb-2">📈 Your Trend</h3>
                <p class="text-sm text-gray-700">{{ trendSummary }}</p>
            </div>

            <!-- Grid: Emotions, Patterns, Modes -->
            <div class="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div class="p-4 border border-gray-200 rounded-lg bg-white">
                    <h4 class="font-semibold text-gray-800 text-sm mb-3">💭 Top Emotions</h4>
                    <ul class="space-y-1 text-sm">
                        <li v-for="e in topEmotions.slice(0, 5)" :key="e.name" class="flex justify-between text-gray-700">
                            <span>{{ e.name }}</span>
                            <span class="text-gray-500">{{ e.percentage }}%</span>
                        </li>
                    </ul>
                </div>

                <div class="p-4 border border-gray-200 rounded-lg bg-white">
                    <h4 class="font-semibold text-gray-800 text-sm mb-3">🔄 Top Patterns</h4>
                    <ul class="space-y-1 text-sm">
                        <li v-for="p in topPatterns.slice(0, 5)" :key="p.name" class="text-gray-700">{{ p.name }}</li>
                    </ul>
                </div>

                <div class="p-4 border border-gray-200 rounded-lg bg-white">
                    <h4 class="font-semibold text-gray-800 text-sm mb-3">🎯 Reflection Modes</h4>
                    <ul class="space-y-1 text-sm">
                        <li v-for="m in dominantModes.slice(0, 5)" :key="m.name" class="flex justify-between text-gray-700">
                            <span>{{ m.name }}</span>
                            <span class="text-gray-500">{{ m.count }}×</span>
                        </li>
                    </ul>
                </div>
            </div>

            <!-- Next Steps / Methods -->
            <div class="p-4 bg-blue-50 border border-blue-200 rounded-lg">
                <h4 class="font-semibold text-gray-800 text-sm mb-3">🌱 Grounded Next Steps</h4>
                <ul class="space-y-2 text-sm text-gray-700">
                    <li v-for="(method, i) in methods.slice(0, 4)" :key="`method-${i}`" class="flex gap-2">
                        <span class="inline-block w-5 h-5 bg-blue-600 text-white rounded-full text-center leading-5 text-xs">{{ i + 1 }}</span>
                        <span>{{ method }}</span>
                    </li>
                </ul>
            </div>

            <!-- Timeline -->
            <div class="p-4 border border-gray-200 rounded-lg bg-white">
                <h4 class="font-semibold text-gray-800 text-sm mb-3">📅 Reflection Timeline</h4>
                <div class="space-y-3 max-h-96 overflow-y-auto">
                    <div v-for="entry in timeline.slice().reverse()" :key="entry.id" class="pb-3 border-b border-gray-100 last:border-b-0">
                        <div class="flex justify-between items-start mb-1">
                            <span class="text-xs font-semibold text-gray-700">{{ new Date(entry.date).toLocaleDateString() }}</span>
                            <span class="text-xs px-2 py-1 bg-gray-100 rounded">{{ entry.mode }}</span>
                        </div>
                        <p class="text-xs text-gray-600 italic">{{ entry.summary ? entry.summary.substring(0, 100) : '—' }}...</p>
                    </div>
                </div>
            </div>

            <!-- Aggregated Reflection Notes -->
            <div class="p-4 bg-yellow-50 border border-yellow-200 rounded-lg">
                <h4 class="font-semibold text-gray-800 text-sm mb-3">✍️ Your Reflection Notes</h4>
                <div v-if="reflectionNotes.length" class="space-y-3 max-h-80 overflow-y-auto">
                    <div v-for="note in reflectionNotes" :key="note.id" class="p-3 bg-white rounded border border-yellow-200">
                        <div class="flex justify-between items-start mb-1">
                            <span class="text-xs font-semibold text-gray-700">{{ note.label }}</span>
                            <span class="text-xs text-gray-500">{{ new Date(note.date).toLocaleDateString() }}</span>
                        </div>
                        <p class="text-xs text-gray-700 mb-1">{{ note.note }}</p>
                        <p class="text-xs text-gray-500">Updated {{ new Date(note.updatedAt).toLocaleString() }}</p>
                    </div>
                </div>
                <p v-else class="text-xs text-gray-500 italic">No reflection notes yet. Add notes while reflecting to see them here.</p>
            </div>
        </div>

        <div v-else class="p-6 text-center border-2 border-dashed border-gray-300 rounded-lg bg-gray-50">
            <p class="text-gray-600 mb-2">Keep reflecting to unlock deeper insights!</p>
            <p class="text-sm text-gray-500">You're {{ totalReflections }} of 3 reflections in.</p>
        </div>
    </section>
</template>
