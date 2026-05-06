<script setup>
import { defineProps, defineEmits, ref, watch } from 'vue';

const props = defineProps({
    value: { type: String, default: '' },
    updatedAt: { type: String, default: '' },
    sessionId: { type: [String, Number, null], default: null },
});

const emit = defineEmits(['update:value', 'save']);
const text = ref(props.value || '');
const isMinimized = ref(true);
const isFullscreen = ref(false);
const offset = ref({ x: 0, y: 0 });
const dragState = ref({ dragging: false, startX: 0, startY: 0, originX: 0, originY: 0, moved: false });
const suppressNextClick = ref(false);

watch(() => props.value, (v) => { text.value = v || ''; });

function onInput(e) {
    text.value = e.target.value;
    emit('update:value', text.value);
}

function toggleMinimize() {
    if (suppressNextClick.value) {
        suppressNextClick.value = false;
        return;
    }
    isMinimized.value = !isMinimized.value;
}

function toggleFullscreen() {
    isFullscreen.value = !isFullscreen.value;
}

function onPointerDown(e) {
    dragState.value.dragging = true;
    dragState.value.startX = e.clientX;
    dragState.value.startY = e.clientY;
    dragState.value.originX = offset.value.x;
    dragState.value.originY = offset.value.y;
    dragState.value.moved = false;
}

function onPointerMove(e) {
    if (!dragState.value.dragging) return;
    const deltaX = e.clientX - dragState.value.startX;
    const deltaY = e.clientY - dragState.value.startY;
    if (Math.abs(deltaX) > 5 || Math.abs(deltaY) > 5) {
        dragState.value.moved = true;
    }
    offset.value.x = dragState.value.originX + deltaX;
    offset.value.y = dragState.value.originY + deltaY;
}

function onPointerUp() {
    if (dragState.value.moved) {
        suppressNextClick.value = true;
    }
    dragState.value.dragging = false;
}
</script>

<template>
    <div class="fixed bottom-6 right-6 z-50" :style="isFullscreen ? {} : { transform: `translate(${offset.x}px, ${offset.y}px)` }">
        <div v-if="isMinimized" class="bg-yellow-100 border-2 border-yellow-300 rounded-lg shadow-lg p-2 cursor-move" @pointerdown="onPointerDown" @pointerup="onPointerUp" @pointermove="onPointerMove">
            <button @click="toggleMinimize" class="w-10 h-10 flex items-center justify-center font-bold text-yellow-700 hover:bg-yellow-200 rounded">📝</button>
        </div>
        <div v-else :class="isFullscreen ? 'fixed inset-0 z-50' : 'w-80 bg-yellow-50 border-2 border-yellow-300 rounded-lg shadow-2xl'" class="flex flex-col">
            <div class="bg-yellow-100 p-3 border-b border-yellow-300 flex items-center justify-between cursor-move" @pointerdown="onPointerDown" @pointerup="onPointerUp" @pointermove="onPointerMove">
                <strong class="text-sm">Reflection Note</strong>
                <div class="flex gap-1">
                    <button @click="toggleFullscreen" class="text-xs px-2 py-1 bg-yellow-200 hover:bg-yellow-300 rounded">{{ isFullscreen ? '📦' : '📤' }}</button>
                    <button @click="toggleMinimize" class="text-xs px-2 py-1 bg-yellow-200 hover:bg-yellow-300 rounded">−</button>
                </div>
            </div>
            <div class="p-3 flex-1 flex flex-col">
                <p class="text-xs text-gray-600 mb-2">{{ props.updatedAt ? `Updated ${new Date(props.updatedAt).toLocaleString()}` : 'Not saved yet' }}</p>
                <textarea :value="text" @input="onInput" class="flex-1 p-2 rounded border border-yellow-200 resize-none focus:outline-none focus:ring-2 focus:ring-yellow-400 text-sm"></textarea>
                <div class="mt-2 flex justify-between items-center">
                    <span class="text-xs text-gray-500">{{ text.length }} chars</span>
                    <button @click="$emit('save')" class="px-3 py-1 bg-green-600 text-white rounded text-xs hover:bg-green-700">Save</button>
                </div>
            </div>
        </div>
    </div>
</template>
