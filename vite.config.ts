import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// base './' so the built site works from any sub-path (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  plugins: [preact()],
  test: { environment: 'node', env: { TZ: 'Europe/Stockholm' } },
} as any);
