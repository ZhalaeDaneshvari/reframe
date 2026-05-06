<script setup>
import { defineProps, defineEmits, computed } from "vue";

const props = defineProps({
    savedSessions: { type: Array, required: true },
    selectedSessionId: { type: [String, Number, null], default: null },
    formatDate: { type: Function, required: true },
    activeViewMode: { type: String, default: "reflect" },
});

const emit = defineEmits(["start-new-session", "select-session", "clear-history", "delete-session", "switch-view-mode"]);

function onStartNewSession() {
    emit("switch-view-mode", "reflect");
    emit("start-new-session");
}

function onShowInsights() {
    emit("switch-view-mode", "insights");
}

function onSelectSession(id) {
    emit("select-session", id);
}

function onClearHistory() {
    emit("clear-history");
}

function onDeleteSession(id) {
    emit("delete-session", id);
}

function formatSessionDateTime(isoString) {
    if (!isoString) return "";
    const date = new Date(isoString);
    return `${date.getMonth() + 1}/${date.getDate()}/${date.getFullYear()} · ${date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}`;
}

function getReflectionLabel(session, index) {
    const text = String(session.llmInput || "").trim();
    const words = text.split(/\s+/).slice(0, 6).join(" ");
    return words.length > 0 ? words : "(empty reflection)";
}
</script>

<template>
    <aside class="sidebar">
        <div class="brand-header">
            <img src="/favicon.svg" alt="Reframe logo" class="logo-box" />
            <div class="brand-text">
                <h2>Reframe</h2>
                <p>Reflection Coach</p>
            </div>
        </div>

        <div class="mode-toggle">
            <button class="toggle-btn" :class="props.activeViewMode === 'reflect' ? 'active' : 'inactive'" @click="onStartNewSession">Reframe</button>
            <button class="toggle-btn" :class="props.activeViewMode === 'insights' ? 'active' : 'inactive'" @click="onShowInsights">Long-term Insights</button>
        </div>

        <div class="sidebar-header">
            <h3>HISTORY</h3>
            <button v-if="savedSessions.length > 0" class="btn-clear-history" @click="onClearHistory">
                Clear All
            </button>
        </div>

        <ul class="session-list">
            <li v-if="savedSessions.length === 0" class="empty-state">No reflections saved yet.</li>
            <li v-for="(session, idx) in savedSessions" :key="session.id" class="session-item" :class="{ active: selectedSessionId === session.id }" @click="onSelectSession(session.id)">
                <div class="session-label">{{ getReflectionLabel(session, idx) }}</div>
                <div class="session-date">{{ formatSessionDateTime(session.createdAt) }}</div>
                <button class="btn-delete-single" @click.stop="onDeleteSession(session.id)" title="Delete session">×</button>
            </li>
        </ul>
    </aside>
</template>

<style scoped>
.sidebar {
    width: 320px;
    background: var(--sidebar-bg);
    border-right: 1px solid var(--border-color);
    padding: 2rem 1.5rem;
    display: flex;
    flex-direction: column;
    height: 100%;
    box-sizing: border-box;
    flex-shrink: 0;
}

.brand-header {
    display: flex;
    align-items: center;
    gap: 1rem;
    margin-bottom: 2rem;
}

.logo-box {
    width: 44px;
    height: 44px;
    display: block;
    object-fit: contain;
}

.brand-text h2 {
    font-family: var(--font-serif);
    margin: 0;
    font-size: 1.25rem;
    color: var(--text-main);
}

.brand-text p {
    margin: 0;
    font-size: 0.8rem;
    color: var(--text-muted);
}

.mode-toggle {
    display: flex;
    background: #8FA295;
    border-radius: 12px;
    padding: 4px;
    margin-bottom: 2rem;
}

.toggle-btn {
    flex: 1;
    padding: 0.75rem;
    border: none;
    border-radius: 10px;
    font-size: 0.9rem;
    font-weight: 500;
    cursor: pointer;
    font-family: var(--font-sans);
}

.toggle-btn.active {
    background: var(--primary-green);
    color: white;
    box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
}

.toggle-btn.inactive {
    background: transparent;
    color: white;
}

.sidebar-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
}

.sidebar-header h3 {
    margin: 0;
    font-size: 0.75rem;
    color: var(--text-muted);
    text-transform: uppercase;
    letter-spacing: 0.1em;
}

.btn-clear-history {
    background: none;
    border: none;
    color: #b05c5c;
    font-size: 0.75rem;
    cursor: pointer;
    font-weight: 600;
    padding: 0;
}

.btn-clear-history:hover {
    text-decoration: underline;
    color: #8c3636;
}

.session-list {
    list-style: none;
    padding: 0;
    margin: 0;
    display: flex;
    flex-direction: column;
    gap: 1rem;
    overflow-y: auto;
}

.session-item {
    padding: 1.2rem;
    border-radius: 12px;
    background: white;
    border: 1px solid var(--border-color);
    cursor: pointer;
    transition: border-color 0.2s ease;
    position: relative;
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
}

.session-item:hover {
    border-color: #C0CCC6;
}

.session-item.active {
    border-color: var(--primary-green);
    box-shadow: 0 4px 12px rgba(104, 128, 113, 0.1);
}

.session-label {
    font-weight: 600;
    font-size: 0.95rem;
    color: var(--text-main);
    word-break: break-word;
    line-height: 1.4;
}

.session-date {
    font-size: 0.8rem;
    color: #9AA7A0;
    display: flex;
    justify-content: space-between;
    align-items: center;
}

.btn-delete-single {
    background: transparent;
    border: none;
    color: #A0B0A8;
    font-size: 1.2rem;
    line-height: 1;
    cursor: pointer;
    padding: 0;
    margin: 0;
    transition: color 0.2s ease;
    align-self: flex-end;
}

.btn-delete-single:hover {
    color: #D9534F;
}

.empty-state {
    font-size: 0.9rem;
    color: var(--text-muted);
}
</style>
