<script setup>
import { defineProps, defineEmits, computed, ref, watch, nextTick } from 'vue';

const MIN_REFLECTION_SENTENCES = 3;

const props = defineProps({
    isSpeechSupported: { type: Boolean, required: true },
    isListening: { type: Boolean, required: true },
    isBusy: { type: Boolean, required: true },
    permissionChipText: { type: String, required: true },
    spokenClock: { type: String, required: true },
    finalTranscript: { type: String, required: true },
    interimTranscript: { type: String, required: true },
    formattedTranscript: { type: String, required: true },
    typedInput: { type: String, required: true },
    recognitionLanguage: { type: String, required: true },
    userFirstName: { type: String, default: '' },
});

const emit = defineEmits(['update:typedInput', 'update:recognitionLanguage', 'start-listening', 'stop-listening', 'clear-all']);

const activeInputTab = ref('voice');
const emotionalFocus = ref('stressed');
const typedInputRef = ref(null);
const lastSyncedVoiceText = ref('');

function countSentences(text = '') {
    const trimmed = String(text || '').replace(/\s+/g, ' ').trim();
    if (!trimmed) return 0;
    const punctuated = trimmed.match(/[^.!?]+[.!?]+/g) || [];
    if (punctuated.length >= 1) return punctuated.length;
    const chunks = trimmed.split(/\n+/).map(c => c.trim()).filter(Boolean);
    if (chunks.length > 1) return chunks.length;
    const words = trimmed.split(/\s+/).filter(Boolean).length;
    return words >= 45 ? 3 : words >= 30 ? 2 : words >= 10 ? 1 : 0;
}

const showKeepGoingHintText = computed(() => {
    return activeInputTab.value === 'text' && countSentences(props.typedInput) < MIN_REFLECTION_SENTENCES;
});

const showKeepGoingHintVoice = computed(() => {
    const voiceText = String(props.formattedTranscript || props.finalTranscript || props.interimTranscript || '');
    return activeInputTab.value === 'voice' && countSentences(voiceText) < MIN_REFLECTION_SENTENCES;
});

watch(() => String(props.formattedTranscript || props.finalTranscript || props.interimTranscript || ''), (newVal) => {
    if (activeInputTab.value !== 'voice') return;
    const voiceText = String(newVal || '');
    const currentTyped = String(props.typedInput || '');
    if (!currentTyped.trim() || currentTyped === lastSyncedVoiceText.value) {
        emit('update:typedInput', voiceText);
        lastSyncedVoiceText.value = voiceText;
    }
});

watch(() => activeInputTab.value, (tab) => {
    if (tab !== 'text') return;
    nextTick(() => typedInputRef.value?.focus?.());
    const voiceText = String(props.formattedTranscript || props.finalTranscript || props.interimTranscript || '');
    const currentTyped = String(props.typedInput || '');
    if (!currentTyped.trim() && voiceText.trim()) {
        emit('update:typedInput', voiceText);
        lastSyncedVoiceText.value = voiceText;
    }
});

function switchToText() {
    activeInputTab.value = 'text';
}
</script>

<template>
    <section class="w-full max-w-3xl mx-auto p-4">
        <header class="mb-6">
            <div class="inline-block bg-green-100 text-green-800 px-3 py-1 rounded-full text-xs font-semibold">NEW REFRAME SESSION</div>
            <h1 class="mt-3 text-3xl font-serif font-bold">What's on your mind{{ props.userFirstName ? `, ${props.userFirstName}` : '' }}?</h1>
            <p class="text-sm text-gray-600 mt-2">Speak freely, and Reframe will provide a tailored emotional reflection for you.</p>
        </header>

        <div class="mb-4 flex gap-2">
            <button @click="activeInputTab = 'voice'" :class="activeInputTab === 'voice' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-800 border'" class="px-4 py-2 rounded-lg font-medium transition">🎤 Voice Input</button>
            <button @click="activeInputTab = 'text'" :class="activeInputTab === 'text' ? 'bg-green-600 text-white' : 'bg-gray-100 text-gray-800 border'" class="px-4 py-2 rounded-lg font-medium transition">T Text Input</button>
        </div>

        <div class="mb-4 p-3 max-w-sm space-y-1">
            <label class="text-xs font-semibold text-gray-700">What's your focus?</label>
            <div class="flex gap-2 flex-wrap">
                <button v-for="mood in ['stressed', 'anxious', 'overwhelmed', 'sad']" :key="mood" @click="emotionalFocus = mood" :class="emotionalFocus === mood ? 'ring-2 ring-green-500' : ''" class="text-sm px-2 py-1 bg-gray-100 rounded hover:bg-gray-200">{{ mood }}</button>
            </div>
        </div>

        <div v-if="activeInputTab === 'text'" class="space-y-2">
            <textarea ref="typedInputRef" :value="props.typedInput" @input="(e) => emit('update:typedInput', e.target.value)" class="w-full p-3 border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-green-400" rows="8" placeholder="Start typing your reflection..."></textarea>
            <div class="flex justify-between items-center">
                <p v-if="showKeepGoingHintText" class="text-xs text-amber-600 font-medium">✨ Keep going — add a few more sentences so we can give stronger feedback.</p>
                <p v-else class="text-xs text-gray-500">Tip: aim for at least 3 sentences for more specific feedback.</p>
                <span class="text-xs text-gray-400">{{ props.typedInput.length }} chars</span>
            </div>
        </div>

        <div v-else class="space-y-3">
            <div class="flex items-center justify-between">
                <div class="flex items-center gap-2">
                    <button @click="props.isListening ? emit('stop-listening') : emit('start-listening')" :disabled="!props.isSpeechSupported || props.isBusy" class="px-3 py-2 rounded-full bg-green-600 text-white">{{ props.isListening ? 'Stop Recording' : (props.isBusy ? 'Preparing...' : 'Start Recording') }}</button>
                    <button @click="emit('clear-all')" class="px-3 py-2 border rounded">Clear</button>
                    <button @click="switchToText" class="px-3 py-2 border rounded flex items-center gap-2">
                        <svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M3 17.25V21h3.75L17.81 9.94l-3.75-3.75L3 17.25z" />
                            <path d="M20.71 7.04a1.003 1.003 0 0 0 0-1.42l-2.34-2.34a1.003 1.003 0 0 0-1.42 0l-1.83 1.83 3.75 3.75 1.84-1.82z" />
                        </svg>
                        Edit
                    </button>
                </div>
                <div class="text-sm text-gray-600">{{ permissionChipText }} <span v-if="props.isListening" class="ml-2">Spoken: {{ spokenClock }}</span></div>
            </div>

            <div class="p-3 border rounded min-h-[120px]">
                <p v-if="props.finalTranscript || props.interimTranscript" class="whitespace-pre-wrap">{{ props.finalTranscript }} <span class="text-gray-500">{{ props.interimTranscript }}</span></p>
                <p v-else class="text-gray-400">Press Start Recording and speak naturally. Your words will appear here...</p>
            </div>
        </div>
    </section>
</template>

<style scoped>
.font-serif {
    font-family: 'Lora', serif;
}
</style>
