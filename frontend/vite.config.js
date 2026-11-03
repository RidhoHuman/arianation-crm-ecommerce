import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import http from 'http';

// Reuse koneksi TCP (Keep-Alive) dari Vite Proxy ke Backend (127.0.0.1:3001)
// agar tidak membuka ribuan socket ephemeral baru (TIME_WAIT) di Windows yang memicu connect ETIMEDOUT
const proxyAgent = new http.Agent({
  keepAlive: true,
  maxSockets: 100,
  keepAliveMsecs: 60000,
});

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env': {}
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
    dedupe: ['react', 'react-dom'],
  },
  server: {
    host: true, // Bind ke IPv4 (127.0.0.1 / 0.0.0.0) & IPv6 (::1) agar tidak terjadi ERR_CONNECTION_TIMED_OUT di Chrome Windows
    port: 3000,
    strictPort: false,
    hmr: {
      clientPort: 3000, // Memaksa HMR menggunakan port 3000
    },
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        agent: proxyAgent,
        timeout: 30000,
        proxyTimeout: 30000,
        rewrite: (path) => path,
      },
      '/uploads': {
        target: 'http://127.0.0.1:3001',
        changeOrigin: true,
        agent: proxyAgent,
        timeout: 30000,
        proxyTimeout: 30000,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    minify: 'esbuild',
  },
});
