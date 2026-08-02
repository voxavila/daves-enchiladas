import { defineConfig } from 'vite'

export default defineConfig({
  // Relative paths — Capacitor serves the built app from a file-ish origin,
  // so absolute "/assets/..." URLs would 404 inside the iOS WebView.
  base: './',
  server: {
    host: true,
    port: 5173,
  },
  build: {
    outDir: 'dist',
    target: 'es2020',
  },
})
