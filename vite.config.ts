import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { defineConfig, type Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import { validateAllContent } from './src/content/schema'
import { buildFallbackHtml, buildJsonLd, buildMetaTags, type AllContent } from './scripts/seo'

const root = fileURLToPath(new URL('.', import.meta.url))

function readContent(): AllContent {
  const read = (name: string) =>
    JSON.parse(readFileSync(new URL(`./content/${name}.json`, import.meta.url), 'utf-8'))
  const validated = validateAllContent({
    about: read('about'),
    resume: read('resume'),
    projects: read('projects'),
    skills: read('skills'),
    contact: read('contact'),
    hotspots: read('hotspots'),
  })
  return { ...validated, hotspots: validated.hotspots.hotspots }
}

/**
 * Build-time content pipeline:
 *  1. Validates every /content JSON file against the Zod schemas — malformed
 *     content fails the build (and dev server start) instead of the live site.
 *  2. Injects semantic fallback HTML, meta tags, and JSON-LD into index.html
 *     so the initial document is fully crawlable with no JS.
 */
function seoContentPlugin(): Plugin {
  return {
    name: 'seo-content',
    transformIndexHtml: {
      order: 'pre',
      handler(html) {
        const content = readContent() // re-read per transform so dev picks up edits
        return html
          .replace('<!--%SEO_META%-->', buildMetaTags(content))
          .replace('<!--%JSON_LD%-->', buildJsonLd(content))
          .replace('<!--%FALLBACK_CONTENT%-->', buildFallbackHtml(content))
      },
    },
    handleHotUpdate({ file, server }) {
      if (file.includes('/content/') && file.endsWith('.json')) {
        server.ws.send({ type: 'full-reload' })
      }
    },
  }
}

export default defineConfig({
  base: '/',
  plugins: [vue(), seoContentPlugin()],
  resolve: {
    alias: {
      '@': `${root}src`,
      '@content': `${root}content`,
    },
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Keep three.js + the whole 3D engine out of the entry chunk; it is
          // dynamically imported after first paint.
          if (id.includes('node_modules/three')) return 'three'
        },
      },
    },
  },
})
