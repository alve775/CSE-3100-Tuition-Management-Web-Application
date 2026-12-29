/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react-swc'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  test: {
    environment: 'jsdom',
    // Testing Library only cleans up between tests when afterEach is global.
    globals: true,
    setupFiles: ['./src/tests/setup.js'],
    // A made-up address, so the tests do not depend on your own .env file.
    env: { VITE_SERVER_URL: 'http://api.test' },
  },
})
