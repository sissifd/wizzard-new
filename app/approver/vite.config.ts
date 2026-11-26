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
