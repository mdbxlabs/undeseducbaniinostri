import { defineConfig } from 'vitest/config'

// Config separată: testele unitare nu au nevoie de pluginurile Start/Nitro.
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } })
