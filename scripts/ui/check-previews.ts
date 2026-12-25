import { strict as assert } from 'node:assert'
import { chromium } from '@playwright/test'
import { serveSite } from './serve-site.ts'

const site = process.env.BASE_URL
  ? { url: process.env.BASE_URL, stop: () => {} }
  : serveSite('apps/ui/.output/public')
const browser = await chromium.launch()
try {
  const page = await browser.newPage({ viewport: { width: 768, height: 900 } })
  const visit = async (fw: string, id: string, width = 360) => {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(site.url + '/ui/components/' + id + '?framework=' + fw, { waitUntil: 'networkidle' })
    return page.locator('.cp-stage-main')
  }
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
  if (!process.argv[2] || process.argv[2] === 'focus') {
    const failures: string[] = []
    for (const id of ['slider', 'image-cropper', 'media-player']) {
      for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
        await page.goto(site.url + '/ui/components/' + id + '?framework=' + fw, { waitUntil: 'networkidle' })
        const inputs = page.locator('.cp-stage-main input[type=range]')
        await inputs.first().waitFor({ state: 'attached' })
        await page.mouse.move(0, 0)
        await page.keyboard.press('Tab')
        for (const input of await inputs.all()) {
          const shadow = () => input.evaluate((node) => getComputedStyle(node.parentElement!).boxShadow)
          const before = await shadow()
          await input.focus()
          await page.waitForTimeout(250)
          if (!(await input.getAttribute('aria-label'))) failures.push(id + ' ' + fw + ' unnamed')
          if (before === await shadow()) failures.push(id + ' ' + fw + ' missing focus')
          if (process.env.PICTURES) {
            const box = (await input.boundingBox())!
            const clip = { x: Math.max(0, box.x - 50), y: Math.max(0, box.y - 20), width: 120, height: 54 }
            console.log(id, fw)
            console.log('PIC ' + (await page.screenshot({ type: 'jpeg', clip })).toString('base64'))
          }
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'switch') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      const stage = await visit(fw, 'switch')
      await page.evaluate(() => (document.documentElement.dir = 'rtl'))
      const track = stage.locator('[data-slot=switch]')
      if (await track.getAttribute('aria-checked') !== 'true') await track.click()
      await page.waitForTimeout(300)
      const inside = await track.evaluate((node) => {
        const thumb = node.querySelector('[data-slot=switch-thumb]')!.getBoundingClientRect()
        const box = node.getBoundingClientRect()
        return thumb.left >= box.left && thumb.right <= box.right && thumb.left < box.left + 5
      })
      if (!inside) failures.push(fw)
      if (process.env.PICTURES) console.log('PIC ' + (await stage.screenshot({ type: 'jpeg' })).toString('base64'))
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'scheduler') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      const stage = await visit(fw, 'scheduler')
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 })
        const events = stage.locator('[data-slot=scheduler-event]')
        await events.first().waitFor()
        const clipped = await events.evaluateAll((nodes) =>
          nodes.filter((n) => n.scrollWidth > n.clientWidth + 1).map((n) => n.textContent),
        )
        if (clipped.length) failures.push(fw + ' ' + width + ' ' + clipped.join(', '))
        if (process.env.PICTURES && width === 360) {
          await stage.locator('[data-slot=scheduler-grid]').evaluate((node) => (node.scrollLeft = 140))
          const box = (await stage.boundingBox())!
          const clip = { x: 0, y: box.y, width, height: 330 }
          console.log('PIC ' + (await page.screenshot({ type: 'jpeg', clip })).toString('base64'))
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'edges') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['toolbar', 'collapsible']) {
        const stage = await visit(fw, id)
        if (await stage.evaluate((node) => node.scrollWidth > node.clientWidth)) failures.push(id + ' ' + fw)
        if (id === 'toolbar') await stage.locator('a').first().focus()
        if (process.env.PICTURES) console.log('PIC ' + (await stage.screenshot({ type: 'jpeg' })).toString('base64'))
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'stepper') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      const stage = await visit(fw, 'stepper')
      const overlaps = await stage.evaluate((root) => {
        const triggers = Array.from(root.querySelectorAll('[data-slot=stepper-trigger]'))
        return Array.from(root.querySelectorAll('[data-slot=stepper-separator]')).some((line, i) => {
          const box = line.getBoundingClientRect()
          return box.width && box.right > triggers[i + 1].getBoundingClientRect().left + 1
        })
      })
      if (overlaps) failures.push(fw)
      if (process.env.PICTURES) console.log('PIC ' + (await stage.screenshot({ type: 'jpeg' })).toString('base64'))
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'header') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      await visit(fw, 'button', 1280)
      for (const mode of ['light', 'dark']) {
        await page.evaluate((theme) => (document.documentElement.dataset.theme = theme), mode)
        const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)
        if (extra) failures.push(fw + ' ' + mode + ' ' + extra)
        if (process.env.PICTURES) {
          const clip = { x: 900, y: 0, width: 380, height: 68 }
          console.log('PIC ' + (await page.screenshot({ type: 'jpeg', clip })).toString('base64'))
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'mixed') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      const stage = await visit(fw, 'checkbox')
      const box = stage.locator('[data-slot=checkbox]')
      await box.click()
      const mark = () => box.locator('svg path').evaluateAll((paths) => paths.filter((p) => getComputedStyle(p).display !== 'none').map((p) => p.getAttribute('d')))
      const checked = await mark()
      await box.evaluate((node) => {
        node.removeAttribute('data-checked')
        node.setAttribute('aria-checked', 'mixed')
        node.setAttribute('data-indeterminate', '')
      })
      const mixed = await mark()
      if (checked.length !== 1 || mixed.length !== 1 || checked[0] === mixed[0]) failures.push(fw)
      if (process.env.PICTURES) console.log('PIC ' + (await stage.screenshot({ type: 'jpeg' })).toString('base64'))
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'names') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['combobox', 'select', 'input-otp']) {
        const stage = await visit(fw, id)
        const controls = stage.locator(id === 'input-otp' ? '[data-slot=input-otp-slot]' : 'button')
        await controls.first().waitFor()
        const labels = await controls.evaluateAll((nodes) =>
          nodes.map((node) => node.getAttribute('aria-label') ?? (node as HTMLInputElement).labels?.[0]?.textContent),
        )
        if (id === 'input-otp') assert.deepEqual(labels, Array.from({ length: 6 }, (_, i) => 'Digit ' + (i + 1) + ' of 6'))
        if (labels.some((label) => !label) || new Set(labels).size !== labels.length) failures.push(id + ' ' + fw)
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'editable') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      await visit(fw, 'editable')
      const previews = page.locator('.cp-stage [data-slot=editable-preview]')
      await previews.nth(1).waitFor()
      for (const preview of await previews.all()) {
        const name = await preview.innerText()
        if (!name || !(await page.getByRole('button', { name, exact: true }).count())) failures.push(fw + ' ' + name)
      }
    }
    assert.deepEqual(failures, [])
  }
} finally {
  await browser.close()
  site.stop()
}
