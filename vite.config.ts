import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Compatible with Netlify SPA deployment and Tauri desktop bundling (relative asset base)
export default defineConfig({
  plugins: [react()],
  base: './',
  clearScreen: false,
  server: {
    port: 5173,
    strictPort: false,
  },
  build: {
    target: ['es2021', 'chrome100', 'safari13'],
    chunkSizeWarningLimit: 1200,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          r3f: ['@react-three/fiber', '@react-three/drei'],
          supabase: ['@supabase/supabase-js'],
        },
      },
    },
  },
  assetsInclude: ['**/*.glb', '**/*.gltf', '**/*.hdr'],
});
