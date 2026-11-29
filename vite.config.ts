import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  build: {
    target: 'es2022', chunkSizeWarningLimit: 900,
    // Dua halaman: game (index.html) dan club builder (builder.html).
    rollupOptions: { input: { main: 'index.html', builder: 'builder.html' } },
  },
});
