import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    globals: true,
    environment: 'happy-dom',
    coverage: {
      provider: 'v8',
    },
    // Include audio engine and island score tests
    include: [
      'src/audio/**/*.test.ts',
      'e2e/vitest/**/*.test.ts',
    ],
  },
});