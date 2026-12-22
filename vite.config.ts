/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// Tests run in New York time. Everything shown to users must still be in IST.
process.env.TZ = 'America/New_York'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  test: {
    environment: 'jsdom',
    globals: true,
    setupFiles: ['./src/test/setup.ts'],
    css: false,
    // Parallel workers intermittently fail to start on this machine ("failed to find the runner").
    // The suite is small, so running files one at a time costs little.
    fileParallelism: false,
  },
})
