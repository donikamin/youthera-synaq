import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// Две страницы: index.html — лендинг (статичный, без фреймворка), app.html — приложение на Preact.
export default defineConfig({
  plugins: [preact()],
  build: {
    target: 'es2018',
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    assetsDir: 'static',
    rollupOptions: { input: { main: 'index.html', app: 'app.html' } },
  },
  test: { environment: 'node' },
} as any);
