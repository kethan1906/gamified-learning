import react from '@vitejs/plugin-react'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  server: { port: 8080, proxy: { '/api': 'http://localhost:3001' } },
  plugins: [react()],
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
})
