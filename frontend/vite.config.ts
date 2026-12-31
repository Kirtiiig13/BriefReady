import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'API_')
  const proxy = { '/api': { target: env.API_PROXY_TARGET || 'http://127.0.0.1:8000' } }
  return {
    plugins: [react(), tailwind()],
    server: { host: '127.0.0.1', strictPort: true, proxy },
    preview: { host: '127.0.0.1', strictPort: true, proxy },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (id.includes('node_modules/gsap/')) return 'gsap'
            if (id.includes('node_modules/framer-motion/') || id.includes('node_modules/motion-'))
              return 'motion'
          },
        },
      },
    },
  }
})
