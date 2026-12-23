import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../ui-core/test/primitive/kernel'
import { renderCameraCapture, stub } from './camera-capture-fixture'

const isWebKit =
  typeof navigator !== 'undefined' && /AppleWebKit(?!.*(Chrome|jsdom))/.test(navigator.userAgent)

/** Firefox delivers no event a script dispatches on a real track. */
function ownEvents(track: MediaStreamTrack) {
  const events = new EventTarget()
  for (const key of ['addEventListener', 'removeEventListener', 'dispatchEvent'] as const) {
    stub(track, key, events[key].bind(events))
  }
  return track
}

// The picture of the fake camera: its left half is red, its right half blue.
describe.skipIf(typeof document === 'undefined')('CameraCapture in a browser', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../src/camera-capture')
  let bindPart: typeof import('../src/primitive').bindPart
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../src/camera-capture')
    bindPart = (await import('../src/primitive')).bindPart
  })

  const cleanups: (() => void)[] = []
  let tracks: MediaStreamTrack[]
  let requests: number
  beforeEach(() => {
    tracks = []
    requests = 0
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 200
    const drawing = canvas.getContext('2d')!
    const draw = () => {
      drawing.fillStyle = 'red'
      drawing.fillRect(0, 0, 160, 200)
      drawing.fillStyle = 'blue'
      drawing.fillRect(160, 0, 160, 200)
    }
    draw()
    const timer = setInterval(draw, 30)
    const media = Object.assign(new EventTarget(), {
      enumerateDevices: async () => [],
      async getUserMedia() {
        requests += 1
        const stream = canvas.captureStream(30)
        for (const track of stream.getTracks()) tracks.push(ownEvents(track))
        return stream
      },
    })
    cleanups.push(stub(navigator, 'mediaDevices', media), () => clearInterval(timer))
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
  })

  const render = (
    options: Record<string, unknown> = {},
    container: HTMLElement = document.body,
  ) => {
    const rendered = renderCameraCapture(k, module.cameraCapturePrimitive, bindPart, {
      options,
      container,
    })
    cleanups.push(rendered.unmount)
    return rendered
  }
  type Rendered = ReturnType<typeof render>
  const statusOf = ({ root }: Rendered) => root.getAttribute('data-status')
  const ready = (rendered: Rendered) =>
    vi.waitFor(
      () => {
        const video = rendered.get('video') as HTMLVideoElement
        // WebKit gives an element that joins a canvas stream late no frame until it loads again.
        if (isWebKit && video.readyState < 2) video.load()
        expect(rendered.get('captureTrigger')?.hasAttribute('aria-disabled')).toBe(false)
      },
      { timeout: 5000, interval: isWebKit ? 500 : 50 },
    )
  const live = async (options?: Record<string, unknown>, container?: HTMLElement) => {
    const rendered = render(options, container)
    rendered.press('startTrigger')
    await ready(rendered)
    return rendered
  }
  const take = async (rendered: Rendered) => {
    rendered.press('captureTrigger')
    await vi.waitFor(() => expect(statusOf(rendered)).toBe('captured'))
  }
  /** Whether the left of the photo is red, as the camera saw it. */
  const isLeftRed = async (file: File) => {
    const bitmap = await createImageBitmap(file)
    const canvas = document.createElement('canvas')
    canvas.width = bitmap.width
    canvas.height = bitmap.height
    const drawing = canvas.getContext('2d')!
    drawing.drawImage(bitmap, 0, 0)
    const [red, , blue] = drawing.getImageData(20, 20, 1, 1).data
    expect(Math.abs(red - blue)).toBeGreaterThan(100)
    return red > blue
  }

  it.each([
    { type: 'image/jpeg', name: 'photo.jpg', mirrorCapture: false },
    { type: 'image/png', name: 'photo.png', mirrorCapture: true },
  ])('hands over a $type of the whole frame', async ({ type, name, mirrorCapture }) => {
    const onCapture = vi.fn()
    const rendered = await live({ type, mirrorCapture, onCapture })
    await take(rendered)
    const preview = rendered.get('preview') as HTMLImageElement
    await preview.decode()
    expect([preview.naturalWidth, preview.naturalHeight]).toEqual([320, 200])
    rendered.press('confirmTrigger')
    const file = onCapture.mock.calls[0][0] as File
    expect([file.name, file.type]).toEqual([name, type])
    expect(await isLeftRed(file)).toBe(!mirrorCapture)
    expect(tracks.map(({ readyState }) => readyState)).toEqual(['ended'])
  })

  it('retakes on the same track, with a new frame', async () => {
    const onCapture = vi.fn()
    const rendered = await live({ onCapture })
    await take(rendered)
    expect(tracks[0].enabled).toBe(false)
    rendered.press('retakeTrigger')
    await ready(rendered)
    expect(requests).toBe(1)
    expect((rendered.get('video') as HTMLVideoElement).paused).toBe(false)
    await take(rendered)
    rendered.press('confirmTrigger')
    expect(onCapture).toHaveBeenCalledTimes(1)
  })

  it('writes the aspect ratio of the frame, which CSS can use', async () => {
    const rendered = await live()
    const box = document.createElement('div')
    box.style.cssText = 'width:160px;aspect-ratio:var(--camera-capture-aspect-ratio)'
    rendered.root.append(box)
    expect(box.offsetHeight).toBe(100)
  })

  describe('is not on without a place on the page', () => {
    const style = (property: string, value: string) => (element: HTMLElement) =>
      element.style.setProperty(property, value)
    it.each([
      { name: 'the Root gets display: none', target: 'root', hide: style('display', 'none') },
      { name: 'its container does', target: 'container', hide: style('display', 'none') },
      {
        name: 'its container is `hidden`',
        target: 'container',
        hide: (element: HTMLElement) => {
          element.hidden = true
        },
      },
      {
        name: 'the container of a Root with display: contents does',
        target: 'container',
        contents: true,
        hide: style('display', 'none'),
      },
    ])('$name', async ({ target, hide, contents }) => {
      const errors: string[] = []
      const report = (event: ErrorEvent) => errors.push(event.message)
      window.addEventListener('error', report)
      cleanups.push(() => window.removeEventListener('error', report))
      const container = document.createElement('div')
      document.body.append(container)
      const rendered = render({}, container)
      if (contents) rendered.root.style.display = 'contents'
      rendered.press('startTrigger')
      await ready(rendered)
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(tracks[0].readyState).toBe('live')
      hide(target === 'root' ? rendered.root : container)
      await vi.waitFor(() => expect(tracks[0].readyState).toBe('ended'))
      expect(statusOf(rendered)).toBe('idle')
      await new Promise((resolve) => setTimeout(resolve, 50))
      expect(errors).toEqual([])
    })

    it('a `dialog` that is closed with the camera on, and one that opens with `autoStart`', async () => {
      const dialog = document.createElement('dialog')
      document.body.append(dialog)
      render({ autoStart: true }, dialog)
      await new Promise((resolve) => setTimeout(resolve, 100))
      expect(requests).toBe(0)
      dialog.showModal()
      await vi.waitFor(() => expect(tracks[0]?.readyState).toBe('live'))
      dialog.close()
      await vi.waitFor(() => expect(tracks[0].readyState).toBe('ended'))
    })

    it.each([{ display: 'block' }, { display: 'contents' }])(
      'waits with `start()` until a Root with display: $display is shown',
      async ({ display }) => {
        const actionsRef = { current: null as { start(): void } | null }
        const container = document.createElement('div')
        container.style.display = 'none'
        document.body.append(container)
        const rendered = render({ actionsRef }, container)
        rendered.root.style.display = display
        actionsRef.current!.start()
        await new Promise((resolve) => setTimeout(resolve, 100))
        expect(requests).toBe(0)
        container.style.display = ''
        await vi.waitFor(() => expect(tracks[0]?.readyState).toBe('live'))
      },
    )

    it('stays on for a Root that is moved off the screen', async () => {
      const rendered = await live()
      rendered.root.style.cssText = 'position:absolute;top:-9999px;height:0;overflow:hidden'
      await new Promise((resolve) => setTimeout(resolve, 150))
      expect(tracks[0].readyState).toBe('live')
    })
  })

  it('ends as `interrupted` on a real track', async () => {
    const rendered = await live()
    tracks[0].dispatchEvent(new Event('ended'))
    expect(rendered.root.getAttribute('data-error')).toBe('interrupted')
    expect(tracks[0].readyState).toBe('ended')
  })
})
