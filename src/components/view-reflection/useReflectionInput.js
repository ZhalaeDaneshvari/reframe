import { computed, onBeforeUnmount, ref, watch } from "vue";

export function useReflectionInput({ props, emit, minReflectionSentences = 3, minAnalysisModalMs = 5000 }) {
    const activeInputTab = ref("voice");
    const emotionalFocus = ref("stressed");
    const isRunningAnalysis = ref(false);

    const showShortInputModal = ref(false);
    const shortInputWarningMessage = ref("");

    const analysisMessages = [
        "Reading what you shared and finding the key emotions...",
        "Analyzing patterns gently so your thoughts feel clearer...",
        "Crafting supportive, actionable next steps just for you...",
        "Preparing insights to help you feel more grounded and better.",
    ];
    const analysisMessageIndex = ref(0);
    let analysisMessageTimer = null;

    const currentReflectionInput = computed(() => {
        return (
            props.combinedInput ||
            props.typedInput ||
            props.formattedTranscript ||
            props.finalTranscript ||
            props.interimTranscript ||
            ""
        ).trim();
    });

    const hasCurrentReflectionInput = computed(() => Boolean(currentReflectionInput.value));

    const activeAnalysisMessage = computed(() => {
        return analysisMessages[analysisMessageIndex.value] || analysisMessages[0];
    });

    function countSentences(value = "") {
        const text = String(value || "").replace(/\s+/g, " ").trim();
        if (!text) return 0;

        const punctuated = text.match(/[^.!?]+[.!?]+/g) || [];
        if (punctuated.length >= 1) return punctuated.length;

        const roughChunks = text
            .split(/\n+/)
            .map((chunk) => chunk.trim())
            .filter(Boolean);

        if (roughChunks.length > 1) return roughChunks.length;

        const wordCount = text.split(/\s+/).filter(Boolean).length;
        return wordCount >= 45 ? 3 : wordCount >= 30 ? 2 : wordCount >= 10 ? 1 : 0;
    }

    const showKeepGoingHintText = computed(() => {
        return activeInputTab.value === "text" && countSentences(props.typedInput) < minReflectionSentences;
    });

    const showKeepGoingHintVoice = computed(() => {
        const voiceText = String(props.formattedTranscript || props.finalTranscript || props.interimTranscript || "");
        return activeInputTab.value === "voice" && countSentences(voiceText) < minReflectionSentences;
    });

    const lastSyncedVoiceText = ref("");

    watch(
        () => String(props.formattedTranscript || props.finalTranscript || props.interimTranscript || ""),
        (newVal) => {
            if (activeInputTab.value !== "voice") return;
            const voiceText = String(newVal || "");
            const currentTyped = String(props.typedInput || "");

            if (!currentTyped.trim() || currentTyped === lastSyncedVoiceText.value) {
                emit("update:typedInput", voiceText);
                lastSyncedVoiceText.value = voiceText;
            }
        }
    );

    watch(
        () => activeInputTab.value,
        (tab) => {
            if (tab !== "text") return;
            const voiceText = String(props.formattedTranscript || props.finalTranscript || props.interimTranscript || "");
            const currentTyped = String(props.typedInput || "");
            if (!currentTyped.trim() && voiceText.trim()) {
                emit("update:typedInput", voiceText);
                lastSyncedVoiceText.value = voiceText;
            }
        }
    );

    watch(isRunningAnalysis, (running) => {
        if (analysisMessageTimer) {
            clearInterval(analysisMessageTimer);
            analysisMessageTimer = null;
        }

        if (running) {
            analysisMessageIndex.value = 0;
            analysisMessageTimer = setInterval(() => {
                analysisMessageIndex.value = (analysisMessageIndex.value + 1) % analysisMessages.length;
            }, 2400);
        }
    });

    async function sendCombinedInputToLlm() {
        if (!hasCurrentReflectionInput.value) return;

        const sentenceCount = countSentences(currentReflectionInput.value);
        if (sentenceCount < minReflectionSentences) {
            const modeLabel = activeInputTab.value === "voice" ? "speak" : "type";
            shortInputWarningMessage.value = `Try to ${modeLabel} at least ${minReflectionSentences} sentences so we can better analyze your situation and give you stronger next steps and feedback.`;
            showShortInputModal.value = true;
            return;
        }

        if (typeof props.analyzeSingleReflection === "function") {
            isRunningAnalysis.value = true;
            const startedAt = Date.now();
            try {
                const analysis = await props.analyzeSingleReflection(
                    currentReflectionInput.value,
                    emotionalFocus.value,
                    props.userFirstName
                );
                emit("save-reflection-session", {
                    analysis: analysis || props.analysisResponse,
                    emotionalFocus: emotionalFocus.value,
                });
            } finally {
                const elapsed = Date.now() - startedAt;
                const remaining = minAnalysisModalMs - elapsed;
                if (remaining > 0) {
                    await new Promise((resolve) => setTimeout(resolve, remaining));
                }
                isRunningAnalysis.value = false;
            }
        }
    }

    function closeShortInputModal() {
        showShortInputModal.value = false;
    }

    onBeforeUnmount(() => {
        if (analysisMessageTimer) {
            clearInterval(analysisMessageTimer);
            analysisMessageTimer = null;
        }
    });

    return {
        activeInputTab,
        emotionalFocus,
        isRunningAnalysis,
        showKeepGoingHintText,
        showKeepGoingHintVoice,
        hasCurrentReflectionInput,
        activeAnalysisMessage,
        showShortInputModal,
        shortInputWarningMessage,
        sendCombinedInputToLlm,
        closeShortInputModal,
    };
}
