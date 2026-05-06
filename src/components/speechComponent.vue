<script setup>
import { computed, onBeforeUnmount, onMounted, ref, watch } from "vue";

const STORAGE_KEY = "speech-capture-draft-v1";

const SpeechRecognitionCtor =
	typeof window !== "undefined"
		? window.SpeechRecognition || window.webkitSpeechRecognition
		: null;

const isSpeechSupported = ref(Boolean(SpeechRecognitionCtor));
const isListening = ref(false);
const isBusy = ref(false);
const micPermissionState = ref("unknown");
const recognitionLanguage = ref("en-US");
const finalTranscript = ref("");
const interimTranscript = ref("");
const typedInput = ref("");
const errorMessage = ref("");

const accumulatedSpokenSeconds = ref(0);
const activeSessionSeconds = ref(0);
const finalSegmentCount = ref(0);
const cumulativeConfidence = ref(0);

let recognition = null;
let timerIntervalId = null;
let activeSessionStartedAt = null;

const totalSpokenSeconds = computed(
	() => accumulatedSpokenSeconds.value + activeSessionSeconds.value
);

const recognitionLanguageLabel = computed(() => {
	if (recognitionLanguage.value === "en-US") return "English (US)";
	if (recognitionLanguage.value === "en-GB") return "English (UK)";
	if (recognitionLanguage.value === "es-ES") return "Spanish";
	if (recognitionLanguage.value === "fr-FR") return "French";
	return recognitionLanguage.value;
});

const liveTranscript = computed(() => {
	const merged = `${finalTranscript.value} ${interimTranscript.value}`.trim();
	return merged.replace(/\s+/g, " ");
});

function formatForLlmInput(text) {
	if (!text) return "";

	const noNewlineNoise = text
		.replace(/[\r\n]+/g, " ")
		.replace(/\s+/g, " ")
		.trim();

	const punctuated = noNewlineNoise.replace(/\s+([,.!?;:])/g, "$1");

	if (!punctuated) return "";

	const first = punctuated.charAt(0).toUpperCase();
	const rest = punctuated.slice(1);
	const withCasing = `${first}${rest}`;

	return /[.!?]$/.test(withCasing) ? withCasing : `${withCasing}.`;
}

const formattedTranscript = computed(() => formatForLlmInput(liveTranscript.value));

const combinedInput = computed(() => {
	const speechText = formattedTranscript.value.trim();
	const typedText = typedInput.value.trim();

	if (typedText && speechText) {
		return [
			"User reflection (typed):",
			typedText,
			"",
			"User reflection (speech transcript, cleaned for LLM):",
			speechText,
		].join("\n");
	}

	if (speechText) {
		return ["User reflection (speech transcript, cleaned for LLM):", speechText].join("\n");
	}

	if (typedText) {
		return ["User reflection (typed):", typedText].join("\n");
	}

	return "";
});

const exportPayload = computed(() => ({
	createdAt: new Date().toISOString(),
	source: {
		speechSupported: isSpeechSupported.value,
		language: recognitionLanguage.value,
	},
	timing: {
		spokenSeconds: totalSpokenSeconds.value,
		finalSegmentCount: finalSegmentCount.value,
	},
	transcript: {
		final: finalTranscript.value.trim(),
		interim: interimTranscript.value.trim(),
		combined: liveTranscript.value,
		formattedForLlm: formattedTranscript.value,
	},
	typedInput: typedInput.value,
	llmInput: combinedInput.value,
	quality: {
		wordCount: transcriptWordCount.value,
		averageConfidencePercent: averageConfidence.value,
	},
}));

const transcriptWordCount = computed(() => {
	const text = liveTranscript.value.trim();
	if (!text) return 0;
	return text.split(/\s+/).filter(Boolean).length;
});

const averageConfidence = computed(() => {
	if (!finalSegmentCount.value) return null;
	return Math.round((cumulativeConfidence.value / finalSegmentCount.value) * 100);
});

const permissionChipText = computed(() => {
	if (micPermissionState.value === "granted") return "Mic permission granted";
	if (micPermissionState.value === "denied") return "Mic permission denied";
	if (micPermissionState.value === "prompt") return "Mic permission required";
	return "Mic permission status unknown";
});

function formatClock(totalSeconds) {
	const minutes = Math.floor(totalSeconds / 60)
		.toString()
		.padStart(2, "0");
	const seconds = Math.floor(totalSeconds % 60)
		.toString()
		.padStart(2, "0");
	return `${minutes}:${seconds}`;
}

const spokenClock = computed(() => formatClock(totalSpokenSeconds.value));

function startTimer() {
	if (timerIntervalId) return;

	activeSessionStartedAt = Date.now();
	activeSessionSeconds.value = 0;

	timerIntervalId = window.setInterval(() => {
		if (!activeSessionStartedAt) return;
		activeSessionSeconds.value = Math.floor((Date.now() - activeSessionStartedAt) / 1000);
	}, 200);
}

function stopTimer() {
	if (timerIntervalId) {
		window.clearInterval(timerIntervalId);
		timerIntervalId = null;
	}

	if (activeSessionStartedAt) {
		accumulatedSpokenSeconds.value += activeSessionSeconds.value;
	}

	activeSessionStartedAt = null;
	activeSessionSeconds.value = 0;
}

function setupRecognition() {
	if (!SpeechRecognitionCtor || recognition) return;

	recognition = new SpeechRecognitionCtor();
	recognition.continuous = true;
	recognition.interimResults = true;
	recognition.maxAlternatives = 1;
	recognition.lang = recognitionLanguage.value;

	recognition.onstart = () => {
		errorMessage.value = "";
		isListening.value = true;
		startTimer();
	};

	recognition.onresult = (event) => {
		let nextInterim = "";

		for (let i = event.resultIndex; i < event.results.length; i += 1) {
			const result = event.results[i];
			const text = result[0]?.transcript ?? "";

			if (result.isFinal) {
				finalTranscript.value = `${finalTranscript.value} ${text}`.trim();
				if (typeof result[0]?.confidence === "number") {
					cumulativeConfidence.value += result[0].confidence;
					finalSegmentCount.value += 1;
				}
			} else {
				nextInterim += `${text} `;
			}
		}

		interimTranscript.value = nextInterim.trim();
	};

	recognition.onerror = (event) => {
		if (event.error === "not-allowed" || event.error === "service-not-allowed") {
			micPermissionState.value = "denied";
			errorMessage.value =
				"Microphone access was blocked. Enable microphone permission in browser/site settings and try again.";
			return;
		}

		if (event.error === "no-speech") {
			errorMessage.value = "No speech detected. Try speaking a little closer to your microphone.";
			return;
		}

		errorMessage.value = `Speech recognition error: ${event.error}`;
	};

	recognition.onend = () => {
		isListening.value = false;
		stopTimer();
	};
}

async function syncMicrophonePermissionState() {
	if (typeof navigator === "undefined") return;
	if (!navigator.permissions?.query) return;

	try {
		const status = await navigator.permissions.query({ name: "microphone" });
		micPermissionState.value = status.state;
		status.onchange = () => {
			micPermissionState.value = status.state;
		};
	} catch {
		// Safari and some Chromium variants may not expose microphone via Permissions API.
	}
}

async function ensureMicrophonePermission() {
	if (typeof navigator === "undefined") return false;
	if (!navigator.mediaDevices?.getUserMedia) {
		errorMessage.value =
			"This browser does not expose microphone permission APIs. Try a recent Chrome, Edge, or Safari version.";
		return false;
	}

	try {
		const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
		stream.getTracks().forEach((track) => track.stop());
		micPermissionState.value = "granted";
		return true;
	} catch {
		micPermissionState.value = "denied";
		errorMessage.value =
			"Microphone permission was denied. Allow access in browser settings and retry.";
		return false;
	}
}

async function startListening() {
	if (!isSpeechSupported.value) return;
	if (isListening.value || isBusy.value) return;

	isBusy.value = true;

	setupRecognition();
	if (!recognition) {
		isBusy.value = false;
		return;
	}

	if (micPermissionState.value !== "granted") {
		const granted = await ensureMicrophonePermission();
		if (!granted) {
			isBusy.value = false;
			return;
		}
	}

	errorMessage.value = "";
	recognition.lang = recognitionLanguage.value;

	try {
		recognition.start();
	} catch {
		// Some engines throw if start is called repeatedly.
	} finally {
		isBusy.value = false;
	}
}

function stopListening() {
	if (!recognition) return;
	recognition.stop();
}

function clearAll() {
	stopListening();
	finalTranscript.value = "";
	interimTranscript.value = "";
	typedInput.value = "";
	accumulatedSpokenSeconds.value = 0;
	activeSessionSeconds.value = 0;
	finalSegmentCount.value = 0;
	cumulativeConfidence.value = 0;
	errorMessage.value = "";
}

function triggerDownload(filename, content, contentType) {
	const blob = new Blob([content], { type: contentType });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	document.body.appendChild(anchor);
	anchor.click();
	document.body.removeChild(anchor);
	URL.revokeObjectURL(url);
}

function buildTimestamp() {
	return new Date().toISOString().replace(/[:.]/g, "-");
}

function downloadJson() {
	const payload = JSON.stringify(exportPayload.value, null, 2);
	triggerDownload(`transcript-${buildTimestamp()}.json`, payload, "application/json");
}

function downloadMarkdown() {
	const payload = exportPayload.value;
	const md = [
		"# Speech Capture",
		"",
		`- Created: ${payload.createdAt}`,
		`- Spoken seconds: ${payload.timing.spokenSeconds}`,
		`- Language: ${payload.source.language}`,
		"",
		"## Typed Input",
		"",
		payload.typedInput || "(none)",
		"",
		"## Speech Transcript",
		"",
		payload.transcript.formattedForLlm || "(none)",
		"",
		"## LLM Input",
		"",
		payload.llmInput || "(none)",
		"",
	].join("\n");

	triggerDownload(`transcript-${buildTimestamp()}.md`, md, "text/markdown");
}

function restoreDraft() {
	const raw = localStorage.getItem(STORAGE_KEY);
	if (!raw) return;

	try {
		const draft = JSON.parse(raw);
		finalTranscript.value = draft.finalTranscript || "";
		interimTranscript.value = "";
		typedInput.value = draft.typedInput || "";
		accumulatedSpokenSeconds.value = Number(draft.accumulatedSpokenSeconds || 0);
		finalSegmentCount.value = Number(draft.finalSegmentCount || 0);
		cumulativeConfidence.value = Number(draft.cumulativeConfidence || 0);
	} catch {
		localStorage.removeItem(STORAGE_KEY);
	}
}

function persistDraft() {
	const draft = {
		finalTranscript: finalTranscript.value,
		typedInput: typedInput.value,
		accumulatedSpokenSeconds: accumulatedSpokenSeconds.value,
		finalSegmentCount: finalSegmentCount.value,
		cumulativeConfidence: cumulativeConfidence.value,
	};
	localStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
}

watch(
	[finalTranscript, typedInput, accumulatedSpokenSeconds, finalSegmentCount, cumulativeConfidence],
	() => {
		persistDraft();
	},
	{ deep: false }
);

onMounted(() => {
	restoreDraft();
	syncMicrophonePermissionState();
});

onBeforeUnmount(() => {
	stopListening();
	stopTimer();

	if (recognition) {
		recognition.onstart = null;
		recognition.onresult = null;
		recognition.onerror = null;
		recognition.onend = null;
		recognition = null;
	}
});
</script>

<template>
	<section class="speech-panel">
		<header class="panel-header">
			<div>
				<p class="eyebrow">Sprint 2 Speech Capture</p>
				<h1>Reflection Coach</h1>
			</div>
			<div class="stat-box">
				<p class="stat-label">Words captured</p>
				<p class="stat-value">{{ transcriptWordCount }}</p>
			</div>
		</header>

		<div class="status-row">
			<span class="chip" :class="isListening ? 'chip-live' : 'chip-idle'">
				{{ isListening ? "Recording live" : "Ready to record" }}
			</span>
			<span class="chip chip-timer">Spoken time {{ spokenClock }}</span>
			<span class="chip" :class="micPermissionState === 'granted' ? 'chip-perm-ok' : 'chip-perm-warn'">
				{{ permissionChipText }}
			</span>
			<span class="chip chip-lang">Language {{ recognitionLanguageLabel }}</span>
			<span class="chip chip-confidence">
				Accuracy {{ averageConfidence !== null ? `${averageConfidence}% avg confidence` : "waiting for speech" }}
			</span>
		</div>

		<div v-if="!isSpeechSupported" class="warning">
			Web Speech API is not supported in this browser. Typed reflections still work and can be exported.
		</div>

		<p v-if="errorMessage" class="error">{{ errorMessage }}</p>

		<div class="controls card">
			<div class="field">
				<label for="lang">Speech language</label>
				<select id="lang" v-model="recognitionLanguage" :disabled="isListening || !isSpeechSupported || isBusy">
					<option value="en-US">English (US)</option>
					<option value="en-GB">English (UK)</option>
					<option value="es-ES">Spanish</option>
					<option value="fr-FR">French</option>
				</select>
			</div>

			<div class="button-row">
				<button
					type="button"
					class="primary"
					:disabled="isListening || !isSpeechSupported || isBusy"
					@click="startListening"
				>
					{{ isBusy ? "Preparing mic..." : "Start recording" }}
				</button>
				<button type="button" class="secondary" :disabled="!isListening" @click="stopListening">
					Stop recording
				</button>
				<button type="button" class="danger" @click="clearAll">Clear all</button>
			</div>
		</div>

		<div class="grid">
			<article class="card">
				<h2>Live transcript</h2>
				<p class="box">{{ liveTranscript || "Press Start recording and speak naturally." }}</p>
			</article>

			<article class="card">
				<h2>Typed input</h2>
				<textarea
					v-model="typedInput"
					rows="8"
					placeholder="Type additional thoughts here. This will merge with speech transcript for the LLM."
				/>
			</article>
		</div>

		<div class="grid two-stack">
			<article class="card">
				<h2>LLM-formatted speech transcript</h2>
				<pre class="box">{{ formattedTranscript || "No speech transcript yet." }}</pre>
			</article>

			<article class="card">
				<h2>Combined LLM input preview</h2>
				<pre class="box">{{ combinedInput || "No input captured yet." }}</pre>
			</article>
		</div>

		<div class="export-row">
			<button type="button" class="secondary" @click="downloadJson">Download JSON</button>
			<button type="button" class="secondary" @click="downloadMarkdown">Download Markdown</button>
		</div>
	</section>
</template>

<style scoped>
.speech-panel {
	--panel-text: #1a2330;
	--panel-card: rgba(255, 255, 255, 0.74);
	--panel-border: rgba(18, 47, 65, 0.18);
	--panel-accent: #0d6e6e;
	--panel-danger: #a12f2f;

	max-width: 1060px;
	margin: 2rem auto;
	padding: 1.4rem;
	color: var(--panel-text);
	border: 1px solid var(--panel-border);
	border-radius: 22px;
	backdrop-filter: blur(8px);
	box-shadow: 0 30px 55px rgba(9, 19, 28, 0.17);
	background:
		radial-gradient(circle at 8% -20%, rgba(250, 179, 137, 0.75) 0%, rgba(250, 179, 137, 0) 55%),
		radial-gradient(circle at 100% 0%, rgba(146, 208, 221, 0.65) 0%, rgba(146, 208, 221, 0) 47%),
		linear-gradient(140deg, #f7f3ea 0%, #f1f8fb 55%, #eef7f2 100%);
}

.panel-header {
	display: flex;
	justify-content: space-between;
	align-items: flex-start;
	gap: 0.8rem;
	margin-bottom: 1rem;
}

.eyebrow {
	margin: 0;
	font-size: 0.78rem;
	letter-spacing: 0.1em;
	font-weight: 700;
	text-transform: uppercase;
	color: #0e6a6a;
}

.panel-header h1 {
	margin: 0;
	font-size: clamp(1.45rem, 2vw, 1.95rem);
	line-height: 1.12;
}

.subtitle {
	margin: 0.35rem 0 0;
	max-width: 62ch;
	color: #314457;
}

.stat-box {
	min-width: 160px;
	padding: 0.8rem 1rem;
	border-radius: 14px;
	background: rgba(255, 255, 255, 0.72);
	border: 1px solid rgba(13, 110, 110, 0.24);
	text-align: right;
}

.stat-label {
	margin: 0;
	font-size: 0.78rem;
	text-transform: uppercase;
	letter-spacing: 0.08em;
	color: #275f67;
}

.stat-value {
	margin: 0.15rem 0 0;
	font-size: 1.4rem;
	font-weight: 700;
}

.status-row {
	display: flex;
	gap: 0.55rem;
	flex-wrap: wrap;
	margin-bottom: 1rem;
}

.chip {
	display: inline-flex;
	align-items: center;
	border-radius: 999px;
	padding: 0.38rem 0.72rem;
	font-size: 0.84rem;
	font-weight: 600;
	border: 1px solid rgba(24, 53, 70, 0.2);
	background: rgba(255, 255, 255, 0.78);
}

.chip-live {
	background: #e3f8ec;
	border-color: #1f9f67;
	color: #136645;
}

.chip-idle {
	background: #eef2f7;
	border-color: #8a9aab;
}

.chip-timer {
	background: #fff8e8;
	border-color: #d98a33;
	color: #8c4f10;
}

.chip-perm-ok {
	background: #e7f7ee;
	border-color: #2b8f63;
	color: #1e6446;
}

.chip-perm-warn {
	background: #fff3e6;
	border-color: #c9882c;
	color: #7e4f15;
}

.chip-lang {
	background: #eef6ff;
	border-color: #5e8ec0;
	color: #285780;
}

.chip-confidence {
	background: #e8f6f7;
	border-color: #4f9fb2;
	color: #235d6b;
}

.warning {
	border: 1px solid #d3872d;
	background: #fff6e9;
	padding: 0.75rem 0.85rem;
	border-radius: 12px;
	margin-bottom: 1rem;
}

.error {
	margin: 0 0 1rem;
	border: 1px solid #cd7b7b;
	background: #ffecec;
	color: #7f2222;
	padding: 0.7rem 0.85rem;
	border-radius: 12px;
}

.card {
	background: var(--panel-card);
	border: 1px solid var(--panel-border);
	border-radius: 16px;
	box-shadow: 0 10px 20px rgba(20, 35, 45, 0.06);
}

.controls {
	display: flex;
	flex-wrap: wrap;
	justify-content: space-between;
	gap: 0.8rem;
	align-items: center;
	padding: 0.9rem;
	margin-bottom: 0.95rem;
}

.field {
	display: flex;
	flex-direction: column;
	gap: 0.35rem;
}

.field label {
	font-size: 0.85rem;
	font-weight: 600;
	color: #325166;
}

.button-row {
	display: flex;
	gap: 0.55rem;
	flex-wrap: wrap;
}

select,
button,
textarea {
	border: 1px solid rgba(39, 71, 90, 0.24);
	border-radius: 11px;
	padding: 0.6rem 0.7rem;
	font: inherit;
}

button {
	font-weight: 650;
	cursor: pointer;
	transition:
		transform 120ms ease,
		box-shadow 120ms ease,
		background-color 120ms ease;
}

button.primary {
	background: linear-gradient(135deg, #147f7f, #0f696b);
	color: #fff;
}

button.secondary {
	background: #f4f8fb;
	color: #1e4257;
}

button:not(:disabled):hover {
	transform: translateY(-1px);
	box-shadow: 0 7px 16px rgba(20, 56, 74, 0.16);
}

button:disabled {
	background: #a4b0bc;
	color: #f8fafc;
	cursor: not-allowed;
	box-shadow: none;
	transform: none;
}

button.danger {
	background: var(--panel-danger);
	color: #fff;
}

.grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	gap: 0.95rem;
}

article {
	padding: 0.95rem;
}

article h2 {
	margin: 0;
	font-size: 1.02rem;
	color: #1d3a4e;
}

.box {
	margin: 0.65rem 0 0;
	min-height: 128px;
	white-space: pre-wrap;
	border: 1px solid rgba(26, 52, 68, 0.18);
	border-radius: 12px;
	padding: 0.78rem;
	background: rgba(255, 255, 255, 0.86);
	line-height: 1.45;
}

textarea {
	width: 100%;
	min-height: 128px;
	margin-top: 0.65rem;
	background: rgba(255, 255, 255, 0.92);
	resize: vertical;
}

.two-stack {
	margin-top: 0.95rem;
}

.export-row {
	margin-top: 1rem;
	display: flex;
	gap: 0.65rem;
	flex-wrap: wrap;
}

@media (max-width: 780px) {
	.speech-panel {
		margin: 0.8rem;
		padding: 1rem;
	}

	.panel-header {
		flex-direction: column;
	}

	.stat-box {
		text-align: left;
		width: 100%;
	}

	.controls {
		align-items: stretch;
	}

	.button-row {
		width: 100%;
	}

	.button-row button {
		flex: 1;
	}

	.grid {
		grid-template-columns: 1fr;
	}
}
</style>
