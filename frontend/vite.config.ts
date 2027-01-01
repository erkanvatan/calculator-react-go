import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    proxy: { '/api': 'http://localhost:8080' },
  },
  // Only used by `make coverage`.
  test: {
    coverage: {
      include: ['src/**/*.{ts,tsx}'],
      reportsDirectory: '../docs/dist/frontend',
      // Wide enough to list every missed line. Vitest leaves out full files when an AI agent runs it.
      reporter: [['text', { file: 'coverage.txt', maxCols: 200, skipFull: false }]],
    },
  },
})
