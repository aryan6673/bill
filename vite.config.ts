import path from 'path';
import { defineConfig } from 'vite';

// We intentionally do NOT inject GEMINI_API_KEY into the client bundle.
// If you need client-side (dev) access, add VITE_GEMINI_API_KEY in your local .env only.
export default defineConfig(() => ({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '.'),
    }
  }
}));
