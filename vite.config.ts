import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

import { getApiBaseUrl } from './src/lib/config.ts'

export default defineConfig(async ({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_')
  const apiBaseUrl = getApiBaseUrl(env.VITE_API_BASE_URL)
  const cloudflarePlugins = command === 'build'
    ? (await import('@cloudflare/vite-plugin')).cloudflare()
    : []
  return {
    plugins: [react(), tailwindcss(), cloudflarePlugins],
    define: { 'import.meta.env.VITE_API_BASE_URL': JSON.stringify(apiBaseUrl) },
  }
})
