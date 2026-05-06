<script setup lang="ts">
import { computed, ref, watch } from "vue";

interface Props {
  visible: boolean;
  contextKey: string;
  heading: string;
  text: string;
  updatedLabel: string;
}

const props = defineProps<Props>();

const emit = defineEmits<{
  (e: "update:text", value: string): void;
}>();

const isMinimized = ref(true);
const isFullscreen = ref(false);
const offset = ref({ x: 0, y: 0 });
const suppressNextOpenClick = ref(false);
const dragState = ref({
  dragging: false,
  startX: 0,
  startY: 0,
  originX: 0,
  originY: 0,
  moved: false,
});

const hasContent = computed(() => Boolean(String(props.text || "").trim()));
const characterCount = computed(() => String(props.text || "").length);

const positionStyle = computed(() => {
  if (isFullscreen.value) return {};
  return {
    transform: `translate(${Number(offset.value.x || 0)}px, ${Number(offset.value.y || 0)}px)`,
  };
});

watch(
  () => props.visible,
  (visible) => {
    if (!visible) {
      isMinimized.value = true;
      isFullscreen.value = false;
    }
  }
);

watch(
  () => props.contextKey,
  () => {
    isMinimized.value = true;
    isFullscreen.value = false;
  }
);

function toggleMinimize() {
  isMinimized.value = !isMinimized.value;
  if (isMinimized.value) isFullscreen.value = false;
}

function toggleFullscreen() {
  if (isMinimized.value) isMinimized.value = false;
  isFullscreen.value = !isFullscreen.value;
}

function handleOpenClick() {
  if (suppressNextOpenClick.value) {
    suppressNextOpenClick.value = false;
    return;
  }
  toggleMinimize();
}

function onPointerDown(event: PointerEvent, allowButton = false) {
  if (isFullscreen.value) return;
  if (event.button !== 0) return;
  const target = event.target as HTMLElement | null;
  if (!allowButton && target?.closest?.("button")) return;

  dragState.value = {
    dragging: true,
    startX: event.clientX,
    startY: event.clientY,
    originX: offset.value.x,
    originY: offset.value.y,
    moved: false,
  };

  window.addEventListener("pointermove", onPointerMove);
  window.addEventListener("pointerup", onPointerUp);
}

function onPointerMove(event: PointerEvent) {
  if (!dragState.value.dragging) return;
  const deltaX = event.clientX - dragState.value.startX;
  const deltaY = event.clientY - dragState.value.startY;
  const moved = Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4;
  offset.value = {
    x: dragState.value.originX + deltaX,
    y: dragState.value.originY + deltaY,
  };
  if (moved && !dragState.value.moved) {
    dragState.value = { ...dragState.value, moved: true };
  }
}

function onPointerUp() {
  if (dragState.value.moved) suppressNextOpenClick.value = true;
  dragState.value = { ...dragState.value, dragging: false, moved: false };
  window.removeEventListener("pointermove", onPointerMove);
  window.removeEventListener("pointerup", onPointerUp);
}
</script>

<template>
  <div v-if="props.visible" class="reflection-sticky-note" :class="{ minimized: isMinimized, fullscreen: isFullscreen, 'has-content': hasContent }" :style="positionStyle">
    <button v-if="isMinimized" type="button" class="sticky-note-open-button" @pointerdown="onPointerDown($event, true)" @click="handleOpenClick">
      Notes {{ hasContent ? "(saved)" : "" }}
    </button>

    <div v-else class="sticky-note-panel">
      <header class="sticky-note-header" @pointerdown="onPointerDown($event)">
        <h3>{{ props.heading }}</h3>
        <div class="sticky-note-actions">
          <button type="button" @click="toggleFullscreen">
            {{ isFullscreen ? "Exit full screen" : "Full screen" }}
          </button>
          <button type="button" @click="toggleMinimize">Minimize</button>
        </div>
      </header>
      <textarea :value="props.text" placeholder="Write what stood out from this reflection..." @input="emit('update:text', ($event.target as HTMLTextAreaElement).value)"></textarea>
      <p class="sticky-note-hint">{{ characterCount }} characters · {{ props.updatedLabel }}</p>
    </div>
  </div>
</template>
