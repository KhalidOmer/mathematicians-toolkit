import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'

// Lists the build's files for the service worker (public/sw.js), so every page works offline.
// Fonts are listed as .woff2 only; all browsers that run this app read it.
function precacheList(): Plugin {
  return {
    name: 'precache-list',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = Object.keys(bundle).filter((f) => /\.(m?js|css|woff2)$/.test(f)).sort()
      this.emitFile({ type: 'asset', fileName: 'precache.json', source: JSON.stringify(files.map((f) => './' + f)) })
    },
  }
}

export default defineConfig({
  plugins: [react(), precacheList()],
  base: './',
})
