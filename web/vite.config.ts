import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// Situs statis: `npm run build` menghasilkan folder dist/ yang bisa dipasang di hosting statis mana pun.
// base: './' supaya tetap jalan kalau dipasang di sub-folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    environment: 'jsdom',
    include: ['test/**/*.test.{ts,tsx}'],
  },
})
