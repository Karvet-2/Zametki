import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import electron from 'vite-plugin-electron/simple'
import path from 'path'

export default defineConfig({
  plugins: [
    react(),
    electron({
      main: {
        entry: 'electron/main.ts',
        vite: {
          build: {
            rollupOptions: {
              external: ['msedge-tts', 'ws', 'axios', 'isomorphic-ws', 'bufferutil', 'utf-8-validate'],
            },
          },
        },
      },
      preload: {
        input: 'electron/preload.ts',
      },
    }),
  ],
  optimizeDeps: {
    include: ['vosk-browser'],
  },
  worker: {
    format: 'es',
  },
  build: {
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        reminder: path.resolve(__dirname, 'reminder.html'),
        sidebar: path.resolve(__dirname, 'sidebar.html'),
        questModalDemo: path.resolve(__dirname, 'quest-modal-demo.html'),
        questModal: path.resolve(__dirname, 'quest-modal.html'),
        voiceListener: path.resolve(__dirname, 'voice-listener.html'),
      },
    },
  },
})
