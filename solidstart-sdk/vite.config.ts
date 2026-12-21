import { defineConfig } from 'vite';
import solid from '@solidjs/vite-plugin';

export default defineConfig({
  // Vite's development server needs an ESM boundary for this CommonJS helper.
  optimizeDeps: { include: ['@ops-ai/toggly-hooks-types'] },

  plugins: [
    solid({
      start: { nodeServer: true, middleware: './src/routes/api/submit.ts', devtools: true },
      ssr: true,
      serverFunctions: true,
    }),
  ],
});
