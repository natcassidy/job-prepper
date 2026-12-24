import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Relative addresses, so the built app works from any folder on any static host.
  base: './',
  plugins: [react()],
  test: { include: ['src/**/*.test.ts'] },
});
