import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/features/financial-analysis/engine/**'],
      exclude: ['**/__tests__/**'],
    },
  },
})
