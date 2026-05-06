<script setup>
import { onMounted } from "vue";
import SpeechComponent from "./components/speechComponent.vue";
import StorageComponent from "./components/storageComponent.vue";
import ExampleLlmChatEngine from "./components/ExampleLlmChatEngine.vue";

console.log("App.vue script setup executed - component loading");

onMounted(() => {
  console.log("App.vue mounted - main layout should be visible");
});
</script>

<template>
  <main>
    <!-- <SpeechComponent /> -->
    <StorageComponent />
  </main>
</template>
