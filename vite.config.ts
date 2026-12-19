import { copyFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import { demoPath, demoSlugs } from './src/containers/MBorba/demoSlugs'

// https://vitejs.dev/config/
import mediaPipePlugin from './mediaPipePlugin'

/**
 * Render's static site answers an unknown path with a redirect to /, so a
 * shared /demos/chat link would land on the home page. A copy of index.html
 * at each demo path is served as is, and the router takes it from there.
 */
const demoPages = (): Plugin => ({
  name: 'demo-pages',
  apply: 'build',
  closeBundle() {
    for (const slug of demoSlugs) {
      const dir = join('dist', demoPath(slug));
      mkdirSync(dir, { recursive: true });
      copyFileSync(join('dist', 'index.html'), join(dir, 'index.html'));
    }
  },
})

// https://vitejs.dev/config/
export default defineConfig({
  plugins: [react(), mediaPipePlugin(), demoPages()],
  // The chat model runs in a module worker that imports Transformers.js.
  worker: { format: 'es' },
  build: {
    commonjsOptions: {
      transformMixedEsModules: true,
      include: [/node_modules/, /fcmv2/],
      exclude: ['mediaPipePlugin.ts'],
      extensions: ['.js', '.cjs', '.jsx']
    },
  }
})
