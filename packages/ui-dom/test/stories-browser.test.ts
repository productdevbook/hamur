import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { mount } from './primitive/mount'

/** A muted webm the browser makes itself, about `ms` long. */
async function recordVideo(ms: number) {
  const canvas = document.createElement('canvas')
  canvas.width = 32
  canvas.height = 32
  const context = canvas.getContext('2d')!
  const recorder = new MediaRecorder(canvas.captureStream(30))
  const chunks: Blob[] = []
  recorder.ondataavailable = (event) => chunks.push(event.data)
  const stopped = new Promise((resolve) => {
    recorder.onstop = resolve
  })
  recorder.start()
  const draw = setInterval(() => {
    context.fillStyle = `rgb(${Date.now() % 255} 0 0)`
    context.fillRect(0, 0, 32, 32)
  }, 30)
  await new Promise((resolve) => setTimeout(resolve, ms))
  clearInterval(draw)
  recorder.stop()
  await stopped
  return URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }))
}

describe.skipIf(typeof document === 'undefined')('Stories in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let kernel: typeof import('@hamur/ui-core/primitive/index')
  let module: typeof import('../src/stories')
  let browser: typeof import('vitest/browser')
  const unmounts: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    kernel = await import('@hamur/ui-core/primitive/index')
    module = await import('../src/stories')
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const unmount of unmounts.splice(0).toReversed()) unmount()
    document.body.innerHTML = ''
  })

  function render(contents: string[], options: Record<string, unknown> = {}) {
    const instance = kernel.createInstance(module.storiesPrimitive, {
      host: k.testHost.host(),
      options: { count: contents.length, ...options } as never,
    })
    const part = (...args: Parameters<typeof mount>) => {
      const mounted = mount(...args)
      unmounts.push(mounted.unmount)
      return mounted.element
    }
    const root = part(instance, 'root', { tag: 'div' })
    root.style.cssText = 'position:relative;width:300px;height:400px'
    const container = () => root
    const control = part(instance, 'autoplayControl', { tag: 'button', container })
    control.textContent = 'Play or pause'
    const viewport = part(instance, 'viewport', { tag: 'div', container })
    viewport.style.cssText = 'position:absolute;inset:60px 0 0'
    const itemsAt = unmounts.length
    const items = contents.map((html, index) =>
      part(instance, 'item', {
        tag: 'div',
        props: { index },
        container: () =>
          ({
            append(element: HTMLElement) {
              element.innerHTML = html
              viewport.append(element)
            },
          }) as unknown as Element,
      }),
    )
    const next = part(instance, 'next', { tag: 'button', container })
    next.style.cssText = 'position:absolute;inset:200px 0 0 150px'
    next.dataset.testid = 'next'
    const unmountItem = (index: number) => unmounts[itemsAt + index]()
    const value = () => instance.state.value
    return { instance, root, control, viewport, items, next, unmountItem, value }
  }

  it('runs once the Root is on the screen, and not below it', async () => {
    const spacer = document.createElement('div')
    spacer.style.height = '3000px'
    document.body.append(spacer)
    const t = render(['A', 'B'], { duration: 100 })
    await vi.waitFor(() => expect(t.root.hasAttribute('data-paused')).toBe(true))
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(t.value()).toBe(0)
    t.root.scrollIntoView()
    await vi.waitFor(() => expect(t.value()).toBe(1))
  })

  it('goes on for a click and not for a hold of the mouse', async () => {
    const t = render(['A', 'B', 'C'], { duration: 60_000 })
    const next = browser.page.getByTestId('next')
    await browser.userEvent.click(next)
    expect(t.value()).toBe(1)
    await browser.userEvent.click(next, { delay: 700 })
    expect(t.root.hasAttribute('data-held')).toBe(false)
    expect(t.value()).toBe(1)
    await browser.userEvent.click(next)
    expect(t.value()).toBe(2)
    expect(t.instance.state.playing).toBe(true)
  })

  it('stops for the Tab key, and Enter plays it', async () => {
    const t = render(['A', 'B'], { duration: 60_000 })
    await vi.waitFor(() => expect(t.instance.state.playing).toBe(true))
    await browser.userEvent.keyboard('{Tab}')
    expect(document.activeElement).toBe(t.control)
    expect(t.instance.state.playing).toBe(false)
    await browser.userEvent.keyboard('{Enter}')
    expect(t.instance.state.playing).toBe(true)
    await browser.userEvent.keyboard('{ArrowRight}')
    expect(t.value()).toBe(1)
    expect(document.activeElement).toBe(t.control)
  })

  it('does not hold for a press beside a control in the Viewport', async () => {
    const t = render(['<p data-testid="text">text</p>', 'B'], { duration: 60_000 })
    await browser.userEvent.click(browser.page.getByTestId('text'))
    expect(t.viewport.contains(document.activeElement)).toBe(false)
    await vi.waitFor(() => expect(t.root.hasAttribute('data-paused')).toBe(false))
  })

  it('moves the focus of an item an arrow hides to the Viewport', async () => {
    const t = render(['<button>More</button>', 'B'], { duration: 60_000 })
    await browser.userEvent.keyboard('{Tab}{Tab}')
    expect(t.items[0].contains(document.activeElement)).toBe(true)
    await browser.userEvent.keyboard('{ArrowRight}')
    expect(t.items[0].hidden).toBe(true)
    expect(document.activeElement).toBe(t.viewport)
  })

  it('lets go of the focus of an Item that is removed', async () => {
    const t = render(['<button>More</button>', 'B'], { duration: 60_000 })
    t.items[0].querySelector('button')!.focus()
    expect(t.instance.state.rotation.focusWithin).toBe(true)
    t.unmountItem(0)
    expect(t.items[0].isConnected).toBe(false)
    await vi.waitFor(() => expect(t.instance.state.rotation.focusWithin).toBe(false))
  })

  it('waits for the new source of an image', async () => {
    const image = (color: string) =>
      `data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' width='9' height='9'><rect width='9' height='9' fill='${color}'/></svg>`
    const t = render([`<img src="${image('red')}">`, 'B'], { duration: 60_000 })
    await vi.waitFor(() => expect(t.root.hasAttribute('data-loading')).toBe(false))
    const element = t.items[0].querySelector('img')!
    const loading: boolean[] = []
    const observer = new MutationObserver(() => loading.push(t.root.hasAttribute('data-loading')))
    observer.observe(t.root, { attributeFilter: ['data-loading'] })
    element.src = `/missing-${Math.random()}.png`
    await vi.waitFor(() => expect(loading).toEqual([true, false]))
    observer.disconnect()
  })

  // Only a browser that records video has a file to play here.
  it.skipIf(typeof MediaRecorder === 'undefined')(
    'plays a video in an item that was hidden, and goes on at its end',
    async () => {
      const source = await recordVideo(600)
      const video = `<video src="${source}" playsinline></video>`
      const onItemSeen = vi.fn()
      const t = render(['A', video, 'C'], { duration: 100, onItemSeen })
      await vi.waitFor(() => expect(t.value()).toBe(1), { timeout: 5000 })
      const element = t.items[1].querySelector('video')!
      await vi.waitFor(() => expect(element.currentTime).toBeGreaterThan(0), { timeout: 5000 })
      expect(element.muted).toBe(true)
      expect(t.value()).toBe(1)
      await vi.waitFor(() => expect(t.value()).toBe(2), { timeout: 10_000 })
      expect(element.ended).toBe(true)
      expect(t.instance.state.playing).toBe(true)
      expect(onItemSeen.mock.calls.map(([index]) => index)).toEqual([0, 1, 2])
      URL.revokeObjectURL(source)
    },
  )

  it.skipIf(typeof MediaRecorder === 'undefined')(
    'starts the last item over when its video gets another source after the end',
    async () => {
      const sources = [await recordVideo(400), await recordVideo(400)]
      const onComplete = vi.fn()
      const t = render([`<video src="${sources[0]}" playsinline></video>`], { onComplete })
      await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(1), { timeout: 10_000 })
      const element = t.items[0].querySelector('video')!
      element.src = sources[1]
      await vi.waitFor(() => expect(element.currentTime).toBeGreaterThan(0), { timeout: 5000 })
      expect(element.ended).toBe(false)
      await vi.waitFor(() => expect(onComplete).toHaveBeenCalledTimes(2), { timeout: 10_000 })
      sources.forEach((source) => URL.revokeObjectURL(source))
    },
  )
})
