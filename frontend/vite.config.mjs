import { defineConfig } from 'vite';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  root: fileURLToPath(new URL('.', import.meta.url)),
  plugins: [tailwindcss()],
  build: {
    rollupOptions: {
      input: 'frontend/src/Lobby.tsx',
      output: { entryFileNames: 'lobby.js', assetFileNames: 'lobby.[ext]' }
    }
  }
});
