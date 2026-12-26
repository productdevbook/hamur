import { playwright } from '@vitest/browser-playwright'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/ui/src/agent/browser.test.ts'],
    browser: {
      enabled: true,
      headless: true,
      provider: playwright({
        launchOptions: {
          args: [
            '--enable-features=WebMCP,WebMCPTesting',
            '--enable-experimental-web-platform-features',
          ],
        },
      }),
      instances: [{ browser: 'chromium' }],
    },
  },
})
