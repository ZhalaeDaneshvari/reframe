import './assets/main.css'

import { createApp } from 'vue'
import App from './App.vue'

console.log("main.js: Starting Vue app initialization");

const app = createApp(App);

// Add global error handler
app.config.errorHandler = (err, instance, info) => {
  console.error("Vue error:", err, info);
};

// Add warning handler
app.config.warnHandler = (msg, instance, trace) => {
  console.warn("Vue warning:", msg, trace);
};

console.log("main.js: Mounting app to #app");
app.mount('#app');
console.log("main.js: App mounted successfully");

document.addEventListener("DOMContentLoaded", event => {
  // we can move only if we are not in a browser's tab
  const isBrowser = matchMedia("(display-mode: browser)").matches;
  if (!isBrowser) {
    // Restore saved size, or use defaults
    const savedWidth = localStorage.getItem('windowWidth') || 800;
    const savedHeight = localStorage.getItem('windowHeight') || 600;

    window.resizeTo(Number(savedWidth), Number(savedHeight));

    // Save size when window is resized
    window.addEventListener('resize', () => {
      localStorage.setItem('windowWidth', window.outerWidth);
      localStorage.setItem('windowHeight', window.outerHeight);
    });
  }
});
