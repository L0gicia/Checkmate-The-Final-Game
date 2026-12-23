import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  publicDir: false,
  build: {
    outDir: 'bench-dist',
    emptyOutDir: true,
    rollupOptions: {
      input: fileURLToPath(new URL('./consumable-bench.html', import.meta.url)),
    },
  },
});
