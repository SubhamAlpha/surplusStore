import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In dev, proxy API + mock gateway calls to the Express server (avoids CORS while developing)
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:5001',
      '/mock-gateway': 'http://localhost:5001',
    },
  },
});
