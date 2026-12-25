import { defineConfig } from 'vite';
import https from '@vitejs/plugin-basic-ssl';

export default defineConfig(({ mode }) => ({
  base: './',
  // Phones only share their motion sensor with https pages: `npm run phone`.
  plugins: mode === 'phone' ? [https()] : [],
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
  test: { include: ['tests/**/*.test.js'], testTimeout: 120000, hookTimeout: 120000 },
}));
