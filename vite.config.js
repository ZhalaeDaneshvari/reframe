import { fileURLToPath, URL } from 'node:url'
import path from 'node:path'
import { execSync } from 'node:child_process'

import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa';

function resolveRepoName() {
  const fromGithubRepository = String(process.env.GITHUB_REPOSITORY || '').split('/')[1];
  if (fromGithubRepository) return fromGithubRepository;

  const fromCustomEnv = String(process.env.RepositoryName || '').trim();
  if (fromCustomEnv) return fromCustomEnv;

  try {
    const remoteUrl = execSync('git config --get remote.origin.url', { stdio: ['ignore', 'pipe', 'ignore'] })
      .toString()
      .trim();
    const match = remoteUrl.match(/[:/]([^/]+)\/([^/]+?)(?:\.git)?$/);
    const repoName = match?.[2];
    if (repoName) return repoName;
  } catch {
    // Fallback handled below.
  }

  return path.basename(fileURLToPath(new URL('.', import.meta.url)));
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    vue(),
    vueDevTools(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      injectRegister: false,

      pwaAssets: {
        disabled: false,
        config: true,
      },

      manifest: {
        name: 'Reframe',
        short_name: 'Reframe',
        description: 'A personal mood journaling and reflection coach app.',
        theme_color: '#FAFAFA',
        display: 'standalone',
      },

      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
        maximumFileSizeToCacheInBytes: 7 * 1024 * 1024,
        cleanupOutdatedCaches: true,
        clientsClaim: true,
      },

      devOptions: {
        enabled: true,
        navigateFallback: 'index.html',
        suppressWarnings: true,
        type: 'module',
      },
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    },
  },
  server: {
    host: true,
    strictPort: true,
    cors: true,
    browser: false,
  },
  base: process.env.DEPLOY === "github" ? `/${resolveRepoName()}/` : './',
})
