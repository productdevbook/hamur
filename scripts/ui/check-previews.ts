import { strict as assert } from 'node:assert'
import { chromium } from '@playwright/test'
import { serveSite } from './serve-site.ts'

const site = process.env.BASE_URL
  ? { url: process.env.BASE_URL, stop: () => {} }
  : serveSite('apps/ui/.output/public')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 768, height: 900 } })
  const errors: string[] = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.goto(site.url + '/ui/components/chart?framework=vue', { waitUntil: 'networkidle' })
  const plot = page.locator('.cp-stage-main')
  await plot.locator('[data-slot=chart] svg text').first().waitFor({ state: 'attached', timeout: 5000 }).catch(() => {})
  if (process.env.PICTURES) console.log('PIC ' + (await plot.screenshot({ type: 'jpeg' })).toString('base64'))
  assert.deepEqual(errors, [])
  assert.ok(await plot.locator('[data-slot=chart] svg text').count() >= 6)
} finally {
  await browser.close()
  site.stop()
}
