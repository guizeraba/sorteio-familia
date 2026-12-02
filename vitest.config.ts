import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(__dirname, 'src'),
      '@shared': path.resolve(__dirname, 'shared'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 30000,
    hookTimeout: 30000,
    env: {
      XDG_CONFIG_HOME: path.resolve(__dirname, '.wrangler/xdg'),
      WRANGLER_LOG_PATH: path.resolve(__dirname, '.wrangler/logs'),
    },
  },
});
