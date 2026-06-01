import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Le backend (API Gateway) tourne sur http://localhost:3000
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    open: true,
  },
});
