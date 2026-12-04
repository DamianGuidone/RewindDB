import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

const apiTarget = process.env.REWINDDB_API ?? 'http://localhost:5036';

export default defineConfig({
  plugins: [react()],
  // El paquete se consume por `file:`; sin dedupe se cargan dos copias de React.
  resolve: { dedupe: ['react', 'react-dom'] },
  server: {
    port: 5173,
    proxy: {
      '/api': apiTarget,
      '/openapi': apiTarget,
      '/swagger': apiTarget,
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
});
