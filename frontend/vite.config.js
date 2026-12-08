import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const proxy = { '/api': process.env.BLUEMOON_API_TARGET || 'http://127.0.0.1:8080' };

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: { host: '127.0.0.1', strictPort: true, proxy: mode === 'smart-preview' ? undefined : proxy },
  preview: { host: '127.0.0.1', strictPort: true, proxy },
}));
