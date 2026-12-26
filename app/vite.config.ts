import fs from 'node:fs'
import path from 'node:path'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vitest/config'

// AP-07: Content Security Policy for the production build only. Every script, style, font and data file is
// served from the same origin, so 'self' suffices; the dev server is left alone because Vite's HMR client
// and React Refresh need inline scripts and a websocket. A <meta> CSP cannot set frame-ancestors; a static
// host such as GitHub Pages cannot send headers, so clickjacking protection is not claimed.
export const CONTENT_SECURITY_POLICY = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

function contentSecurityPolicy(): Plugin {
  return {
    name: 'ap07-content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: () => [{ tag: 'meta', attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY }, injectTo: 'head-prepend' }],
    },
  }
}

// AP-07: the minified bundle drops licence comments, so the build emits third-party-licenses.txt with the name,
// version, licence and full licence text of every npm package that actually ended up in the bundle.
function thirdPartyNotices(): Plugin {
  return {
    name: 'ap07-third-party-notices',
    apply: 'build',
    generateBundle() {
      const pkgs = new Set<string>()
      for (const id of this.getModuleIds()) {
        const m = id.replace(/\\/g, '/').match(/\/node_modules\/((?:@[^/]+\/)?[^/]+)\//)
        if (m) pkgs.add(m[1])
      }
      const parts = [...pkgs].sort().map((name) => {
        const dir = path.join('node_modules', name)
        const pkg = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8'))
        const file = fs.readdirSync(dir).find((f) => /^(licen[cs]e|copying)(\.|$)/i.test(f))
        const text = file ? fs.readFileSync(path.join(dir, file), 'utf8').trim() : `(no licence file shipped; declared licence: ${pkg.license})`
        return `${name}@${pkg.version} - ${pkg.license}\n${'-'.repeat(60)}\n${text}\n`
      })
      // AP-09.1D: the typefaces are vendored (src/assets/fonts), not npm packages, so their OFL texts are added here.
      const fontDir = path.join('src', 'assets', 'fonts', 'licences')
      const fonts = fs.readdirSync(fontDir).sort().map((f) =>
        `${f.replace(/-LICENSE\.txt$/i, '')} (font, vendored) - OFL-1.1\n${'-'.repeat(60)}\n${fs.readFileSync(path.join(fontDir, f), 'utf8').trim()}\n`)
      const header = 'Third-party software included in this build. Generated at build time from the bundled npm packages and vendored fonts.\n\n'
      this.emitFile({ type: 'asset', fileName: 'third-party-licenses.txt', source: header + [...parts, ...fonts].join('\n') })
    },
  }
}

// AP-09.1: preload the two Latin font files every page uses, so text is not held back by font discovery through CSS.
// Same-origin files only, so the CSP is unchanged.
function preloadFonts(): Plugin {
  return {
    name: 'ap091-preload-fonts',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (_html, ctx) => {
        const files = Object.keys(ctx.bundle ?? {}).filter((f) => /assets\/(hanken-grotesk-latin-wght-normal|cormorant-garamond-latin-600-normal)-[\w-]+\.woff2$/.test(f))
        return files.map((f) => ({ tag: 'link', attrs: { rel: 'preload', as: 'font', type: 'font/woff2', href: `./${f}`, crossorigin: '' }, injectTo: 'head' as const }))
      },
    },
  }
}

// Relative base so the production build works unmodified from any static-hosting subpath (e.g. a future
// GitHub Pages project site) without needing server-side route rewriting - paired with HashRouter in App.tsx.
const appVersion = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version as string

export default defineConfig({
  base: './',
  // REL-01: the release version, shown on About Bifrost and recorded in the release manifest.
  define: { __APP_VERSION__: JSON.stringify(appVersion) },
  plugins: [react(), contentSecurityPolicy(), thirdPartyNotices(), preloadFonts()],
  test: {
    environment: 'jsdom',
    setupFiles: ['./src/tests/setup.ts'],
    globals: true,
    // Playwright specs (e2e/) run in real browsers via `npm run e2e`, not in jsdom.
    exclude: ['e2e/**', 'node_modules/**', 'dist/**'],
  },
})
