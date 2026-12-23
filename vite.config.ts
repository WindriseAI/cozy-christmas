import path from 'node:path';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '#': path.resolve(__dirname, 'src')
    }
  },
  build: {
    outDir: 'dist-studio',
    emptyOutDir: false,
    target: 'es2022',
    minify: 'esbuild',
    // The downloadable greeting embeds the same application, including dialogs.
    cssCodeSplit: false,
    rollupOptions: { output: { inlineDynamicImports: true } }
  }
});
