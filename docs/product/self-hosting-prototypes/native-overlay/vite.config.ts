import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import type { Connect } from 'vite'

const lucideLicense = readFileSync(new URL('LICENSE', import.meta.resolve('lucide-react/package.json')), 'utf8').trim()
const previewArtifact: Connect.NextHandleFunction = (request, response, next) => {
  const pathname = request.url?.split('?')[0]
  if (pathname !== '/preview/release-readiness' && pathname !== '/download/release-readiness.html') return next()
  const html = readFileSync(new URL('../fixture/release-readiness.html', import.meta.url), 'utf8')
  response.setHeader('Content-Type', 'text/html; charset=utf-8')
  response.setHeader('Cache-Control', 'no-store')
  if (pathname === '/download/release-readiness.html') {
    response.setHeader('Content-Disposition', 'attachment; filename="release-readiness.html"')
    return response.end(html)
  }
  const bridge = readFileSync(new URL('../src/preview-bridge.html', import.meta.url), 'utf8')
  response.setHeader('Content-Security-Policy', "sandbox allow-scripts; default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; font-src data:; connect-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'self'")
  response.end(html.replace('</body>', bridge + '</body>'))
}

export default defineConfig({
  build: {
    rolldownOptions: {
      output: { postBanner: '/*!\n' + lucideLicense + '\n*/' },
    },
  },
  plugins: [react(), tailwindcss(), {
    name: 'scena-prototype-preview',
    configureServer(server) { server.middlewares.use(previewArtifact) },
    configurePreviewServer(server) { server.middlewares.use(previewArtifact) },
  }],
})
