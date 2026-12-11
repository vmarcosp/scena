import { readFileSync } from 'node:fs'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const lucideLicense = readFileSync(new URL('LICENSE', import.meta.resolve('lucide-react/package.json')), 'utf8').trim()

export default defineConfig({
  build: {
    rolldownOptions: {
      output: { postBanner: '/*!\n' + lucideLicense + '\n*/' },
    },
  },
  plugins: [react(), tailwindcss()],
})
