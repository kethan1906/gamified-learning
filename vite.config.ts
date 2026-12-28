import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  server: { port: 8080, proxy: { '/api': 'http://localhost:3001', '/ws': { target: 'ws://localhost:3001', ws: true } } },
  plugins: [react()],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
