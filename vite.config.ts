import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_ROUTER === 'hash' ? './' : '/',
  plugins: [react()],
  build: { target: 'es2021', sourcemap: false },
});
