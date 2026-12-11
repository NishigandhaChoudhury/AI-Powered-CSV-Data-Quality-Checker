import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const CSP = `<meta http-equiv="Content-Security-Policy" content="default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; base-uri 'none'; form-action 'none'" />`;

export default defineConfig(({ mode }) => ({
  base: './',
  plugins: [
    react(),
    { name: 'csp', transformIndexHtml: (h) => h.replace('<!--csp-->', mode === 'production' ? CSP : '') },
  ],
  test: { environment: 'node' },
}));
