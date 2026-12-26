import { readFileSync, readdirSync } from 'node:fs'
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
  if (!process.argv[2] || process.argv[2] === 'narrow') {
    const { registry } = await import('../../packages/ui/registry.ts')
    const failures: string[] = []
    await Promise.all(['react', 'vue', 'svelte', 'solid', 'angular'].map(async (fw) => {
      const narrow = await browser.newPage({ viewport: { width: 320, height: 900 }, reducedMotion: 'reduce' })
      const seen = new Set<string>()
      for (const { name, type } of registry) {
        if (type !== 'registry:ui') continue
        await narrow.goto(site.url + '/ui/components/' + name + '?framework=' + fw, { waitUntil: 'domcontentloaded' })
        await narrow.waitForFunction(() => {
          const stages = Array.from(document.querySelectorAll('[data-ui-example] .cp-stage'))
          return stages.length && stages.every(stage => stage.querySelector('.cp-status')?.textContent?.includes('mounted in'))
        }, null, { timeout: 15000 })
        if (name === 'chart') {
          await narrow.locator('.cp-mount [data-slot=chart] svg text').first().waitFor()
          await narrow.waitForLoadState('networkidle')
        }
        const sizes = await narrow.locator('[data-ui-example] .cp-stage').evaluateAll(async stages => {
          await document.fonts.ready
          await new Promise<void>(resolve => requestAnimationFrame(() => resolve()))
          return stages.map(stage => {
            const id = stage.closest('[data-ui-example]')!.getAttribute('data-ui-example')!
            const bounds = stage.getBoundingClientRect()
            const mount = stage.querySelector('.cp-mount')!
            const clipped: string[] = []
            function inspect(node: Element) {
              const box = node.getBoundingClientRect()
              const style = getComputedStyle(node)
              if (style.visibility === 'hidden' || style.display === 'none' || style.position === 'fixed' || style.clipPath !== 'none') return
              if (box.width > 1 && (box.left < bounds.left - 1 || box.right > bounds.right + 1)) {
                clipped.push((node.getAttribute('data-slot') || node.tagName) + ' ' + Math.round(box.left) + '..' + Math.round(box.right))
                return
              }
              if (style.overflowX === 'visible' || style.display === 'contents') {
                for (const child of Array.from(node.children)) inspect(child)
              }
            }
            inspect(mount)
            return { id, clipped }
          })
        })
        for (const { id, clipped } of sizes) {
          seen.add(id)
          if (clipped.length) failures.push(fw + ' ' + id + ' ' + clipped.slice(0, 3).join(', '))
        }
      }
      const expected = readdirSync('apps/ui/app/ui-previews')
        .filter(file => file.endsWith('.tsx'))
        .map(file => file.slice(0, -4))
      assert.deepEqual([...seen].sort(), expected.sort(), fw)
      console.log(fw, seen.size, 'previews checked at 320px')
      await narrow.close()
    }))
    assert.deepEqual(failures.sort(), [])
  }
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
  if (!process.argv[2] || process.argv[2] === 'phone-input') {
    const stage = await visit('react', 'phone-input')
    await stage.locator('#phone').fill('4155551234')
    assert.equal(await stage.locator('input[name=phone]').inputValue(), '+14155551234')
  }
  if (!process.argv[2] || process.argv[2] === 'copy-loading') {
    const slow = await browser.newPage({ permissions: ['clipboard-read', 'clipboard-write'] })
    const pending = Promise.withResolvers<void>()
    const source = Promise.withResolvers<void>()
    await slow.route('**/*.js', async (route) => {
      const response = await route.fetch()
      const text = await response.text()
      if (text.includes('@hamur/ui/react/button') && text.includes('export default function Button')) {
        source.resolve()
        await pending.promise
      }
      await route.fulfill({ contentType: 'text/javascript', body: text })
    })
    try {
      await slow.goto(site.url + '/ui/components/button?framework=react', { waitUntil: 'domcontentloaded' })
      await Promise.race([
        source.promise,
        slow.waitForTimeout(10000).then(() => assert.fail('No request for example code')),
      ])
      const copy = slow.locator('.ui-preview-code .u-copy')
      await slow.locator('.cp-stage-main [data-slot=button]').first().waitFor({ timeout: 10000 })
      const panel = slow.locator('.cp-example-code').last()
      const example = panel.locator('.u-copy')
      const code = slow.locator('.ui-preview-code pre')
      assert.equal(await code.textContent(), '')
      assert.ok(await copy.isDisabled(), 'Main preview offers empty code')
      assert.ok(await example.isDisabled(), 'Secondary preview offers empty code')
      pending.resolve()
      await copy.click({ timeout: 5000 })
      assert.match(await slow.evaluate(() => navigator.clipboard.readText()), /ButtonLooks/)
      await example.click({ timeout: 5000 })
      assert.equal(
        (await slow.evaluate(() => navigator.clipboard.readText())).trim(),
        (await panel.locator('pre').textContent())?.trim(),
      )
    } finally {
      pending.resolve()
      await slow.unrouteAll({ behavior: 'wait' })
      await slow.close()
    }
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
      await box.locator('svg path').first().waitFor({ state: 'visible' })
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
  if (!process.argv[2] || process.argv[2] === 'contrast') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['badge', 'button', 'grid-list']) {
        await visit(fw, id)
        const node = page.locator(id === 'grid-list'
          ? '.cp-stage [data-selected] [data-slot=grid-list-item-description]'
          : '.cp-stage [class~="bg-destructive/10"]').first()
        await node.waitFor()
        if (process.env.PICTURES) console.log('PIC ' + (await node.screenshot({ type: 'jpeg' })).toString('base64'))
        const ratios = await contrast(node)
        const min = Math.min(...Object.values(ratios))
        console.log(fw, id, ...['light', 'dark'].map((m) => Math.min(...Object.entries(ratios).filter(([k]) => k.endsWith(m)).map(([, v]) => v))))
        if (min < 4.5) failures.push(fw + ' ' + id + ' ' + min)
        if (process.env.PICTURES) console.log('PIC ' + (await node.screenshot({ type: 'jpeg' })).toString('base64'))
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'past') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      const stage = await visit(fw, 'scheduler', 1280)
      const event = stage.locator('[data-slot=scheduler-event][data-past]').first()
      await event.waitFor()
      if (process.env.PICTURES) console.log('PIC ' + (await event.screenshot({ type: 'jpeg' })).toString('base64'))
      const results = Object.entries(await contrast(event))
      for (const mode of ['light', 'dark']) {
        const min = Math.min(...results.filter(([k]) => k.endsWith(mode)).map(([, value]) => value))
        console.log(fw, mode, min)
        if (min < 4.5) failures.push(fw + ' ' + mode)
      }
      if (process.env.PICTURES) console.log('PIC ' + (await event.screenshot({ type: 'jpeg' })).toString('base64'))
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'targets') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['calendar-heatmap', 'scheduler', ...(fw === 'react' ? ['breadcrumb','command','date-picker','date-range-picker','image-cropper','marquee','media-player','month-picker','month-range-picker','resizable','slider','time-picker','time-range-picker'] : [])]) {
        const stage = await visit(fw, id, id === 'scheduler' ? 1280 : 360)
        const hits = await stage.evaluate((el) => {
          const boxes = Array.from(el.querySelectorAll('a[href],button,input,[role=spinbutton],[role=separator],[role=slider],[role=option],td[role=gridcell],td[data-level]:not([data-padding]),[data-slot^=scheduler-][tabindex],[data-slot$=-handle]'))
            .filter(n => !n.matches(':disabled,[aria-disabled=true]'))
            .map(n => ({ n, r:n.getBoundingClientRect(), name:n.getAttribute('data-slot') ?? n.tagName }))
            .filter(({r}) => r.width > 1 && r.height > 1)
          const collisions = new Set<string>()
          for (const {n,r,name} of boxes) {
            if (r.width >= 24 && r.height >= 24) continue
            const x = r.x + r.width/2, y = r.y + r.height/2
            for (const b of boxes) {
              if (n.contains(b.n) || b.n.contains(n)) continue
              const t = b.r
              const header = n.closest('[data-slot=scheduler-grid-header]')
              if (header && b.n.closest('[data-slot=scheduler-grid-body]') && y + 12 <= header.getBoundingClientRect().bottom) continue
              if (t.width < 24 || t.height < 24
                ? Math.hypot(x-t.x-t.width/2, y-t.y-t.height/2) < 24
                : Math.hypot(Math.max(t.x-x,0,x-t.right),Math.max(t.y-y,0,y-t.bottom)) < 12)
                collisions.add(name + ' intersects ' + b.name)
            }
          }
          return [...collisions]
        })
        if (hits.length) failures.push(fw + ' ' + id + ' ' + hits.join(', '))
        if (process.env.PICTURES && ['calendar-heatmap','scheduler'].includes(id)) {
          const rect = (await stage.boundingBox())!
          await stage.scrollIntoViewIfNeeded()
          console.log('PIC ' + (await page.screenshot({clip:{...(await stage.boundingBox())!, x:id === 'scheduler' ? 420 : rect.x,width:Math.min(rect.width,390),height:Math.min(rect.height,240)},type:'jpeg',quality:42})).toString('base64'))
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'motion') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      await page.emulateMedia({ reducedMotion: 'reduce' })
      for (const id of ['spinner', 'skeleton', 'switch']) {
        const stage = await visit(fw, id)
        const part = stage.locator('[data-slot=' + (id === 'switch' ? 'switch-thumb' : id) + ']').first()
        await part.waitFor()
        if (process.env.PICTURES) console.log('PIC ' + (await part.screenshot({type:'jpeg'})).toString('base64'))
        const style = await part.evaluate(n => {
          const s = getComputedStyle(n)
          return [s.animationName, s.transitionProperty, s.opacity]
        })
        if (style[0] !== 'none' || style[1] !== 'none' || style[2] === '0') failures.push(fw + ' ' + id + ' ' + style)
      }
      await page.emulateMedia({ reducedMotion: 'no-preference' })
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'carousel') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      const stage = await visit(fw, 'carousel', 1280)
      const root = stage.locator('[data-slot=carousel]')
      await root.evaluate(n => n.setAttribute('dir','rtl'))
      const prev = root.locator('[data-slot=carousel-previous]')
      const next = root.locator('[data-slot=carousel-next]')
      const rotation = () => prev.locator('svg').evaluate(n => getComputedStyle(n).rotate)
      if ((await prev.boundingBox())!.x <= (await next.boundingBox())!.x || await rotation() !== '180deg') failures.push(fw)
      if (process.env.PICTURES) {
        await root.scrollIntoViewIfNeeded()
        const {x,y,width,height} = (await root.boundingBox())!
        console.log(fw, x, width, height, await rotation())
        console.log('PIC ' + (await page.screenshot({clip:{x:x-52,y:y+height/2-26,width:width+104,height:52},type:'jpeg'})).toString('base64'))
      }
      await root.evaluate(n => n.setAttribute('data-orientation','vertical'))
      if (await rotation() === '180deg') failures.push(fw + ' vertical')
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'assets') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['image-cropper', 'media-player']) {
        await visit(fw, id, 768)
        const code = page.locator('.ui-preview-code pre').first()
        await code.waitFor()
        const text = await code.textContent()
        const files = id === 'image-cropper' ? ['image-cropper-photo.jpg'] : ['media-player-captions.vtt', 'media-player-test-pattern.webm']
        for (const file of files) {
          const link = page.locator('a[href$="/' + file + '"]').first()
          if (!text?.includes("'./" + file + "'") || !(await link.count())) failures.push(fw + ' ' + file)
          else assert.ok((await page.request.get(new URL((await link.getAttribute('href'))!, site.url).href)).ok())
        }
        const usage = page.locator('[data-section-id=usage] p').first()
        if (id === 'image-cropper' && !(await page.locator('body').innerText()).includes('install @hamur/ui-core')) failures.push(fw + ' core')
        if (process.env.PICTURES) {
          await usage.scrollIntoViewIfNeeded()
          const {x,y,width} = (await usage.boundingBox())!
          console.log('PIC ' + (await page.screenshot({clip:{x,y,width:Math.min(width,470),height:118},type:'jpeg'})).toString('base64'))
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'extras') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['tabs','dropdown-menu','button']) {
        await visit(fw, id)
        const panel = page.locator('.ui-preview-code')
        const command = panel.locator('[data-ui-command] code')
        const expected = id === 'tabs' ? ['button','card','input','label'] : id === 'button' ? [] : ['button']
        const urls = (await command.allTextContents()).join(' ').split(' ').filter(x => x.endsWith('.json'))
        const folder = fw === 'svelte' ? 'shadcn-svelte' : fw
        if (urls.length !== expected.length || expected.some(name => !urls.some(url => url.endsWith('/r/' + folder + '/' + name + '.json')))) failures.push(fw + ' ' + id + ' ' + urls)
        if (id === 'dropdown-menu' && await page.locator('.cp-example [data-ui-command]').count() < 2) failures.push(fw + ' secondary')
        if (process.env.PICTURES && id === 'tabs') {
          await panel.evaluate(n => n.scrollIntoView())
          const {x,y,width} = (await panel.boundingBox())!
          console.log('PIC ' + (await page.screenshot({clip:{x,y,width,height:128},type:'jpeg'})).toString('base64'))
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'pagination') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const [id, term] of Object.entries({"pagination":"PaginationController"})) {
        await visit(fw, id, 768)
        const api = page.locator('[data-section-id=api]')
        if (!(await api.innerText()).includes(term)) failures.push(fw + ' ' + id)
        if (process.env.PICTURES) console.log('PIC ' + (await api.locator('p').first().screenshot({type:'jpeg',quality:40})).toString('base64'))
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'aliases') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const [id, term] of Object.entries({"command":"Autocomplete","resizable":"Splitter"})) {
        await visit(fw, id, 768)
        const api = page.locator('[data-section-id=api]')
        if (!(await api.innerText()).includes(term)) failures.push(fw + ' ' + id)
        if (process.env.PICTURES) console.log('PIC ' + (await api.locator('p').first().screenshot({type:'jpeg',quality:40})).toString('base64'))
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'links') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['button', 'chart', 'command', 'resizable', 'sonner']) {
        await visit(fw, id, 1280)
        const links = page.locator('[data-section-id] a[href^="/docs/"],a[data-cross=docs]').or(page.getByRole('link',{name:'Headless docs'}))
        const urls = await links.evaluateAll(nodes => nodes.map(n => (n as HTMLAnchorElement).href))
        if (!urls.length || urls.some(url => new URL(url).searchParams.get('framework') !== fw)) failures.push(fw + ' ' + id)
        assert.equal(await page.locator('meta[name=robots]').getAttribute('content'), 'noindex')
        if (id === 'button') {
          await page.context().grantPermissions(['clipboard-read','clipboard-write'])
          await page.locator('[data-page-copy]').click()
          const copy = await page.evaluate(() => navigator.clipboard.readText())
          if (!copy.includes('/docs/button?framework=' + fw)) failures.push(fw + ' markdown')
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'options') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['card','avatar','switch','select','native-select','alert-dialog','toggle-group','chart']) {
        await visit(fw, id, 768)
        const table = page.locator('.ui-looks')
        const text = (await table.allInnerTexts()).join(' ')
        const terms = id === 'chart' ? ['config','data','index'] : id === 'toggle-group' ? ['size','variant','spacing','outline','2'] : ['size','default','sm']
        if (terms.some(t => !text.includes(t))) failures.push(fw + ' ' + id)
        if (process.env.PICTURES) {
          const part = await table.count() ? table : page.locator('[data-section-id=api] p').first()
          console.log('PIC ' + (await part.screenshot({type:'jpeg',quality:35})).toString('base64'))
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'views') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['date-picker', 'date-range-picker']) {
        const stage = await visit(fw, id, 1280)
        await stage.locator('[data-slot=' + id + '-trigger]').click()
        const popup = page.locator('[data-slot=' + id + '-popup]')
        await popup.waitFor()
        const trigger = popup.locator('[data-slot=calendar-view-trigger]').first()
        if (await trigger.count()) await trigger.click()
        await popup.locator('[data-slot=calendar-month-grid]').first().waitFor({state:'visible', timeout:3000}).catch(() => {})
        if (!(await popup.locator('[data-slot=calendar-month-grid]').first().isVisible())) failures.push(fw + ' ' + id)
        if (process.env.PICTURES) {
          const caption = popup.locator('[data-slot=calendar-month]').first()
          console.log('PIC ' + (await caption.screenshot({type:'jpeg',quality:40})).toString('base64'))
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'chips') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      await visit(fw, 'combobox', 768)
      const usage = page.locator('[data-section-id=usage] p').first()
      const text = await usage.innerText()
      if (!text.includes('multiple on Combobox') || !text.includes('ComboboxChipsInput')) failures.push(fw)
      if (process.env.PICTURES) console.log('PIC ' + (await usage.screenshot({type:'jpeg',quality:42})).toString('base64'))
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'time') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      const stage = await visit(fw, 'media-player')
      const controls = stage.locator('[data-slot=media-player-controls]')
      await controls.hover()
      const times = controls.locator('[data-slot=media-player-time]')
      const positions = await times.evaluateAll(nodes => nodes.map(n => n.getBoundingClientRect().y))
      if (positions.length !== 2 || positions[0] !== positions[1]) failures.push(fw + ' ' + positions)
      if (process.env.PICTURES) console.log('PIC ' + (await controls.screenshot({type:'jpeg'})).toString('base64'))
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'landmarks') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['sidebar', 'pagination', 'data-table', 'toast']) {
        const stage = await visit(fw, id, 1280)
        if (id === 'sidebar') {
          if (await stage.locator('main').count() || await stage.getByRole('navigation',{name:'Main',exact:true}).count()) failures.push(fw + ' sidebar')
          if (process.env.PICTURES) {
            const rect = (await stage.boundingBox())!
            console.log('PIC ' + (await page.screenshot({clip:{...rect,height:130},type:'jpeg',quality:40})).toString('base64'))
          }
        }
        if (id === 'toast' && !await page.locator('.cp-toasts[aria-label*="Site"]').count()) failures.push(fw + ' toast')
        if (['pagination','data-table'].includes(id) && await page.locator('.u-pager[aria-label="Pagination"]').count()) failures.push(fw + ' ' + id)
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'timeHeader') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      const stage = await visit(fw, 'scheduler')
      const first = stage.getByRole('columnheader').first()
      if (await first.getAttribute('aria-label') !== 'Time' && (await first.innerText()).trim() !== 'Time') failures.push(fw)
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'outline') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['accordion','collapsible','infinite-scroll','scroll-area','typography']) {
        const stage = await visit(fw, id, 768)
        if (id === 'accordion') assert.equal(await stage.locator('h2 button').count(), 3, fw)
        const headings = await page.locator('h1,h2,h3,h4,h5,h6').evaluateAll(nodes => nodes.filter(n => n.getBoundingClientRect().height && !n.closest('[aria-hidden=true]')).map(n => Number(n.tagName.slice(1))))
        if (headings.filter(x => x === 1).length > 1 || headings.some((x,i) => i > 0 && x > headings[i-1]+1)) failures.push(fw + ' ' + id + ' ' + headings)
        if (process.env.PICTURES) {
          const part = id === 'typography' ? page.locator('#ty-h1').locator('..') : stage
          await part.evaluate(n => n.scrollIntoView({block:'center'}))
          const {x,y,width,height} = (await part.boundingBox())!
          console.log('PIC ' + (await page.screenshot({clip:{x,y:Math.max(y,0)+Math.max(0,height/2-50),width,height:90},type:'jpeg',quality:36})).toString('base64'))
        }
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'dates') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      for (const id of ['calendar','range-calendar']) {
        const stage = await visit(fw, id, 1280)
        const months = stage.locator('[data-slot=calendar-month]')
        const days = await stage.locator('[data-slot=calendar-day][data-selected]').allTextContents()
        if (await months.count() !== (id === 'calendar' ? 1 : 2) || days.join() !== (id === 'calendar' ? '' : '10,11,12,13')) failures.push(fw + ' ' + id + ' ' + days)
        if (process.env.PICTURES) console.log('PIC ' + (await months.first().screenshot({type:'jpeg',quality:40})).toString('base64'))
      }
    }
    assert.deepEqual(failures, [])
  }
  if (!process.argv[2] || process.argv[2] === 'radio') {
    const failures: string[] = []
    for (const fw of ['react', 'vue', 'svelte', 'solid', 'angular']) {
      await visit(fw, 'radio-group', 768)
      const api = page.locator('[data-section-id=api]')
      for (const id of ['radio','radio-group']) {
        if (!(await api.locator('a[href="/docs/' + id + '?framework=' + fw + '"]').count())) failures.push(fw + ' ' + id)
      }
      if (process.env.PICTURES) console.log('PIC ' + (await api.locator('p').first().screenshot({type:'jpeg'})).toString('base64'))
      await page.goto(site.url + '/docs/radio?framework=' + fw, {waitUntil:'networkidle'})
      if (!await page.locator('[data-cross=ui][href="/ui/components/radio-group?framework=' + fw + '"]').count()) failures.push(fw + ' reverse')
    }
    assert.deepEqual(failures, [])
  }
} finally {
  await browser.close()
  site.stop()
}

async function contrast(node: import('@playwright/test').Locator) {
  const page = node.page()
  const results: Record<string, number> = {}
  await page.addStyleTag({ content: '* { transition: none !important }' })
  for (const dir of ['packages/ui/tokens/themes', 'packages/ui/tokens/create']) {
    for (const file of readdirSync(dir).filter((name) => name.endsWith('.css'))) {
      const css = readFileSync(dir + '/' + file, 'utf8')
      for (const mode of ['light', 'dark']) {
        const rule = css.split(mode === 'light' ? ':root {' : '.dark {').at(-1)!.split('}')[0]
        results[file + ' ' + mode] = await node.evaluate((target, { mode, rule }) => {
          const root = document.documentElement
          root.dataset.theme = mode
          for (const assignment of rule.split(';')) {
            const [name, value] = assignment.trim().split(':')
            if (name.startsWith('--')) root.style.setProperty('--ui-' + name.slice(2), value.trim())
          }
          const canvas = document.createElement('canvas').getContext('2d')!
          const paint = (color: string) => {
            canvas.fillStyle = color
            canvas.fillRect(0, 0, 1, 1)
            const [r, g, b] = Array.from(canvas.getImageData(0, 0, 1, 1).data, (v) => {
              const c = v / 255
              return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
            })
            return 0.05 + r * 0.2126 + g * 0.7152 + b * 0.0722
          }
          paint(getComputedStyle(root).getPropertyValue('--ui-background'))
          const box = target.closest('[data-slot=grid-list-item-content]') ?? target
          const style = getComputedStyle(box)
          canvas.globalAlpha = Number(style.opacity)
          const bg = paint(style.backgroundColor)
          if (canvas.globalAlpha < 1) {
            canvas.globalAlpha = 1
            paint(getComputedStyle(root).getPropertyValue('--ui-background'))
            canvas.globalAlpha = Number(style.opacity)
          }
          const fg = paint(getComputedStyle(target).color)
          return Math.max(bg, fg) / Math.min(bg, fg)
        }, { mode, rule })
      }
    }
  }
  assert.equal(Object.keys(results).length, 20)
  return results
}
