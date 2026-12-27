import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** `npm run build:static`: the game alone, as plain files that any web host can serve. */
export default defineConfig({
  base: './',
  define: { 'import.meta.env.VITE_JEEVERSE_STATIC': '"1"' },
  plugins: [react()],
  // Some hosts will not serve .glb files, so the models travel inside the script here.
  build: { outDir: 'dist-static', assetsInlineLimit: (file) => file.endsWith('.glb'), rollupOptions: { input: 'play.html' } },
})
