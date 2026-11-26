import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const authHeader = `Basic ${btoa('approver:initial')}`;
const backendProxy = {
  target: 'http://localhost:4004',
  changeOrigin: true,
  headers: { Authorization: authHeader },
};

export default defineConfig({
  plugins: [react()],
  // In production (HTML5 Repository), assets are served under /tp.wizard.approver/
  base: process.env.NODE_ENV === 'production' ? '/tp.wizard.approver/' : '/',
  server: {
    port: 5174,
    proxy: {
      '/wizard': backendProxy,
      '/approve': backendProxy,
    },
  },
  preview: {
    port: 5174,
    proxy: {
      '/wizard': backendProxy,
      '/approve': backendProxy,
    },
  },
});
