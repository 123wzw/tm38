import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 3000,
    proxy: {
      '/api/gateway': {
        target: 'http://localhost:8001',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/gateway/, '')
      },
      '/api/historian': {
        target: 'http://localhost:8002',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/historian/, '')
      },
      '/api/alarm': {
        target: 'http://localhost:8003',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/alarm/, '')
      },
      '/api/digital-twin': {
        target: 'http://localhost:8004',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/digital-twin/, '')
      },
      '/api/mpc': {
        target: 'http://localhost:8004',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/mpc/, '')
      },
      '/ws/gateway': {
        target: 'ws://localhost:8765',
        ws: true,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ws\/gateway/, '')
      },
      '/ws/alarm': {
        target: 'ws://localhost:8003',
        ws: true,
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/ws\/alarm/, '')
      }
    }
  }
});
