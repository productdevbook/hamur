// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { renderCameraCapture, stub } from '../camera-capture-fixture'

class FakeTrack extends EventTarget {
  readonly kind = 'video'
  readyState = 'live'
  enabled = true
  muted = false
  constructor(
    readonly label: string,
    private readonly settings: { deviceId: string; facingMode?: string | undefined },
  ) {
    super()
  }
  getSettings = () => this.settings
  stop = vi.fn(() => {
    this.readyState = 'ended'
  })
  /** The browser ends or mutes it. */
  emit(type: 'ended' | 'mute' | 'unmute') {
    if (type === 'ended') this.readyState = 'ended'
    else this.muted = type === 'mute'
    this.dispatchEvent(new Event(type))
  }
}

interface Call {
  constraints: { audio: boolean; video: Record<string, unknown> }
  /** The tracks that were live when the call was made. */
  live: number
  grant(deviceId?: string, facingMode?: string): Promise<FakeTrack>
  refuse(name: string, constraint?: string): Promise<void>
}

class FakeDevices extends EventTarget {
  readonly calls: Call[] = []
  readonly tracks: FakeTrack[] = []
  cameras = [
    { kind: 'videoinput', deviceId: 'a', label: 'Front' },
    { kind: 'videoinput', deviceId: 'b', label: '' },
    { kind: 'audioinput', deviceId: 'm', label: 'Microphone' },
  ]
  enumerateDevices = vi.fn(async () => this.cameras)
  getUserMedia = vi.fn(
    (constraints: Call['constraints']) =>
      new Promise((resolve, reject) => {
        this.calls.push({
          constraints,
          live: this.tracks.filter(({ readyState }) => readyState === 'live').length,
          grant: async (deviceId = 'a', facingMode) => {
            const label = this.cameras.find((camera) => camera.deviceId === deviceId)?.label ?? ''
            const track = new FakeTrack(label, { deviceId, facingMode })
            this.tracks.push(track)
            resolve({ getTracks: () => [track], getVideoTracks: () => [track] })
            await flush()
            return track
          },
          refuse: async (name, constraint) => {
            reject(Object.assign(new Error(name), { name, constraint }))
            await flush()
          },
        })
      }),
  )
}

const flush = () => vi.advanceTimersByTimeAsync(0)

describe('cameraCapturePrimitive', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let module: typeof import('../../src/camera-capture')
  let bindPart: typeof import('../../src/primitive').bindPart
  beforeAll(async () => {
    k = await loadKernel()
    module = await import('../../src/camera-capture')
    bindPart = (await import('../../src/primitive')).bindPart
  })

  let devices: FakeDevices
  let draws: unknown[][]
  let encode: ((blob: Blob | null) => void)[]
  let encodings: unknown[][]
  let revoked: string[]
  const undo: (() => void)[] = []
  beforeEach(() => {
    vi.useFakeTimers()
    devices = new FakeDevices()
    draws = []
    encode = []
    encodings = []
    revoked = []
    let urls = 0
    const drawing = {
      translate: (...args: unknown[]) => draws.push(['translate', ...args]),
      scale: (...args: unknown[]) => draws.push(['scale', ...args]),
      drawImage: (_: unknown, ...args: unknown[]) => draws.push(['drawImage', ...args]),
    }
    undo.push(
      stub(navigator, 'mediaDevices', devices),
      stub(HTMLMediaElement.prototype, 'play', () => Promise.resolve()),
      // A browser takes only a real stream.
      stub(HTMLMediaElement.prototype, 'srcObject', null),
      stub(HTMLCanvasElement.prototype, 'getContext', () => drawing),
      stub(
        HTMLCanvasElement.prototype,
        'toBlob',
        (done: (blob: Blob | null) => void, ...args: unknown[]) => {
          encode.push(done)
          encodings.push(args)
        },
      ),
      stub(URL, 'createObjectURL', () => `blob:${++urls}`),
      stub(URL, 'revokeObjectURL', (url: string) => revoked.push(url)),
    )
  })
  afterEach(() => {
    for (const each of undo.splice(0).toReversed()) each()
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const render = (
    options: Record<string, unknown> = {},
    given: Parameters<typeof renderCameraCapture>[3] = {},
  ) => {
    const rendered = renderCameraCapture(k, module.cameraCapturePrimitive, bindPart, {
      options,
      ...given,
    })
    undo.push(rendered.unmount)
    return rendered
  }
  type Rendered = ReturnType<typeof render>
  const statusOf = ({ root }: Rendered) => root.getAttribute('data-status')
  const said = (rendered: Rendered) => rendered.get('status')!.textContent!.replace('\u2060', '')
  /** The first frame arrives, or one of another size. */
  const frame = (rendered: Rendered, width = 640, height = 480, readyState = 4) => {
    const video = rendered.get('video')!
    stub(video, 'videoWidth', width)
    stub(video, 'videoHeight', height)
    stub(video, 'readyState', readyState)
    video.dispatchEvent(new Event(readyState >= 2 ? 'loadeddata' : 'resize'))
  }
  const last = () => devices.calls.at(-1)!
  const live = async (
    options: Record<string, unknown> = {},
    given?: Parameters<typeof render>[1],
    facingMode?: string,
  ) => {
    const rendered = render(options, given)
    rendered.press('startTrigger')
    const track = await last().grant('a', facingMode)
    frame(rendered)
    expect(statusOf(rendered)).toBe('live')
    return { rendered, track }
  }
  const take = (rendered: Rendered, type = 'image/jpeg') => {
    rendered.press('captureTrigger')
    encode.at(-1)!(new Blob(['x'], { type }))
    expect(statusOf(rendered)).toBe('captured')
  }
  const captured = async (options: Record<string, unknown> = {}, facingMode?: string) => {
    const result = await live(options, {}, facingMode)
    take(result.rendered)
    return result
  }
  const addButton = () => {
    const button = document.createElement('button')
    document.body.append(button)
    return button
  }

  describe('before a start', () => {
    it('renders the group and the StartTrigger, and asks for nothing', () => {
      const rendered = render()
      expect(rendered.root.getAttribute('role')).toBe('group')
      expect(rendered.root.getAttribute('aria-label')).toBe('Camera')
      expect([...rendered.root.children]).toEqual([
        rendered.get('startTrigger'),
        rendered.get('status'),
      ])
      expect(said(rendered)).toBe('')
      expect(devices.getUserMedia).not.toHaveBeenCalled()
      expect(devices.enumerateDevices).not.toHaveBeenCalled()
    })

    it('reads no browser object while rendering on a server', () => {
      const read = vi.fn()
      undo.push(stub(globalThis, 'navigator', new Proxy({}, { get: read })))
      const instance = k.kernel.createInstance(module.cameraCapturePrimitive, {
        host: { env: 'server' },
        options: { autoStart: true },
      })
      const root = instance.part('root').evaluate({})
      expect(root.attrs).toMatchObject({ role: 'group', 'data-status': 'idle' })
      expect(root.attrs.style).toBeUndefined()
      expect(instance.part('startTrigger').evaluate({}).present).toBe(true)
      expect(instance.part('video').evaluate({}).present).toBe(false)
      expect(read).not.toHaveBeenCalled()
    })

    it('keeps the triggers that do not apply hidden with `keepMounted`', async () => {
      const { rendered } = await live({}, { props: { retakeTrigger: { keepMounted: true } } })
      expect(rendered.get('confirmTrigger')).toBe(null)
      expect(rendered.get('retakeTrigger')!.hidden).toBe(true)
      take(rendered)
      expect(rendered.get('retakeTrigger')!.hidden).toBe(false)
    })

    it('names a trigger from `labels` until its text or the app does', () => {
      const labels = { start: 'Kamera' }
      const name = (props: Record<string, unknown>) =>
        render({ labels }, { props: { startTrigger: props } })
          .get('startTrigger')!
          .getAttribute('aria-label')
      expect(name({})).toBe('Kamera')
      expect(name({ text: 'Start' })).toBe(null)
      expect(name({ 'aria-label': 'Go', text: 'Start' })).toBe('Go')
    })
  })

  describe('the start', () => {
    it('goes through starting to live, with a frame to capture', async () => {
      const onStatusChange = vi.fn()
      const rendered = render({ onStatusChange })
      rendered.press('startTrigger')
      expect(statusOf(rendered)).toBe('starting')
      expect(said(rendered)).toBe('Starting camera')
      expect(last().constraints).toEqual({
        audio: false,
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      })
      await last().grant()
      expect(statusOf(rendered)).toBe('live')
      expect(said(rendered)).toBe('Camera on')
      const trigger = rendered.get('captureTrigger')!
      expect(trigger.getAttribute('aria-disabled')).toBe('true')
      expect(trigger.hasAttribute('disabled')).toBe(false)
      rendered.press('captureTrigger')
      expect(encode).toHaveLength(0)
      frame(rendered, 640, 480, 1)
      expect(trigger.getAttribute('aria-disabled')).toBe('true')
      expect(rendered.root.getAttribute('style')).toContain('640 / 480')
      frame(rendered)
      expect(trigger.hasAttribute('aria-disabled')).toBe(false)
      expect(onStatusChange.mock.calls.map(([status, { reason }]) => [status, reason])).toEqual([
        ['starting', 'trigger-press'],
        ['live', 'none'],
      ])
      expect(onStatusChange.mock.calls[0][1].event.type).toBe('click')
    })

    it('gives the stream to a muted Video that plays in the page', async () => {
      const { rendered, track } = await live()
      const video = rendered.get('video') as HTMLVideoElement
      expect((video.srcObject as MediaStream).getTracks()).toEqual([track])
      expect(video.muted).toBe(true)
      expect(video.autoplay).toBe(true)
      expect(video.hasAttribute('playsinline')).toBe(true)
      expect(video.getAttribute('aria-label')).toBe('Camera preview')
    })

    it('follows a frame of another size', async () => {
      const { rendered } = await live()
      frame(rendered, 480, 640)
      expect(rendered.root.getAttribute('style')).toBe('--camera-capture-aspect-ratio:480 / 640')
    })

    it('starts on mount with `autoStart` only', () => {
      render()
      expect(devices.calls).toHaveLength(0)
      const rendered = render({ autoStart: true })
      expect(devices.calls).toHaveLength(1)
      expect(statusOf(rendered)).toBe('starting')
    })

    it('takes over the open prompt when it is mounted twice', async () => {
      const rendered = render({ autoStart: true })
      rendered.rebind()
      expect(devices.calls).toHaveLength(1)
      const track = await last().grant()
      expect(statusOf(rendered)).toBe('live')
      expect(track.stop).not.toHaveBeenCalled()
    })

    it.each([
      { mirror: 'auto', facing: undefined, mirrored: true },
      { mirror: 'auto', facing: 'environment', mirrored: false },
      { mirror: true, facing: 'environment', mirrored: true },
      { mirror: false, facing: 'user', mirrored: false },
    ])('mirrors ($mirror) a camera facing $facing: $mirrored', async (given) => {
      const { rendered } = await live({ mirror: given.mirror }, {}, given.facing)
      for (const slot of ['root', 'video'] as const) {
        expect(rendered.get(slot)!.hasAttribute('data-mirrored')).toBe(given.mirrored)
        expect(rendered.get(slot)!.getAttribute('data-facing')).toBe(given.facing ?? null)
      }
      expect(rendered.get('video')!.getAttribute('style')).toBe(
        given.mirrored ? 'transform:scaleX(-1)' : null,
      )
    })
  })

  describe('a refusal', () => {
    it.each([
      { name: 'NotAllowedError', error: 'not-allowed', text: /was not allowed/ },
      { name: 'NotFoundError', error: 'not-found', text: /No camera/ },
      { name: 'NotReadableError', error: 'in-use', text: /Another app/ },
      { name: 'AbortError', error: 'failed', text: /could not be started/ },
    ])('shows and says $name as $error, and can be tried again', async ({ name, error, text }) => {
      const onError = vi.fn()
      const rendered = render({ onError })
      rendered.press('startTrigger')
      await last().refuse(name)
      expect(statusOf(rendered)).toBe('error')
      expect(rendered.get('errorMessage')!.getAttribute('data-error')).toBe(error)
      const { state, options } = rendered.instance
      expect(module.getCameraCaptureErrorText(state, options)).toMatch(text)
      expect(said(rendered)).toMatch(text)
      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError).toHaveBeenCalledWith(error, expect.objectContaining({ name }))
      rendered.press('startTrigger')
      expect(devices.calls).toHaveLength(2)
      expect(rendered.get('errorMessage')).toBe(null)
      expect(rendered.root.hasAttribute('data-error')).toBe(false)
    })

    it('is `unsupported` without `mediaDevices`, on every try', () => {
      undo.push(stub(navigator, 'mediaDevices', undefined))
      const onError = vi.fn()
      const onStatusChange = vi.fn()
      const rendered = render({ onError, onStatusChange })
      rendered.press('startTrigger')
      rendered.press('startTrigger')
      expect(onError.mock.calls).toEqual([
        ['unsupported', undefined],
        ['unsupported', undefined],
      ])
      expect(onStatusChange.mock.calls.map(([status]) => status)).toEqual(['error'])
      expect(statusOf(rendered)).toBe('error')
    })

    it('is `insecure-context` on a page that is not secure', () => {
      undo.push(stub(window, 'isSecureContext', false))
      const rendered = render()
      rendered.press('startTrigger')
      expect(rendered.root.getAttribute('data-error')).toBe('insecure-context')
      expect(devices.calls).toHaveLength(0)
    })
  })

  describe('every exit lets the camera go', () => {
    const hide = ({ root }: Rendered) => {
      root.style.display = 'none'
    }
    it.each([
      { name: 'Stop', exit: (rendered: Rendered) => rendered.press('stopTrigger'), idle: true },
      {
        name: '`disabled`',
        exit: (rendered: Rendered) => rendered.update({ disabled: true }),
        idle: true,
      },
      {
        name: 'pagehide',
        exit: () => window.dispatchEvent(new Event('pagehide')),
        idle: true,
      },
      { name: 'unmount', exit: (rendered: Rendered) => rendered.unmount(), idle: false },
    ])('$name, live, captured and while starting', async ({ exit, idle }) => {
      const first = await live()
      exit(first.rendered)
      expect(first.track.readyState).toBe('ended')
      if (idle) expect(statusOf(first.rendered)).toBe('idle')

      const second = await captured()
      const url = second.rendered.get('preview')!.getAttribute('src')
      expect(second.track.readyState).toBe('live')
      exit(second.rendered)
      expect(second.track.readyState).toBe('ended')
      expect(revoked).toEqual([url])

      const third = render()
      third.press('startTrigger')
      exit(third)
      const late = await last().grant()
      expect(late.readyState).toBe('ended')
      if (idle) expect(statusOf(third)).toBe('idle')
    })

    it('stops when the Root is no longer displayed, and not on another resize', async () => {
      const observers = new Set<() => void>()
      undo.push(
        stub(
          window,
          'ResizeObserver',
          class {
            constructor(fn: () => void) {
              observers.add(fn)
            }
            observe() {}
            unobserve() {}
            disconnect() {}
          },
        ),
      )
      const { rendered, track } = await live()
      const resize = () => {
        for (const fn of observers) fn()
        return flush()
      }
      await resize()
      expect(track.readyState).toBe('live')
      hide(rendered)
      await resize()
      expect(track.readyState).toBe('ended')
      expect(statusOf(rendered)).toBe('idle')
    })

    it.each([
      { name: '`autoStart`', autoStart: true, stops: false, calls: 1 },
      { name: '`start()`', autoStart: false, stops: false, calls: 1 },
      { name: '`start()`, dropped by `stop()`,', autoStart: false, stops: true, calls: 0 },
    ])('waits with $name until the Root is displayed', async ({ autoStart, stops, calls }) => {
      let resize = () => {}
      undo.push(
        stub(
          window,
          'ResizeObserver',
          class {
            constructor(fn: () => void) {
              resize = fn
            }
            observe() {}
            unobserve() {}
            disconnect() {}
          },
        ),
      )
      const closed = document.createElement('div')
      closed.style.display = 'none'
      document.body.append(closed)
      const actionsRef = { current: null as { start(): void; stop(): void } | null }
      render({ autoStart, actionsRef }, { container: closed })
      if (!autoStart) actionsRef.current!.start()
      if (stops) actionsRef.current!.stop()
      resize()
      await flush()
      expect(devices.calls).toHaveLength(0)
      closed.style.display = 'block'
      resize()
      await flush()
      expect(devices.calls).toHaveLength(calls)
    })

    it('says nothing on unmount and calls nothing after', async () => {
      const onStatusChange = vi.fn()
      const onError = vi.fn()
      const { rendered, track } = await live({ onStatusChange, onError })
      onStatusChange.mockClear()
      rendered.unmount()
      track.dispatchEvent(new Event('ended'))
      await flush()
      expect(onStatusChange).not.toHaveBeenCalled()
      expect(onError).not.toHaveBeenCalled()
    })
  })

  describe('the photo', () => {
    it('is reviewed, then handed over as a File, and the camera stops', async () => {
      const onCapture = vi.fn()
      const { rendered, track } = await live({
        onCapture,
        type: 'image/webp',
        quality: 0.5,
        fileName: 'card',
      })
      rendered.press('captureTrigger')
      expect(draws).toEqual([['drawImage', 0, 0, 640, 480]])
      expect(encodings).toEqual([['image/webp', 0.5]])
      rendered.press('captureTrigger')
      expect(encode).toHaveLength(1)
      encode[0](new Blob(['xy'], { type: 'image/png' }))
      expect(statusOf(rendered)).toBe('captured')
      expect(said(rendered)).toBe('Photo taken')
      expect(rendered.get('video')).toBe(null)
      expect(rendered.get('preview')!.getAttribute('src')).toBe('blob:1')
      expect(rendered.get('preview')!.getAttribute('alt')).toBe('Photo taken with the camera')
      expect(track.enabled).toBe(false)
      expect(track.readyState).toBe('live')
      expect(onCapture).not.toHaveBeenCalled()
      rendered.press('confirmTrigger')
      expect(onCapture).toHaveBeenCalledTimes(1)
      const [file, details] = onCapture.mock.calls[0]
      expect(file).toBeInstanceOf(File)
      expect([file.name, file.type, file.size]).toEqual(['card.png', 'image/png', 2])
      expect(details.reason).toBe('confirm-press')
      expect(track.readyState).toBe('ended')
      expect(statusOf(rendered)).toBe('idle')
      expect(revoked).toEqual(['blob:1'])
    })

    it.each([
      { mirror: true, mirrorCapture: false, flips: false, preview: true },
      { mirror: true, mirrorCapture: true, flips: true, preview: false },
      { mirror: false, mirrorCapture: true, flips: true, preview: true },
      { mirror: false, mirrorCapture: false, flips: false, preview: false },
    ])(
      'looks as the live picture did: mirror $mirror, mirrorCapture $mirrorCapture',
      async ({ flips, preview, ...options }) => {
        const { rendered } = await captured(options)
        expect(draws.some(([call]) => call === 'scale')).toBe(flips)
        expect(rendered.get('preview')!.getAttribute('style')).toBe(
          preview ? 'transform:scaleX(-1)' : null,
        )
      },
    )

    it('is retaken without a new request', async () => {
      const { rendered, track } = await captured()
      rendered.press('retakeTrigger')
      expect(statusOf(rendered)).toBe('live')
      expect(said(rendered)).toBe('Camera on')
      expect(track.enabled).toBe(true)
      expect(devices.calls).toHaveLength(1)
      expect(revoked).toEqual(['blob:1'])
      const video = rendered.get('video') as HTMLVideoElement
      expect((video.srcObject as MediaStream).getTracks()).toEqual([track])
      expect(rendered.get('captureTrigger')!.getAttribute('aria-disabled')).toBe('true')
      frame(rendered)
      take(rendered)
      expect(rendered.get('preview')!.getAttribute('src')).toBe('blob:2')
    })

    it('outlives its camera, which a retake asks for again', async () => {
      const onError = vi.fn()
      const { rendered, track } = await captured({ onError })
      track.emit('ended')
      expect(statusOf(rendered)).toBe('captured')
      expect(onError).not.toHaveBeenCalled()
      rendered.press('retakeTrigger')
      expect(statusOf(rendered)).toBe('starting')
      expect(devices.calls).toHaveLength(2)
    })

    it('is dropped when the camera is stopped while it is encoded', async () => {
      const onCapture = vi.fn()
      const { rendered } = await live({ onCapture })
      rendered.press('captureTrigger')
      rendered.press('stopTrigger')
      encode[0](new Blob(['x']))
      expect(statusOf(rendered)).toBe('idle')
      expect(rendered.get('preview')).toBe(null)
    })

    it('fails when it cannot be encoded', async () => {
      const { rendered, track } = await live()
      rendered.press('captureTrigger')
      encode[0](null)
      expect(rendered.root.getAttribute('data-error')).toBe('failed')
      expect(track.readyState).toBe('ended')
    })

    it.each(['getContext', 'toBlob'])(
      'fails when `%s` throws, and can be taken again',
      async (name) => {
        const error = new Error('no memory')
        const throws = () => {
          throw error
        }
        const onError = vi.fn()
        const { rendered, track } = await live({ onError })
        const restore = stub(HTMLCanvasElement.prototype, name, throws)
        rendered.press('captureTrigger')
        restore()
        expect(onError.mock.calls).toEqual([['failed', error]])
        expect(track.readyState).toBe('ended')
        rendered.press('startTrigger')
        await last().grant()
        frame(rendered)
        take(rendered)
      },
    )

    it('waits for a frame when the Video has none', async () => {
      const { rendered, track } = await live()
      frame(rendered, 0, 0, 0)
      rendered.press('captureTrigger')
      expect(encode).toHaveLength(0)
      expect(track.readyState).toBe('live')
      frame(rendered)
      take(rendered)
    })
  })

  describe('actionsRef', () => {
    it('drives the component, and `confirm()` right after `capture()` waits for the photo', async () => {
      const actionsRef = {
        current: null as import('../../src/camera-capture').CameraCaptureActions | null,
      }
      const onCapture = vi.fn()
      const onStatusChange = vi.fn()
      const rendered = render({ actionsRef, onCapture, onStatusChange })
      actionsRef.current!.start()
      await last().grant()
      frame(rendered)
      actionsRef.current!.capture()
      actionsRef.current!.confirm()
      expect(onCapture).not.toHaveBeenCalled()
      encode[0](new Blob(['x'], { type: 'image/jpeg' }))
      expect(onCapture).toHaveBeenCalledTimes(1)
      expect(onCapture.mock.calls[0][0].name).toBe('photo.jpg')
      expect(onCapture.mock.calls[0][1].reason).toBe('imperative-action')
      expect(onStatusChange.mock.calls.map(([status]) => status)).toEqual([
        'starting',
        'live',
        'captured',
        'idle',
      ])
      rendered.unmount()
      expect(actionsRef.current).toBe(null)
    })

    it('starts nothing while disabled', () => {
      const actionsRef = { current: null as { start(): void } | null }
      const rendered = render({ actionsRef, disabled: true })
      actionsRef.current!.start()
      rendered.press('startTrigger')
      expect(devices.calls).toHaveLength(0)
      expect(rendered.get('startTrigger')!.getAttribute('aria-disabled')).toBe('true')
      rendered.update({ disabled: false })
      rendered.press('startTrigger')
      expect(devices.calls).toHaveLength(1)
    })
  })

  describe('a picture that does not play', () => {
    const refusePlay = async (name: string) => {
      const error = Object.assign(new Error(name), { name })
      undo.push(stub(HTMLMediaElement.prototype, 'play', () => Promise.reject(error)))
      const onError = vi.fn()
      const rendered = render({ onError })
      rendered.press('startTrigger')
      const track = await last().grant()
      return { rendered, track, onError, error }
    }

    it('is an error, and lets the camera go', async () => {
      const { rendered, track, onError, error } = await refusePlay('NotAllowedError')
      expect(onError.mock.calls).toEqual([['failed', error]])
      expect(statusOf(rendered)).toBe('error')
      expect(track.readyState).toBe('ended')
    })

    it('is none when the play was only cut short', async () => {
      const { rendered, track, onError } = await refusePlay('AbortError')
      expect(onError).not.toHaveBeenCalled()
      expect(statusOf(rendered)).toBe('live')
      expect(track.readyState).toBe('live')
    })
  })

  describe('the interruption', () => {
    it('is an error when the track ends', async () => {
      const onError = vi.fn()
      const { rendered, track } = await live({ onError })
      track.emit('ended')
      expect(rendered.root.getAttribute('data-error')).toBe('interrupted')
      expect(said(rendered)).toBe('The camera stopped. Start it again.')
      expect(onError).toHaveBeenCalledWith('interrupted', undefined)
    })

    it('is an error when the track stays muted, not when it recovers', async () => {
      const { rendered, track } = await live()
      track.emit('mute')
      await vi.advanceTimersByTimeAsync(2900)
      track.emit('unmute')
      await vi.advanceTimersByTimeAsync(5000)
      expect(statusOf(rendered)).toBe('live')
      track.emit('mute')
      await vi.advanceTimersByTimeAsync(3000)
      expect(rendered.root.getAttribute('data-error')).toBe('interrupted')
      expect(track.readyState).toBe('ended')
    })

    it('waits for a hidden page to return', async () => {
      const { rendered, track } = await live()
      const show = (hidden: boolean) => {
        undo.push(stub(document, 'hidden', hidden))
        document.dispatchEvent(new Event('visibilitychange'))
      }
      show(true)
      track.emit('mute')
      await vi.advanceTimersByTimeAsync(60_000)
      expect(statusOf(rendered)).toBe('live')
      show(false)
      await vi.advanceTimersByTimeAsync(2999)
      expect(statusOf(rendered)).toBe('live')
      await vi.advanceTimersByTimeAsync(1)
      expect(rendered.root.getAttribute('data-error')).toBe('interrupted')
    })
  })

  describe('the camera', () => {
    const choose = (rendered: Rendered, deviceId: string) => {
      const select = rendered.get('deviceSelect') as HTMLSelectElement
      select.value = deviceId
      select.dispatchEvent(new Event('change', { bubbles: true }))
    }

    it('is listed after the first start, with its microphones left out', async () => {
      const { rendered } = await live()
      const select = rendered.get('deviceSelect') as HTMLSelectElement
      expect(select.getAttribute('aria-label')).toBe('Camera')
      expect(select.value).toBe('a')
      const { state, options } = rendered.instance
      expect(module.getCameraCaptureDevices(state, options)).toEqual([
        { value: 'a', label: 'Front' },
        { value: 'b', label: 'Camera 2' },
      ])
    })

    it('has no choice with one camera, until another is plugged in', async () => {
      const [first, second] = devices.cameras
      devices.cameras = [first]
      const { rendered } = await live()
      expect(rendered.get('deviceSelect')).toBe(null)
      devices.cameras = [first, second]
      devices.dispatchEvent(new Event('devicechange'))
      await flush()
      expect(rendered.get('deviceSelect')).not.toBe(null)
    })

    it('is changed by letting the old one go first', async () => {
      const onDeviceIdChange = vi.fn()
      const onStatusChange = vi.fn()
      const { rendered, track } = await live({ onDeviceIdChange, onStatusChange })
      onStatusChange.mockClear()
      choose(rendered, 'b')
      expect(onDeviceIdChange).toHaveBeenCalledWith(
        'b',
        expect.objectContaining({ reason: 'input-change' }),
      )
      expect(track.readyState).toBe('ended')
      expect(last().live).toBe(0)
      expect(last().constraints.video).toMatchObject({ deviceId: { exact: 'b' } })
      expect(last().constraints.video).not.toHaveProperty('facingMode')
      expect((rendered.get('deviceSelect') as HTMLSelectElement).value).toBe('b')
      await last().grant('b')
      expect(said(rendered)).toBe('Using Camera 2')
      expect(onStatusChange.mock.calls.map(([status, { reason }]) => [status, reason])).toEqual([
        ['starting', 'input-change'],
        ['live', 'none'],
      ])
    })

    it('asks for the last choice alone, one request at a time', async () => {
      const { rendered } = await live()
      devices.cameras.push({ kind: 'videoinput', deviceId: 'c', label: 'Third' })
      devices.dispatchEvent(new Event('devicechange'))
      await flush()
      choose(rendered, 'b')
      choose(rendered, 'c')
      expect(devices.calls).toHaveLength(2)
      const late = await last().grant('b')
      expect(late.readyState).toBe('ended')
      expect(statusOf(rendered)).toBe('starting')
      expect(devices.calls).toHaveLength(3)
      expect(last().constraints.video).toMatchObject({ deviceId: { exact: 'c' } })
      await last().grant('c')
      expect(said(rendered)).toBe('Using Third')
    })

    it('stays when `onDeviceIdChange` is canceled', async () => {
      const { rendered, track } = await live({
        onDeviceIdChange: (_: string, details: { cancel(): void }) => details.cancel(),
      })
      choose(rendered, 'b')
      expect(track.readyState).toBe('live')
      expect(devices.calls).toHaveLength(1)
      expect((rendered.get('deviceSelect') as HTMLSelectElement).value).toBe('a')
    })

    it('follows a controlled `deviceId` and `facingMode`, not an equal `constraints`', async () => {
      const { rendered } = await live({ deviceId: null, constraints: { width: 640 } })
      rendered.update({ constraints: { width: 640 } })
      expect(devices.calls).toHaveLength(1)
      rendered.update({ facingMode: 'environment' })
      expect(devices.calls).toHaveLength(2)
      await last().grant('b', 'environment')
      expect(said(rendered)).toBe('Camera on')
      rendered.update({ deviceId: 'a' })
      expect(devices.calls).toHaveLength(3)
      await last().grant('a')
      expect(said(rendered)).toBe('Using Front')
    })

    it.each(['OverconstrainedError', 'NotFoundError'])(
      'falls back once to any camera when the chosen one is gone (%s)',
      async (name) => {
        const onError = vi.fn()
        const rendered = render({ defaultDeviceId: 'gone', onError })
        rendered.press('startTrigger')
        await last().refuse(name)
        expect(onError).not.toHaveBeenCalled()
        expect(devices.calls).toHaveLength(2)
        expect(last().constraints.video).toMatchObject({ facingMode: { ideal: 'user' } })
        await last().refuse(name)
        expect(devices.calls).toHaveLength(2)
        expect(onError).toHaveBeenCalledTimes(1)
        expect(onError.mock.calls[0][0]).toBe('not-found')
      },
    )

    it.each([
      { constraint: 'width', calls: 1, error: 'not-found' },
      { constraint: 'deviceId', calls: 2, error: null },
    ])(
      'tries another camera when it is the chosen one that fails: $constraint',
      async ({ constraint, calls, error }) => {
        const rendered = render({
          defaultDeviceId: 'b',
          constraints: { width: { exact: 9000 } },
        })
        rendered.press('startTrigger')
        await last().refuse('OverconstrainedError', constraint)
        expect(devices.calls).toHaveLength(calls)
        expect(rendered.root.getAttribute('data-error')).toBe(error)
      },
    )

    it('does not try another camera after a refused permission', async () => {
      const rendered = render({ defaultDeviceId: 'b' })
      rendered.press('startTrigger')
      await last().refuse('NotAllowedError')
      expect(devices.calls).toHaveLength(1)
      expect(statusOf(rendered)).toBe('error')
    })

    it.each([
      { name: 'after a stop', from: live, leave: 'stopTrigger' as const },
      { name: 'during the review', from: captured, leave: null },
    ])('shows a controlled `deviceId` that changes $name', async ({ from, leave }) => {
      const { rendered } = await from({ deviceId: null })
      if (leave) rendered.press(leave)
      const select = rendered.get('deviceSelect') as HTMLSelectElement
      expect(select.value).toBe('a')
      rendered.update({ deviceId: 'b' })
      expect(select.value).toBe('b')
    })

    it('shows the one in use when the chosen one is gone', async () => {
      const rendered = render({ defaultDeviceId: 'gone' })
      rendered.press('startTrigger')
      await last().refuse('NotFoundError')
      await last().grant('a')
      rendered.update({ quality: 0.5 })
      expect((rendered.get('deviceSelect') as HTMLSelectElement).value).toBe('a')
    })

    it('changed during the review is asked for on the retake', async () => {
      const { rendered, track } = await captured()
      choose(rendered, 'b')
      expect(statusOf(rendered)).toBe('captured')
      expect(devices.calls).toHaveLength(1)
      rendered.press('retakeTrigger')
      expect(track.readyState).toBe('ended')
      expect(last().constraints.video).toMatchObject({ deviceId: { exact: 'b' } })
    })
  })

  describe('focus', () => {
    const start = async (props?: Parameters<typeof render>[1]) => {
      const rendered = render({}, props)
      rendered.get('startTrigger')!.focus()
      rendered.press('startTrigger')
      return rendered
    }

    it.each([{ keepMounted: false }, { keepMounted: true }])(
      'follows the triggers (keepMounted: $keepMounted)',
      async ({ keepMounted }) => {
        const props = Object.fromEntries(
          ['start', 'capture', 'retake', 'confirm', 'stop'].map((name) => [
            `${name}Trigger`,
            { keepMounted },
          ]),
        )
        const rendered = await start({ props })
        const at = () => document.activeElement
        expect(at()).toBe(rendered.get('stopTrigger'))
        await last().grant()
        expect(at()).toBe(rendered.get('captureTrigger'))
        frame(rendered)
        take(rendered)
        expect(at()).toBe(rendered.get('confirmTrigger'))
        rendered.get('retakeTrigger')!.focus()
        rendered.press('retakeTrigger')
        expect(at()).toBe(rendered.get('captureTrigger'))
        frame(rendered)
        take(rendered)
        rendered.press('confirmTrigger')
        expect(at()).toBe(rendered.get('startTrigger'))
        rendered.press('startTrigger')
        await last().grant()
        rendered.get('stopTrigger')!.focus()
        rendered.press('stopTrigger')
        expect(at()).toBe(rendered.get('startTrigger'))
      },
    )

    it('goes to the StartTrigger after an error', async () => {
      const rendered = await start()
      await last().refuse('NotAllowedError')
      expect(document.activeElement).toBe(rendered.get('startTrigger'))
    })

    it('stays on a StopTrigger the user went to', async () => {
      const { rendered } = await live()
      const stop = rendered.get('stopTrigger')!
      stop.focus()
      rendered.update({ facingMode: 'environment' })
      expect(document.activeElement).toBe(stop)
      await last().grant()
      expect(statusOf(rendered)).toBe('live')
      expect(document.activeElement).toBe(stop)
    })

    it('stays on a StopTrigger the user came back to', async () => {
      const outside = addButton()
      const rendered = await start()
      const stop = rendered.get('stopTrigger')!
      expect(document.activeElement).toBe(stop)
      outside.focus()
      stop.focus()
      await last().grant()
      expect(document.activeElement).toBe(stop)
    })

    it('follows from a StopTrigger when the permission prompt took the window', async () => {
      const rendered = await start()
      rendered.get('stopTrigger')!.dispatchEvent(new FocusEvent('blur'))
      await last().grant()
      expect(document.activeElement).toBe(rendered.get('captureTrigger'))
    })

    it('is not taken from elsewhere', async () => {
      const outside = addButton()
      const rendered = await start()
      outside.focus()
      await last().grant()
      frame(rendered)
      take(rendered)
      rendered.press('confirmTrigger')
      expect(document.activeElement).toBe(outside)
    })

    it('stays where it went before the next trigger was in place', async () => {
      const outside = addButton()
      const attach = (slot: string) => {
        if (slot === 'captureTrigger') outside.focus()
      }
      const rendered = await start({ attach })
      expect(document.activeElement).toBe(rendered.get('stopTrigger'))
      await last().grant()
      expect(rendered.get('captureTrigger')).not.toBe(null)
      expect(document.activeElement).toBe(outside)
    })

    it('is not taken when nothing had it', async () => {
      const { rendered } = await captured()
      rendered.press('stopTrigger')
      expect(document.activeElement).toBe(document.body)
    })

    it('waits for the next trigger when one is not rendered', async () => {
      const rendered = await start({ without: ['stopTrigger'] })
      expect(document.activeElement).toBe(document.body)
      await last().grant()
      expect(document.activeElement).toBe(rendered.get('captureTrigger'))
    })

    it('leaves a DeviceSelect that goes', async () => {
      const { rendered } = await live()
      rendered.get('deviceSelect')!.focus()
      expect(document.activeElement).toBe(rendered.get('deviceSelect'))
      devices.cameras = devices.cameras.slice(0, 1)
      devices.dispatchEvent(new Event('devicechange'))
      await flush()
      expect(rendered.get('deviceSelect')).toBe(null)
      expect(document.activeElement).toBe(rendered.get('captureTrigger'))
    })
  })

  describe('the codes', () => {
    const code = (rawValue: string) => ({ rawValue, format: 'qr_code' })
    const make = (...results: string[][]) => ({
      detect: vi.fn(async (_source: unknown) => (results.shift() ?? []).map(code)),
    })
    const wait = (ms: number) => vi.advanceTimersByTimeAsync(ms)

    it('are reported once while they stay, every `detectInterval`', async () => {
      const onDetect = vi.fn()
      const detector = make(['a'], ['a'], ['a', 'b'])
      const { rendered } = await live({ detector, onDetect, detectInterval: 100 })
      await flush()
      expect(detector.detect).toHaveBeenCalledTimes(1)
      expect(detector.detect.mock.calls[0][0]).toBe(rendered.get('video'))
      expect(onDetect.mock.calls).toEqual([[[code('a')]]])
      expect(said(rendered)).toBe('Code found')
      await wait(99)
      expect(detector.detect).toHaveBeenCalledTimes(1)
      await wait(1)
      expect(detector.detect).toHaveBeenCalledTimes(2)
      expect(onDetect).toHaveBeenCalledTimes(1)
      await wait(100)
      expect(onDetect.mock.calls[1]).toEqual([[code('b')]])
    })

    it('are read one call at a time, and not without a picture on show', async () => {
      let resolve = (_: unknown[]) => {}
      const detector = {
        detect: vi.fn(
          () =>
            new Promise<never[]>((done) => {
              resolve = done as never
            }),
        ),
      }
      const { rendered } = await live({ detector })
      await wait(5000)
      expect(detector.detect).toHaveBeenCalledTimes(1)
      undo.push(stub(document, 'hidden', true))
      resolve([])
      await wait(5000)
      expect(detector.detect).toHaveBeenCalledTimes(1)
      undo.pop()!()
      document.dispatchEvent(new Event('visibilitychange'))
      expect(detector.detect).toHaveBeenCalledTimes(2)
      take(rendered)
      resolve([])
      await wait(5000)
      expect(detector.detect).toHaveBeenCalledTimes(2)
    })

    it.each(['resolve', 'reject'] as const)(
      'drop what a detection from before the photo brings after the retake (%s)',
      async (outcome) => {
        const settle: Record<'resolve' | 'reject', (value: never) => void>[] = []
        const detector = {
          detect: vi.fn(
            () => new Promise<never[]>((resolve, reject) => settle.push({ resolve, reject })),
          ),
        }
        const onDetect = vi.fn()
        const onError = vi.fn()
        const { rendered } = await live({ detector, onDetect, onError })
        take(rendered)
        rendered.press('retakeTrigger')
        frame(rendered)
        settle[0][outcome]([code('old')] as never)
        await wait(250)
        expect(onDetect).not.toHaveBeenCalled()
        expect(onError).not.toHaveBeenCalled()
        expect(detector.detect).toHaveBeenCalledTimes(2)
        settle[1].resolve([code('old')] as never)
        await flush()
        expect(onDetect.mock.calls).toEqual([[[code('old')]]])
      },
    )

    it('end with a detector that throws, and the camera stays on', async () => {
      const onError = vi.fn()
      const error = new Error('no')
      const detector = {
        detect: vi.fn(() => {
          throw error
        }),
      }
      const { rendered } = await live({ detector, onError })
      await wait(5000)
      expect(detector.detect).toHaveBeenCalledTimes(1)
      expect(onError.mock.calls).toEqual([['failed', error]])
      expect(statusOf(rendered)).toBe('live')
      const other = make(['a'])
      rendered.update({ detector: other })
      await wait(250)
      expect(other.detect).toHaveBeenCalled()
    })
  })
})
