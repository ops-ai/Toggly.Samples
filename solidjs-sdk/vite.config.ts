import { defineConfig } from 'vitest/config';
import solid from '@solidjs/vite-plugin';
export default defineConfig({
  // Vite's development server needs an ESM boundary for this CommonJS helper.
  optimizeDeps: { include: ['@ops-ai/toggly-hooks-types'] },
  plugins: [solid()],
  test: { environment: 'jsdom' },
});
