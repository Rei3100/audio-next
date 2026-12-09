import { fileURLToPath } from 'node:url'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  clearScreen: false,
  // The content security policy loads fonts and images as files, not as data.
  build: { assetsInlineLimit: 0, chunkSizeWarningLimit: 1500 },
  server: {
    fs: { allow: ['.', '../../product.json', '../../VERSION'] },
  },
})
