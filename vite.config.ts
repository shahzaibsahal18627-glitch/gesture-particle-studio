import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/@mediapipe/tasks-vision')) {
            return 'mediapipe-vendor';
          }
          if (id.includes('node_modules/three')) {
            return 'three-vendor';
          }
          if (
            id.includes('node_modules/react') ||
            id.includes('node_modules/react-dom')
          ) {
            return 'react-vendor';
          }
          return undefined;
        },
      },
    },
  },
});
