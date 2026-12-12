import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

export default defineConfig({
  plugins: [preact()],
  build: { target: 'es2018', cssCodeSplit: false, assetsInlineLimit: 0 },
  test: { environment: 'node' },
} as any);
