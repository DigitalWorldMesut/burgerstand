import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react-swc';

// Relative base: the app works under any path (GitHub Pages serves it at /<repo>/).
export default defineConfig({
  base: './',
  plugins: [react()],
});
