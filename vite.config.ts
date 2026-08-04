import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
    },
  },
  server: {
    port: 3000,
    strictPort: true,
    proxy: {
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist/client',
    sourcemap: process.env.NODE_ENV === 'development' || !!process.env.CI,
    rollupOptions: {
      input: {
        main: path.resolve(__dirname, 'index.html'),
        tarot: path.resolve(__dirname, 'tarot.html'),
      },
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-state': ['zustand'],
          'engine': [
            './src/server/hand-evaluator.ts',
            './src/server/battle-resolver.ts',
          ],
        },
      },
    },
  },
});
