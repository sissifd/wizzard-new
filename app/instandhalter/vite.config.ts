import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const authHeader = `Basic ${btoa('instandhalter:initial')}`;
const wizardProxy = {
  target: 'http://localhost:4004',
  changeOrigin: true,
  headers: { Authorization: authHeader },
};

export default defineConfig({
  plugins: [react()],
  server: { proxy: { '/wizard': wizardProxy } },
  preview: { proxy: { '/wizard': wizardProxy } },
});
