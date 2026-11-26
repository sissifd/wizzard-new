import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const authHeader = `Basic ${btoa('instandhalter:initial')}`;
const backendProxy = {
  target: 'http://localhost:4004',
  changeOrigin: true,
  headers: { Authorization: authHeader },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/wizard': backendProxy, '/a2a': backendProxy } },
  preview: { proxy: { '/wizard': backendProxy, '/a2a': backendProxy } },
});
