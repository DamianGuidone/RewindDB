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
  build: {
    // Monaco se carga en un chunk diferido (sólo al abrir el editor).
    // Se sirve desde la API local: sin CDN, sin red. 2.5 MB sin comprimir
    // es aceptable en este uso; el límite evita ruido en CI.
    chunkSizeWarningLimit: 2600,
  },
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    restoreMocks: true,
  },
});
