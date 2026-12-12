import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

// app.html — приложение на Preact. Лендинг (public/index.html + public/assets) статичный:
// исходник в ../landing, Vite копирует его как есть, без сборки.
export default defineConfig({
  plugins: [preact()],
  build: {
    target: 'es2018',
    cssCodeSplit: false,
    assetsInlineLimit: 0,
    assetsDir: 'static',
    rollupOptions: { input: { app: 'app.html' } },
  },
  test: { environment: 'node' },
} as any);
