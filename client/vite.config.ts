import { hostname } from 'node:os'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// The app talks to "/api" on its own address, so one URL works on every device.
const proxy = {
  '/api': {
    target: process.env.API_TARGET ?? 'http://127.0.0.1:3000',
    rewrite: (path: string) => path.replace(/^\/api/, ''),
    xfwd: true,
  },
}

// Names this machine goes by on a Tailscale network, besides its address.
const allowedHosts = ['.ts.net', hostname()]

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { proxy, allowedHosts },
  preview: { proxy, allowedHosts },
  test: { include: ['src/**/*.test.ts'] },
})
