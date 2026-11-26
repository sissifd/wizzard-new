import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const authHeader = `Basic ${btoa('instandhalter:initial')}`;
const backendProxy = {
  target: 'http://localhost:4004',
  changeOrigin: true,
  headers: { Authorization: authHeader },
};

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  // In production (HTML5 Repository), assets are served under /tp.wizard.instandhalter/
  base: mode === 'production' ? '/tp.wizard.instandhalter/' : '/',
  server: { proxy: { '/wizard': backendProxy, '/a2a': backendProxy } },
  preview: { proxy: { '/wizard': backendProxy, '/a2a': backendProxy } },
}));
