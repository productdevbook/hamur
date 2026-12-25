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
  if (!process.argv[2] || process.argv[2] === 'chart') {
    await page.goto(site.url + '/ui/components/chart?framework=vue', { waitUntil: 'networkidle' })
    const plot = page.locator('.cp-stage-main')
    await plot.locator('[data-slot=chart] svg text').first().waitFor({ state: 'attached', timeout: 5000 }).catch(() => {})
    if (process.env.PICTURES) console.log('PIC ' + (await plot.screenshot({ type: 'jpeg' })).toString('base64'))
    assert.deepEqual(errors, [])
    assert.ok(await plot.locator('[data-slot=chart] svg text').count() >= 6)
  }
  if (!process.argv[2] || process.argv[2] === 'widths') {
    const failures: string[] = []
    for (const id of ['field', 'slider', 'progress']) {
      for (const fw of ['vue', 'solid', 'angular']) {
        await page.goto(site.url + '/ui/components/' + id + '?framework=' + fw, { waitUntil: 'networkidle' })
        const stage = page.locator('.cp-stage-main')
        const control = stage.locator(id === 'field' ? 'form' : '[data-slot=' + id + '-track]')
        await control.waitFor({ state: 'attached' })
        for (const width of [360, 768, 1280]) {
          await page.setViewportSize({ width, height: 900 })
          const size = await control.evaluate((node) => node.getBoundingClientRect().width)
          if (size < 200) failures.push([id, fw, width, size].join(' '))
          if (process.env.PICTURES && width === 360) {
            console.log(id, fw)
            console.log('PIC ' + (await stage.screenshot({ type: 'jpeg', quality: 48 })).toString('base64'))
          }
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'slider') {
    const counts: number[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      await page.goto(site.url + '/ui/components/slider?framework=' + fw, { waitUntil: 'networkidle' })
      const stage = page.locator('.cp-stage-main')
      await stage.locator('input[type=range]').first().waitFor({ state: 'attached' })
      counts.push(await stage.locator('input[type=range]').count())
      if (process.env.PICTURES) console.log('PIC ' + (await stage.screenshot({ type: 'jpeg' })).toString('base64'))
    }
    assert.deepEqual(counts, [1, 1, 1, 1, 1])
  }
} finally {
  await browser.close()
  site.stop()
}
