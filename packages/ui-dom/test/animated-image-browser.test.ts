import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'

// Each file is red for two seconds, then blue for a minute.
const files = {
  GIF: new URL('./fixtures/animated-image/animated.gif', import.meta.url).href,
  WebP: new URL('./fixtures/animated-image/animated.webp', import.meta.url).href,
  APNG: new URL('./fixtures/animated-image/animated.png', import.meta.url).href,
}
const STILL = new URL('./fixtures/animated-image/still.gif', import.meta.url).href
const RED = [255, 0, 0]
const BLUE = [0, 0, 255]
const WHITE = [255, 255, 255]

const readPixel = (source: CanvasImageSource) => {
  const canvas = document.createElement('canvas')
  canvas.width = 1
  canvas.height = 1
  const context = canvas.getContext('2d')!
  context.drawImage(source, 0, 0, 1, 1)
  return Array.from(context.getImageData(0, 0, 1, 1).data).slice(0, 3)
}

describe.skipIf(typeof document === 'undefined')('AnimatedImage in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/animated-image')
  let bindPart: typeof import('../src/primitive').bindPart
  let browser: typeof import('vitest/browser')
  const cleanups: (() => void)[] = []
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/animated-image')
    bindPart = (await import('../src/primitive')).bindPart
    browser = await import('vitest/browser')
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    vi.restoreAllMocks()
  })

  const render = (
    image: Record<string, unknown>,
    {
      options = {},
      element,
      css = '',
    }: { options?: object; element?: HTMLImageElement; css?: string } = {},
  ) => {
    const instance = k.kernel.createInstance(module.animatedImagePrimitive, {
      host: k.testHost.host(),
      options,
    })
    // Only what changed, as renderers do: the same `src` again would load the image again.
    const write = (target: Element, attrs: Record<string, string | undefined>) => {
      for (const [name, value] of Object.entries(attrs)) {
        if (value === undefined) target.removeAttribute(name)
        else if (target.getAttribute(name) !== value) target.setAttribute(name, value)
      }
    }
    const part = (
      slot: 'root' | 'playControl' | 'source' | 'image' | 'still',
      target: Element,
      parent: Element,
      props: Record<string, unknown> = {},
    ) => {
      const handle = instance.part(slot, props)
      let bound = false
      let unbind = () => {}
      const stop = handle.watch(
        () => props,
        ({ attrs, present }) => {
          write(target, attrs)
          if (present === bound) return
          bound = present
          if (present) {
            if (!target.isConnected) parent.append(target)
            unbind = bindPart(instance, slot, target, props)
          } else {
            unbind()
            target.remove()
          }
        },
      )
      cleanups.push(() => {
        stop()
        if (bound) unbind()
      })
      return target
    }
    const style = document.createElement('style')
    style.textContent =
      '.shown{position:relative;width:32px;height:32px}' +
      `.shown img,.shown canvas{position:absolute;inset:0;width:32px;height:32px;${css}}`
    document.body.append(style)
    const root = document.createElement('div')
    root.className = 'shown'
    const picture = document.createElement('picture')
    root.append(picture)
    const button = part('playControl', document.createElement('button'), document.body)
    const source = part('source', document.createElement('source'), picture, {
      stillSrc: image.stillSrc,
    })
    if (element) picture.append(element)
    const img = part('image', element ?? document.createElement('img'), picture, image)
    img.setAttribute('alt', '')
    const still = part('still', document.createElement('canvas'), root)
    part('root', root, document.body)
    return {
      button,
      root,
      source,
      img: img as HTMLImageElement,
      still: still as HTMLCanvasElement,
      setSrc(src: string) {
        image.src = src
        write(img, instance.part('image', image).evaluate(image).attrs)
      },
    }
  }
  /** The color on the screen, which the DOM cannot tell. */
  const see = async (element: Element) => {
    const shot = new Image()
    const base64 = await browser.page
      .elementLocator(element)
      .screenshot({ base64: true, save: false } as never)
    shot.src = `data:image/png;base64,${
      typeof base64 === 'string' ? base64 : (base64 as { base64: string }).base64
    }`
    await shot.decode()
    return readPixel(shot)
  }
  const press = (button: Element) => (button as HTMLElement).click()
  const waitForColor = (element: Element, color: number[]) =>
    vi.waitFor(async () => expect(await see(element)).toEqual(color), {
      timeout: 15000,
      interval: 200,
    })

  it.each(Object.entries(files))(
    'stops a %s that has moved on at its first frame',
    async (_, src) => {
      const { root, button, img, still } = render({ src })
      await waitForColor(root, BLUE)
      expect(still.hasAttribute('data-visible')).toBe(false)
      press(button)
      expect(still.hasAttribute('data-visible')).toBe(true)
      expect([still.width, still.height]).toEqual([16, 16])
      expect(readPixel(still)).toEqual(RED)
      expect(await see(root)).toEqual(RED)
      expect(getComputedStyle(img).opacity).toBe('0')
      press(button)
      expect(await see(root)).toEqual(BLUE)
    },
  )

  it('draws the first frame of an image that moved on before it was bound', async () => {
    const element = document.createElement('img')
    element.src = files.GIF
    document.body.append(element)
    await waitForColor(element, BLUE)
    const { root, button, still } = render({ src: files.GIF }, { element })
    // Firefox loads an `img` again when it moves into the `picture`.
    await vi.waitFor(() => expect(element.hasAttribute('data-loading')).toBe(false))
    press(button)
    expect(still.hasAttribute('data-visible')).toBe(true)
    expect(readPixel(still)).toEqual(RED)
    expect(await see(root)).toEqual(RED)
  })

  it('shows `stillSrc`, then the animation again', async () => {
    const { root, button, img, still } = render({ src: files.GIF, stillSrc: STILL })
    await waitForColor(root, BLUE)
    press(button)
    await vi.waitFor(() => expect(img.currentSrc).toBe(STILL))
    await vi.waitFor(() => expect(img.hasAttribute('data-loading')).toBe(false))
    expect(await see(root)).toEqual(RED)
    expect(still.isConnected).toBe(false)
    press(button)
    await vi.waitFor(() => expect(img.currentSrc).toBe(files.GIF))
    await vi.waitFor(() => expect(img.hasAttribute('data-loading')).toBe(false))
    // Firefox and WebKit may go on with an animation they have already shown.
    if (browser.server.browser === 'chromium') expect(await see(root)).toEqual(RED)
    await waitForColor(root, BLUE)
  })

  it('shows nothing that moves while `stillSrc` loads', async () => {
    const commands = browser.commands as unknown as Record<
      'holdRequests' | 'releaseRequests',
      () => Promise<void>
    >
    await commands.holdRequests()
    try {
      const { root, button, img } = render({ src: files.GIF, stillSrc: `${STILL}?held` })
      await waitForColor(root, BLUE)
      press(button)
      await new Promise((resolve) => setTimeout(resolve, 300))
      expect(root.hasAttribute('data-playing')).toBe(false)
      expect(img.hasAttribute('data-loading')).toBe(true)
      expect(await see(root)).toEqual(WHITE)
      expect(img.getAttribute('alt')).toBe('')
      await commands.releaseRequests()
      await waitForColor(root, RED)
      expect(img.hasAttribute('data-loading')).toBe(false)
    } finally {
      await commands.releaseRequests()
    }
  })

  it('shows the failed image, not the animation, when `stillSrc` fails', async () => {
    const { root, button, img } = render({ src: files.GIF, stillSrc: 'data:image/gif;base64,AAAA' })
    await waitForColor(root, BLUE)
    press(button)
    await vi.waitFor(() => expect(img.hasAttribute('data-error')).toBe(true))
    expect(getComputedStyle(img).opacity).toBe('1')
    expect(await see(root)).not.toEqual(BLUE)
  })

  it.each([
    { name: 'there is no 2d context', getContext: () => null },
    {
      name: 'drawing throws',
      getContext: () => ({
        drawImage() {
          throw new DOMException('no memory', 'InvalidStateError')
        },
      }),
    },
  ])('hides a stopped image when $name', async ({ getContext }) => {
    const { root, button, img, still } = render({ src: files.GIF })
    await waitForColor(root, BLUE)
    vi.spyOn(still, 'getContext').mockImplementation(getContext as never)
    press(button)
    expect(still.hasAttribute('data-visible')).toBe(false)
    expect(getComputedStyle(img).opacity).toBe('0')
    expect(img.hasAttribute('aria-hidden')).toBe(false)
    expect(await see(root)).toEqual(WHITE)
    press(button)
    expect(await see(root)).toEqual(BLUE)
  })

  it('keeps the crop of the image with the same `object-fit` and `object-position`', async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 64
    canvas.height = 16
    const context = canvas.getContext('2d')!
    context.fillStyle = 'red'
    context.fillRect(0, 0, 64, 16)
    context.fillStyle = 'blue'
    context.fillRect(32, 0, 32, 16)
    const { root, button, still } = render(
      { src: canvas.toDataURL() },
      { css: 'object-fit:cover;object-position:right center' },
    )
    await waitForColor(root, BLUE)
    press(button)
    expect(still.hasAttribute('data-visible')).toBe(true)
    expect(await see(root)).toEqual(BLUE)
  })

  it('stops an image of another origin', async () => {
    const other = ['[::1]', 'other.localhost', '127.0.0.1'].map((host) => {
      const url = new URL(files.GIF)
      url.hostname = host
      return url.href
    })
    const src = await Promise.any(
      other.map(async (href) => {
        const probe = new Image()
        probe.src = href
        await probe.decode()
        return href
      }),
    )
    const { root, button, img, still } = render({ src })
    await vi.waitFor(() => expect(img.complete && img.naturalWidth).toBe(16))
    await vi.waitFor(() => expect(img.hasAttribute('data-loading')).toBe(false))
    press(button)
    expect(still.hasAttribute('data-visible')).toBe(true)
    expect(still.width).toBe(16)
    expect(() => still.toDataURL()).toThrow()
    expect(await see(root)).toEqual(RED)
  })

  it('draws a new source while stopped', async () => {
    const canvas = document.createElement('canvas')
    canvas.width = 8
    canvas.height = 8
    const context = canvas.getContext('2d')!
    context.fillStyle = 'blue'
    context.fillRect(0, 0, 8, 8)
    const { setSrc, still } = render({ src: files.GIF }, { options: { defaultPlaying: false } })
    await vi.waitFor(() => expect(still.hasAttribute('data-visible')).toBe(true))
    expect(readPixel(still)).toEqual(RED)
    setSrc(canvas.toDataURL())
    await vi.waitFor(() => expect(readPixel(still)).toEqual(BLUE))
    expect(still.width).toBe(8)
    expect(still.hasAttribute('data-visible')).toBe(true)
  })

  it('leaves no canvas after a load error', async () => {
    const { img, still } = render({ src: 'data:image/gif;base64,AAAA' })
    await vi.waitFor(() => expect(img.hasAttribute('data-error')).toBe(true))
    expect(still.isConnected).toBe(false)
    expect(getComputedStyle(img).opacity).toBe('1')
  })

  it('reads a lazy image that has not started as loading', async () => {
    const spacer = document.createElement('div')
    spacer.style.height = '20000px'
    document.body.append(spacer)
    const element = document.createElement('img')
    element.loading = 'lazy'
    const { img } = render({ src: `${files.GIF}?lazy` }, { element })
    await new Promise((resolve) => setTimeout(resolve, 300))
    expect(img.hasAttribute('data-loading')).toBe(true)
    img.scrollIntoView()
    await vi.waitFor(() => expect(img.hasAttribute('data-loading')).toBe(false))
    expect(img.hasAttribute('data-error')).toBe(false)
  })

  it('shows the still from the markup under reduced motion until a press', async ({ skip }) => {
    if (browser.server.browser !== 'chromium') skip()
    const emulate = (value: string) =>
      (browser.cdp() as unknown as { send(name: string, params: object): Promise<void> }).send(
        'Emulation.setEmulatedMedia',
        { features: [{ name: 'prefers-reduced-motion', value }] },
      )
    await emulate('reduce')
    try {
      const picture = document.createElement('picture')
      const source = document.createElement('source')
      source.media = '(prefers-reduced-motion: reduce)'
      source.srcset = STILL
      const image = document.createElement('img')
      picture.append(source, image)
      image.src = files.GIF
      document.body.append(picture)
      await image.decode()
      expect(image.currentSrc).toBe(STILL)

      const parts = render({ src: files.GIF, stillSrc: STILL })
      expect(parts.root.hasAttribute('data-playing')).toBe(false)
      await vi.waitFor(() => expect(parts.img.currentSrc).toBe(STILL))
      press(parts.button)
      expect(parts.source.isConnected).toBe(false)
      await vi.waitFor(() => expect(parts.img.currentSrc).toBe(files.GIF))
      await waitForColor(parts.root, BLUE)
    } finally {
      await emulate('')
    }
  })
})
