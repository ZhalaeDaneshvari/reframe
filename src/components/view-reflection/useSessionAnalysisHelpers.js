import { computed } from "vue";

function dedupeBy(items = [], keyBuilder = () => "") {
    const seen = new Set();
    return items.filter((item) => {
        const key = String(keyBuilder(item) || "").trim().toLowerCase();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
    });
}

function isPlaceholderNextStep(value = "") {
    const text = String(value || "").replace(/[\r\n]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
    if (!text) return true;
    return [
        "no next step generated.",
        "write one concrete, realistic action you can complete today.",
        "choose one small, concrete action for the next 24 hours.",
        "no reframing reason generated.",
        "alternative thought not generated.",
    ].includes(text);
}

export function useSessionAnalysisHelpers({ props }) {
    const displayAnalysis = computed(() => {
        if (props.selectedSessionId && props.viewedSession) {
            return props.viewedSession.analysis;
        }
        return props.analysisResponse;
    });

    function getReflectionHeader(viewedSession) {
        if (!viewedSession?.emotionalFocus) return "YOUR REFLECTION";
        const focusName = viewedSession.emotionalFocus.charAt(0).toUpperCase() + viewedSession.emotionalFocus.slice(1);
        return `YOUR REFLECTION: ${focusName.toUpperCase()} MODE`;
    }

    function getRenderablePatterns(structured = {}) {
        const patterns = Array.isArray(structured?.patterns) ? structured.patterns : [];
        return dedupeBy(patterns, (item) => `${item?.name || ""}::${item?.description || ""}::${item?.evidence || ""}`);
    }

    function getRenderableReframes(structured = {}) {
        const reframing = Array.isArray(structured?.reframing) ? structured.reframing : [];
        return dedupeBy(reframing, (item) => `${item?.original || ""}::${item?.suggested || ""}::${item?.reason || ""}`);
    }

    function getPrimaryNextStep(structured = {}) {
        const candidates = [structured?.nextStep, ...(Array.isArray(structured?.nextSteps) ? structured.nextSteps : [])];
        const nextStep = candidates.find((value) => !isPlaceholderNextStep(value));
        return nextStep || "No next step generated.";
    }

    function getRenderableNextSteps(structured = {}) {
        const nextSteps = Array.isArray(structured?.nextSteps) ? structured.nextSteps : [];
        return nextSteps.filter((step) => !isPlaceholderNextStep(step));
    }

    return {
        displayAnalysis,
        getReflectionHeader,
        getRenderablePatterns,
        getRenderableReframes,
        getPrimaryNextStep,
        getRenderableNextSteps,
    };
}
