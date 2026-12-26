// @vitest-environment jsdom
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { loadKernel } from '../../../ui-core/test/primitive/kernel'
import { mount } from './mount'

class FakeTrack extends EventTarget {
  muted = false
  readonly stop = vi.fn()
}

class FakeStream {
  readonly track = new FakeTrack()
  getTracks() {
    return [this.track]
  }
  getAudioTracks() {
    return [this.track]
  }
}

class FakeRecorder extends EventTarget {
  static made: FakeRecorder[] = []
  static content = 'sound'
  static isTypeSupported = (type: string) => type === 'audio/webm'
  state = 'inactive'
  readonly mimeType: string
  readonly start = vi.fn(() => {
    this.state = 'recording'
  })
  readonly pause = vi.fn(() => {
    this.state = 'paused'
  })
  readonly resume = vi.fn(() => {
    this.state = 'recording'
  })
  constructor(
    readonly stream: FakeStream,
    readonly options: MediaRecorderOptions,
  ) {
    super()
    this.mimeType = options.mimeType ?? 'audio/webm;codecs=opus'
    FakeRecorder.made.push(this)
  }
  stop() {
    this.state = 'inactive'
    queueMicrotask(() => this.deliver())
  }
  deliver() {
    this.state = 'inactive'
    const data = new Blob([FakeRecorder.content], { type: this.mimeType })
    this.dispatchEvent(Object.assign(new Event('dataavailable'), { data }))
    this.dispatchEvent(new Event('stop'))
  }
}

class FakeAudioContext {
  static made: FakeAudioContext[] = []
  static level = 0.5
  state = 'running'
  readonly close = vi.fn(async () => {
    this.state = 'closed'
  })
  readonly resume = vi.fn(async () => {
    this.state = 'running'
  })
  constructor() {
    FakeAudioContext.made.push(this)
  }
  createAnalyser() {
    return {
      fftSize: 0,
      getFloatTimeDomainData: (samples: Float32Array) => samples.fill(FakeAudioContext.level),
    }
  }
  createMediaStreamSource() {
    return { connect() {} }
  }
}

const denied = (name: string) => Object.assign(new Error(name), { name })

describe('the voice recorder primitive in the DOM', () => {
  let k: Awaited<ReturnType<typeof loadKernel>>
  let recorder: typeof import('../../src/voice-recorder')
  let prompt: typeof import('../../src/prompt-input')
  let streams: FakeStream[]
  let getUserMedia: ReturnType<typeof vi.fn>
  const cleanups: (() => void)[] = []

  const define = (target: object, key: string, value: unknown) => {
    const last = Object.getOwnPropertyDescriptor(target, key)
    Object.defineProperty(target, key, { configurable: true, writable: true, value })
    cleanups.push(() => {
      if (last) Object.defineProperty(target, key, last)
      else delete (target as Record<string, unknown>)[key]
    })
  }

  beforeAll(async () => {
    k = await loadKernel()
    recorder = await import('../../src/voice-recorder')
    prompt = await import('../../src/prompt-input')
  })
  beforeEach(() => {
    vi.useFakeTimers()
    streams = []
    getUserMedia = vi.fn(async () => {
      const stream = new FakeStream()
      streams.push(stream)
      return stream
    })
    FakeRecorder.made = []
    FakeRecorder.content = 'sound'
    FakeAudioContext.made = []
    FakeAudioContext.level = 0.5
    const view = document.defaultView!
    let urls = 0
    define(view.navigator, 'mediaDevices', { getUserMedia })
    define(view, 'MediaRecorder', FakeRecorder)
    define(view, 'AudioContext', FakeAudioContext)
    define(
      view.URL,
      'createObjectURL',
      vi.fn(() => `blob:${(urls += 1)}`),
    )
    define(view.URL, 'revokeObjectURL', vi.fn())
  })
  afterEach(() => {
    for (const cleanup of cleanups.splice(0).toReversed()) cleanup()
    document.body.innerHTML = ''
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  const tick = (ms = 0) => vi.advanceTimersByTimeAsync(ms)
  const render = (
    options: Record<string, unknown> = {},
    { parent = undefined as Element | undefined, hydrate = true, status = true } = {},
  ) => {
    const instance = k.kernel.createInstance(recorder.voiceRecorderPrimitive as never, {
      host: k.testHost.host(),
      options: { locale: 'en-US', ...options },
    }) as any
    const unmounts: (() => void)[] = []
    const part = (slot: string, tag: string, props: Record<string, unknown> = {}, at?: Element) => {
      const mounted = mount(instance, slot, { tag, props, container: () => at ?? parent })
      unmounts.push(mounted.unmount)
      return mounted.element
    }
    const unmount = () => {
      for (const part of unmounts.splice(0).toReversed()) part()
    }
    cleanups.push(unmount)
    const root = part('root', 'div', { id: 'recorder' })
    const trigger = part('trigger', 'button', {}, root) as HTMLButtonElement
    const pause = part('pause', 'button', {}, root) as HTMLButtonElement
    const cancel = part('cancel', 'button', {}, root) as HTMLButtonElement
    const time = part('time', 'span', { type: 'elapsed' }, root)
    const audio = part('audio', 'audio', {}, root)
    const error = part('error', 'div', {}, root)
    const region = status ? part('status', 'div', {}, root) : null
    const input = part('input', 'input', {}, root) as HTMLInputElement
    if (hydrate) instance.hydrated()
    return {
      instance,
      root,
      trigger,
      pause,
      cancel,
      time,
      audio,
      error,
      status: region!,
      input,
      unmount,
      phase: () => root.getAttribute('data-status'),
      value: () => instance.state.value as { file: File; duration: number; peaks: number[] } | null,
    }
  }
  type Rendered = ReturnType<typeof render>
  const record = async (rendered: Rendered, ms = 2000) => {
    rendered.trigger.click()
    await tick()
    expect(rendered.phase()).toBe('recording')
    await tick(ms)
  }
  const take = async (rendered: Rendered, ms = 2000) => {
    await record(rendered, ms)
    rendered.trigger.click()
    await tick()
  }
  const released = (index = 0) => {
    expect(streams[index]!.track.stop).toHaveBeenCalled()
    expect(FakeAudioContext.made[index]!.close).toHaveBeenCalledTimes(1)
  }
  const pointer = (type: string, target: EventTarget, init: PointerEventInit = {}) =>
    target.dispatchEvent(
      new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, button: 0, ...init }),
    )
  const press = (type: string, target: Element, key: string, init: KeyboardEventInit = {}) =>
    target.dispatchEvent(new KeyboardEvent(type, { bubbles: true, cancelable: true, key, ...init }))

  describe('the parts', () => {
    it('renders a named group, a toggle button and a timer, idle', () => {
      const { root, trigger, pause, cancel, time, audio, error, input, phase } = render()
      expect(root.getAttribute('role')).toBe('group')
      expect(root.getAttribute('aria-label')).toBe('Voice message')
      expect(phase()).toBe('idle')
      expect(trigger.getAttribute('aria-pressed')).toBe('false')
      expect(trigger.getAttribute('aria-label')).toBe('Record voice message')
      expect(trigger.hasAttribute('aria-disabled')).toBe(false)
      expect(pause.getAttribute('aria-disabled')).toBe('true')
      expect(cancel.getAttribute('aria-disabled')).toBe('true')
      expect(time.getAttribute('role')).toBe('timer')
      expect(audio.isConnected).toBe(false)
      expect(error.isConnected).toBe(false)
      expect(input.type).toBe('file')
      expect(input.tabIndex).toBe(-1)
    })

    it('does not ask for the microphone before a press', async () => {
      render()
      await tick(1000)
      expect(getUserMedia).not.toHaveBeenCalled()
    })

    it('warns when recording starts with no Status to announce in', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      const error = vi.spyOn(console, 'error').mockImplementation(() => {})
      const rendered = render({}, { status: false })
      expect(warn.mock.calls.length + error.mock.calls.length).toBe(0)
      await record(rendered)
      expect(String([...warn.mock.calls, ...error.mock.calls])).toMatch(/VoiceRecorder\.Status/)
    })
  })

  describe('a take', () => {
    it('records with two presses and gives the file, its duration and its peaks', async () => {
      const onValueChange = vi.fn()
      const onStatusChange = vi.fn()
      const rendered = render({ onValueChange, onStatusChange, bars: 4 })
      const { trigger, root, audio, status } = rendered
      await record(rendered, 2000)
      expect(getUserMedia).toHaveBeenCalledWith({ audio: true })
      expect(FakeRecorder.made[0]!.start).toHaveBeenCalledWith()
      expect(trigger.getAttribute('aria-pressed')).toBe('true')
      expect(trigger.getAttribute('aria-label')).toBe('Record voice message')
      expect(root.style.getPropertyValue('--voice-recorder-level')).toBe('0.5')
      expect(rendered.instance.state.elapsed).toBe(2)
      expect(rendered.instance.state.levels).toEqual([0.5, 0.5, 0.5, 0.5])
      trigger.click()
      expect(rendered.phase()).toBe('stopping')
      await tick()
      expect(rendered.phase()).toBe('recorded')
      const value = rendered.value()!
      expect(value.file).toBeInstanceOf(File)
      expect(value.file.name).toBe('voice-message.webm')
      expect(value.file.type).toBe('audio/webm;codecs=opus')
      expect(value.duration).toBe(2)
      expect(value.peaks).toEqual([0.5, 0.5, 0.5, 0.5])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]![0]).toBe(value)
      expect(onValueChange.mock.calls[0]![1].reason).toBe('trigger-press')
      expect(onStatusChange.mock.calls.map(([next]) => next)).toEqual([
        'requesting',
        'recording',
        'stopping',
        'recorded',
      ])
      expect(trigger.getAttribute('aria-disabled')).toBe('true')
      expect(root.style.getPropertyValue('--voice-recorder-level')).toBe('')
      expect(audio.isConnected).toBe(true)
      expect(audio.getAttribute('src')).toBe('blob:1')
      expect(status.textContent).toBe('Recording stopped, 2 seconds')
      released()
    })

    it('does not start over a recording', async () => {
      const rendered = render()
      await take(rendered)
      rendered.trigger.click()
      await tick()
      expect(rendered.phase()).toBe('recorded')
      expect(getUserMedia).toHaveBeenCalledTimes(1)
    })

    it('pauses and goes on, and leaves the pause out of the duration', async () => {
      const rendered = render()
      const { pause, trigger, status } = rendered
      await record(rendered, 1000)
      pause.click()
      expect(rendered.phase()).toBe('paused')
      expect(pause.getAttribute('aria-label')).toBe('Resume recording')
      expect(trigger.getAttribute('aria-pressed')).toBe('true')
      expect(status.textContent).toBe('Paused')
      await tick(5000)
      expect(rendered.instance.state.elapsed).toBe(1)
      pause.click()
      expect(rendered.phase()).toBe('recording')
      expect(status.textContent).toBe('Recording resumed')
      await tick(1000)
      trigger.click()
      await tick()
      expect(rendered.value()!.duration).toBe(2)
    })

    it('records with the first format of the list the browser has, and the bit rate', async () => {
      const constraints = { noiseSuppression: false }
      const mimeType = ['audio/mp4', 'audio/webm']
      await record(render({ mimeType, bitsPerSecond: 32000, constraints }))
      expect(getUserMedia).toHaveBeenCalledWith({ audio: constraints })
      expect(FakeRecorder.made[0]!.options).toEqual({
        mimeType: 'audio/webm',
        audioBitsPerSecond: 32000,
      })
    })

    it('drops a take under minDuration without an error', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ onValueChange, minDuration: 1 })
      await take(rendered, 900)
      expect(rendered.phase()).toBe('idle')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(rendered.error.isConnected).toBe(false)
      expect(rendered.status.textContent).toBe('Recording discarded')
      released()
      await take(rendered, 1000)
      expect(rendered.phase()).toBe('recorded')
    })

    it('stops at maxDuration, with a warning before it', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ onValueChange, maxDuration: 20, warningTime: 5 })
      await record(rendered, 14900)
      expect(rendered.status.textContent).not.toBe('5 seconds left')
      await tick(100)
      expect(rendered.status.textContent).toBe('5 seconds left')
      await tick(4900)
      expect(rendered.phase()).toBe('recording')
      await tick(100)
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange.mock.calls[0]![1].reason).toBe('limit')
      expect(rendered.value()!.duration).toBe(20)
    })

    it('follows maxDuration and warningTime while it records', async () => {
      const onValueChange = vi.fn()
      const options = { onValueChange, maxDuration: 60, warningTime: 5 }
      const rendered = render(options)
      await record(rendered, 2000)
      rendered.instance.update({ ...options, maxDuration: 10 })
      await tick(3000)
      expect(rendered.status.textContent).toBe('5 seconds left')
      rendered.instance.update({ ...options, maxDuration: 20, warningTime: 3 })
      await tick(11900)
      expect(rendered.phase()).toBe('recording')
      expect(rendered.status.textContent).toBe('5 seconds left')
      await tick(100)
      expect(rendered.status.textContent).toBe('3 seconds left')
      rendered.instance.update({ ...options, maxDuration: 10 })
      await tick()
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange.mock.calls[0]![1].reason).toBe('limit')
    })

    it('does not count a pause toward maxDuration', async () => {
      const rendered = render({ maxDuration: 3 })
      await record(rendered, 2000)
      rendered.pause.click()
      await tick(10000)
      expect(rendered.phase()).toBe('paused')
      rendered.pause.click()
      await tick(900)
      expect(rendered.phase()).toBe('recording')
      await tick(100)
      expect(rendered.phase()).toBe('recorded')
    })

    it('shows one stepped level to a reader who asked for less motion', async () => {
      define(document.defaultView!, 'matchMedia', () => ({ matches: true }))
      FakeAudioContext.level = 0.3
      const rendered = render({ bars: 3 })
      await record(rendered, 100)
      expect(rendered.instance.state.levels).toEqual([0.5, 0.5, 0.5])
    })

    it('records without a meter where the browser has none', async () => {
      define(document.defaultView!, 'AudioContext', undefined)
      const rendered = render()
      await take(rendered)
      expect(rendered.phase()).toBe('recorded')
      expect(rendered.value()!.peaks.every((level) => level === 0)).toBe(true)
    })

    it('shows the mute of the microphone', async () => {
      const rendered = render()
      await record(rendered)
      const { track } = streams[0]!
      track.muted = true
      track.dispatchEvent(new Event('mute'))
      expect(rendered.root.hasAttribute('data-muted')).toBe(true)
      track.muted = false
      track.dispatchEvent(new Event('unmute'))
      expect(rendered.root.hasAttribute('data-muted')).toBe(false)
    })
  })

  describe('a callback that throws', () => {
    const boom = () => {
      throw new Error('boom')
    }

    it('does not keep the microphone on', async () => {
      const actionsRef = { current: null as import('@hamur/ui-core').VoiceRecorderActions | null }
      const onStatusChange = vi.fn((status: string) => {
        if (status === 'stopping') boom()
      })
      const rendered = render({ actionsRef, onStatusChange })
      await record(rendered)
      expect(() => actionsRef.current!.stop()).toThrow('boom')
      await tick()
      expect(rendered.phase()).toBe('recorded')
      released()
    })

    it('starts nothing when it throws for the request', async () => {
      const actionsRef = { current: null as import('@hamur/ui-core').VoiceRecorderActions | null }
      const onStatusChange = vi.fn((status: string) => {
        if (status === 'requesting') boom()
      })
      const rendered = render({ actionsRef, onStatusChange })
      expect(() => actionsRef.current!.start()).toThrow('boom')
      await tick()
      expect(rendered.phase()).toBe('idle')
      expect(getUserMedia).not.toHaveBeenCalled()
      onStatusChange.mockImplementation(() => {})
      await record(rendered)
    })

    it('leaves the recorder usable when it throws for the take', async () => {
      const caught = vi.fn((event: Event) => event.preventDefault())
      window.addEventListener('error', caught)
      cleanups.push(() => window.removeEventListener('error', caught))
      const onValueChange = vi.fn(boom)
      const rendered = render({ onValueChange })
      await take(rendered)
      expect(caught).toHaveBeenCalledTimes(1)
      expect(rendered.phase()).toBe('idle')
      released()
      onValueChange.mockImplementation(() => {})
      await take(rendered)
      expect(rendered.phase()).toBe('recorded')
    })
  })

  describe('discarding', () => {
    it('discards a take with Cancel, releases the microphone and focuses the Trigger', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ onValueChange })
      await record(rendered)
      rendered.cancel.focus()
      rendered.cancel.click()
      expect(rendered.phase()).toBe('idle')
      released()
      await tick()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(document.activeElement).toBe(rendered.trigger)
      expect(rendered.status.textContent).toBe('Recording discarded')
    })

    it('discards a recording with Cancel and revokes its URL', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ onValueChange })
      await take(rendered)
      rendered.cancel.focus()
      rendered.cancel.click()
      expect(rendered.value()).toBe(null)
      expect(rendered.phase()).toBe('idle')
      expect(onValueChange.mock.lastCall![0]).toBe(null)
      expect(onValueChange.mock.lastCall![1].reason).toBe('cancel-press')
      expect(document.defaultView!.URL.revokeObjectURL).toHaveBeenCalledWith('blob:1')
      expect(document.activeElement).toBe(rendered.trigger)
    })

    it('stops the tracks of a permission granted after the request was canceled', async () => {
      let grant = (_: FakeStream) => {}
      getUserMedia.mockImplementation(() => new Promise((resolve) => (grant = resolve)))
      const rendered = render()
      rendered.trigger.click()
      expect(rendered.phase()).toBe('requesting')
      rendered.cancel.click()
      expect(rendered.phase()).toBe('idle')
      const stream = new FakeStream()
      grant(stream)
      await tick()
      expect(stream.track.stop).toHaveBeenCalledTimes(1)
      expect(FakeRecorder.made).toEqual([])
      expect(rendered.phase()).toBe('idle')
    })

    it.each(['the Root unmounts', 'the page hides'])('releases when %s', async (how) => {
      const rendered = render()
      await record(rendered)
      if (how === 'the page hides') document.defaultView!.dispatchEvent(new Event('pagehide'))
      else for (const cleanup of cleanups.splice(5)) cleanup()
      expect(streams[0]!.track.stop).toHaveBeenCalled()
      expect(FakeAudioContext.made[0]!.close).toHaveBeenCalledTimes(1)
      expect(FakeRecorder.made[0]!.state).toBe('inactive')
    })
  })

  describe('errors', () => {
    it.each([
      { name: 'NotAllowedError', error: 'not-allowed' },
      { name: 'NotFoundError', error: 'not-found' },
      { name: 'NotReadableError', error: 'in-use' },
    ])('shows $error for $name, and tries again on the next press', async ({ name, error }) => {
      getUserMedia.mockRejectedValueOnce(denied(name))
      const onError = vi.fn()
      const rendered = render({ onError })
      rendered.trigger.click()
      await tick()
      expect(rendered.phase()).toBe('idle')
      expect(rendered.error.isConnected).toBe(true)
      expect(rendered.error.getAttribute('role')).toBe('alert')
      expect(rendered.error.getAttribute('data-error')).toBe(error)
      const text = recorder.getVoiceRecorderErrorText(
        rendered.instance.state,
        rendered.instance.options,
      )
      expect(text).toBeTruthy()
      expect(onError).toHaveBeenCalledTimes(1)
      expect(onError.mock.calls[0]![0]).toBe(error)
      await record(rendered)
      expect(rendered.error.isConnected).toBe(false)
    })

    it.each([
      { missing: 'MediaRecorder', error: 'unsupported' },
      { missing: 'mediaDevices', error: 'unsupported' },
      { missing: 'isSecureContext', error: 'insecure-context' },
    ])('is unsupported without $missing', async ({ missing, error }) => {
      const view = document.defaultView!
      if (missing === 'isSecureContext') define(view, missing, false)
      else define(missing === 'mediaDevices' ? view.navigator : view, missing, undefined)
      const { phase, root, trigger } = render()
      expect(phase()).toBe('unsupported')
      expect(root.getAttribute('data-error')).toBe(error)
      expect(trigger.getAttribute('aria-disabled')).toBe('true')
      trigger.click()
      await tick()
      expect(getUserMedia).not.toHaveBeenCalled()
    })

    it('keeps what was recorded when the device goes away', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ onValueChange })
      await record(rendered)
      streams[0]!.track.dispatchEvent(new Event('ended'))
      await tick()
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange.mock.calls[0]![1].reason).toBe('device-ended')
      expect(rendered.status.textContent).toMatch(/2 seconds/)
      released()
    })

    it('says the device is gone when nothing was recorded', async () => {
      const rendered = render()
      await record(rendered, 100)
      streams[0]!.track.dispatchEvent(new Event('ended'))
      await tick()
      expect(rendered.phase()).toBe('idle')
      expect(rendered.root.getAttribute('data-error')).toBe('not-found')
    })

    it('takes a recorder that stops by itself as a device that ended', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ onValueChange })
      await record(rendered)
      FakeRecorder.made[0]!.deliver()
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange.mock.calls[0]![1].reason).toBe('device-ended')
    })

    it('reports an empty recording', async () => {
      FakeRecorder.content = ''
      const rendered = render()
      await take(rendered)
      expect(rendered.phase()).toBe('idle')
      expect(rendered.root.getAttribute('data-error')).toBe('empty')
      released()
    })

    it('keeps the sound a failing recorder saved, with the error', async () => {
      const onError = vi.fn()
      const rendered = render({ onError })
      await record(rendered)
      FakeRecorder.made[0]!.dispatchEvent(new Event('error'))
      await tick()
      expect(rendered.phase()).toBe('recorded')
      expect(rendered.root.getAttribute('data-error')).toBe('recorder')
      expect(onError.mock.calls.map(([error]) => error)).toEqual(['recorder'])
    })

    it('releases the microphone when the recorder cannot be made', async () => {
      define(
        document.defaultView!,
        'MediaRecorder',
        class {
          static isTypeSupported = () => true
          constructor() {
            throw new Error('no')
          }
        },
      )
      const rendered = render()
      rendered.trigger.click()
      await tick()
      expect(rendered.root.getAttribute('data-error')).toBe('recorder')
      expect(streams[0]!.track.stop).toHaveBeenCalled()
    })
  })

  describe('Escape', () => {
    it('ignores a composing Escape', async () => {
      const rendered = render({})
      await record(rendered)
      const event = new KeyboardEvent('keydown', {
        bubbles: true,
        cancelable: true,
        key: 'Escape',
        keyCode: 229,
      })
      expect(rendered.trigger.dispatchEvent(event)).toBe(true)
      await tick()
      expect(rendered.phase()).toBe('recording')
    })

    it('stops and keeps, and does not reach a dialog around', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ onValueChange })
      const outside = vi.fn()
      document.body.addEventListener('keydown', outside, { once: true })
      cleanups.push(() => document.body.removeEventListener('keydown', outside))
      await record(rendered)
      expect(press('keydown', rendered.trigger, 'Escape')).toBe(false)
      await tick()
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange.mock.calls[0]![1].reason).toBe('escape-key')
      expect(outside).not.toHaveBeenCalled()
      expect(press('keydown', rendered.cancel, 'Escape')).toBe(true)
      expect(outside).toHaveBeenCalledTimes(1)
      expect(rendered.phase()).toBe('recorded')
    })

    it('gives up a request', () => {
      getUserMedia.mockImplementation(() => new Promise(() => {}))
      const rendered = render()
      rendered.trigger.click()
      press('keydown', rendered.trigger, 'Escape')
      expect(rendered.phase()).toBe('idle')
    })
  })

  describe('mode="hold"', () => {
    const holdDown = async (rendered: Rendered, ms: number) => {
      pointer('pointerdown', rendered.trigger, { clientX: 200, clientY: 200 })
      await tick(ms)
      expect(rendered.phase()).toBe('recording')
      expect(rendered.root.hasAttribute('data-holding')).toBe(true)
    }
    const letGo = async (rendered: Rendered, init: PointerEventInit = {}) => {
      pointer('pointerup', document, init)
      rendered.trigger.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
      await tick()
    }

    it('records while held and stops on the release', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ mode: 'hold', onValueChange })
      expect(rendered.trigger.getAttribute('data-mode')).toBe('hold')
      expect(rendered.trigger.style.touchAction).toBe('none')
      await holdDown(rendered, 2000)
      await letGo(rendered)
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange.mock.calls[0]![1].reason).toBe('release')
      expect(getUserMedia).toHaveBeenCalledTimes(1)
    })

    it('stays on after a short press, and the next press stops it', async () => {
      const rendered = render({ mode: 'hold' })
      await holdDown(rendered, 200)
      await letGo(rendered)
      expect(rendered.phase()).toBe('recording')
      expect(rendered.root.hasAttribute('data-holding')).toBe(false)
      await tick(1000)
      pointer('pointerdown', rendered.trigger)
      await letGo(rendered)
      expect(rendered.phase()).toBe('recorded')
    })

    it('works with a click that has no press behind it', async () => {
      const rendered = render({ mode: 'hold' })
      await take(rendered)
      expect(rendered.phase()).toBe('recorded')
    })

    it('discards on a release after a slide to the inline start, and not after sliding back', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ mode: 'hold', onValueChange })
      const { root } = rendered
      await holdDown(rendered, 2000)
      pointer('pointermove', document, { clientX: 125, clientY: 200 })
      expect(root.hasAttribute('data-cancel-armed')).toBe(true)
      expect(root.style.getPropertyValue('--voice-recorder-cancel-progress')).toBe('1')
      pointer('pointermove', document, { clientX: 190, clientY: 200 })
      expect(root.hasAttribute('data-cancel-armed')).toBe(false)
      pointer('pointermove', document, { clientX: 100, clientY: 200 })
      await letGo(rendered)
      expect(rendered.phase()).toBe('idle')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(root.style.getPropertyValue('--voice-recorder-cancel-progress')).toBe('')
      released()
    })

    it('locks on a slide up, so the release does not stop it', async () => {
      const rendered = render({ mode: 'hold' })
      await holdDown(rendered, 2000)
      pointer('pointermove', document, { clientX: 200, clientY: 150 })
      expect(rendered.root.hasAttribute('data-holding')).toBe(false)
      await letGo(rendered)
      expect(rendered.phase()).toBe('recording')
    })

    it.each(['pointercancel', 'blur'])('goes on hands-free after %s', async (cause) => {
      const rendered = render({ mode: 'hold' })
      await holdDown(rendered, 2000)
      pointer('pointermove', document, { clientX: 100, clientY: 200 })
      expect(rendered.root.hasAttribute('data-cancel-armed')).toBe(true)
      if (cause === 'blur') document.defaultView!.dispatchEvent(new Event('blur'))
      else pointer('pointercancel', document)
      await tick()
      expect(rendered.phase()).toBe('recording')
      expect(rendered.root.hasAttribute('data-holding')).toBe(false)
    })

    it.each(['Enter', ' '])('is held with the key "%s", its repeats ignored', async (key) => {
      const rendered = render({ mode: 'hold' })
      rendered.trigger.focus()
      expect(press('keydown', rendered.trigger, key)).toBe(false)
      await tick(1000)
      expect(press('keydown', rendered.trigger, key, { repeat: true })).toBe(false)
      await tick(1000)
      expect(rendered.phase()).toBe('recording')
      expect(press('keyup', rendered.trigger, key)).toBe(false)
      await tick()
      expect(rendered.phase()).toBe('recorded')
      expect(getUserMedia).toHaveBeenCalledTimes(1)
    })

    it('stops and keeps on Escape while held, and ignores the release', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ mode: 'hold', onValueChange })
      await holdDown(rendered, 2000)
      press('keydown', rendered.trigger, 'Escape')
      await letGo(rendered)
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]![1].reason).toBe('escape-key')
    })

    it('keeps the take on when the permission comes after the release', async () => {
      let grant = (_: FakeStream) => {}
      getUserMedia.mockImplementation(() => new Promise((resolve) => (grant = resolve)))
      const rendered = render({ mode: 'hold' })
      pointer('pointerdown', rendered.trigger)
      await tick(2000)
      await letGo(rendered)
      expect(rendered.phase()).toBe('requesting')
      grant(new FakeStream())
      await tick()
      expect(rendered.phase()).toBe('recording')
    })
  })

  describe('disabled', () => {
    it('does nothing', async () => {
      const rendered = render({ disabled: true })
      expect(rendered.trigger.getAttribute('aria-disabled')).toBe('true')
      expect(rendered.input.disabled).toBe(true)
      rendered.trigger.click()
      await tick()
      expect(getUserMedia).not.toHaveBeenCalled()
    })

    it('stops and keeps a take in progress', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ onValueChange })
      await record(rendered)
      rendered.instance.update({ onValueChange, disabled: true })
      await tick()
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange.mock.calls[0]![1].reason).toBe('disabled')
      released()
    })
  })

  describe('the value', () => {
    it('drops the take when onValueChange cancels', async () => {
      const rendered = render({
        onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      })
      await take(rendered)
      expect(rendered.value()).toBe(null)
      expect(rendered.phase()).toBe('idle')
      expect(rendered.status.textContent).toBe('Recording discarded')
    })

    it('follows a controlled value, and is idle when it does not come', async () => {
      const onValueChange = vi.fn()
      const rendered = render({ value: null, onValueChange })
      await take(rendered)
      expect(rendered.phase()).toBe('stopping')
      const next = onValueChange.mock.calls[0]![0]
      rendered.instance.update({ value: next, onValueChange })
      expect(rendered.phase()).toBe('recorded')
      expect(rendered.audio.getAttribute('src')).toBe('blob:1')
      rendered.instance.update({ value: null, onValueChange })
      expect(rendered.phase()).toBe('idle')
      await take(rendered)
      expect(rendered.phase()).toBe('stopping')
      await tick(100)
      expect(rendered.phase()).toBe('idle')
    })

    it('goes back to the default on a form reset, a take in progress included', async () => {
      const form = document.createElement('form')
      document.body.append(form)
      const file = new File(['x'], 'old.webm', { type: 'audio/webm' })
      const defaultValue = { file, duration: 3, peaks: [1] }
      const onValueChange = vi.fn()
      const rendered = render({ defaultValue, onValueChange }, { parent: form })
      expect(rendered.phase()).toBe('recorded')
      rendered.cancel.click()
      expect(rendered.value()).toBe(null)
      await record(rendered)
      form.reset()
      await tick()
      expect(rendered.value()).toBe(defaultValue)
      expect(rendered.phase()).toBe('recorded')
      expect(onValueChange.mock.lastCall![1].reason).toBe('form-reset')
      expect(streams[0]!.track.stop).toHaveBeenCalled()
    })

    it('holds a submit back during a take, and lets one through in onValueChange', async () => {
      const validity: boolean[] = []
      const rendered = render({ onValueChange: () => validity.push(rendered.input.validity.valid) })
      expect(rendered.input.validity.valid).toBe(true)
      await record(rendered)
      expect(rendered.input.validity.customError).toBe(true)
      rendered.trigger.click()
      expect(rendered.input.validity.customError).toBe(true)
      await tick()
      expect(validity).toEqual([true])
      expect(rendered.input.validity.valid).toBe(true)
    })
  })

  it('drives a take through actionsRef', async () => {
    const actionsRef: { current: import('@hamur/ui-core').VoiceRecorderActions | null } = {
      current: null,
    }
    const rendered = render({ actionsRef })
    actionsRef.current!.start()
    await tick(1000)
    expect(rendered.phase()).toBe('recording')
    expect(rendered.status.textContent).toBe('Recording')
    actionsRef.current!.pause()
    expect(rendered.phase()).toBe('paused')
    actionsRef.current!.resume()
    expect(rendered.phase()).toBe('recording')
    actionsRef.current!.stop()
    await tick()
    expect(rendered.phase()).toBe('recorded')
    actionsRef.current!.cancel()
    expect(rendered.phase()).toBe('idle')
  })

  it('gives up a request with `stop`, and lets go of a late permission', async () => {
    let grant = (_: FakeStream) => {}
    getUserMedia.mockImplementation(() => new Promise((resolve) => (grant = resolve)))
    const actionsRef = { current: null as import('@hamur/ui-core').VoiceRecorderActions | null }
    const rendered = render({ actionsRef })
    actionsRef.current!.start()
    expect(rendered.phase()).toBe('requesting')
    actionsRef.current!.stop()
    expect(rendered.phase()).toBe('idle')
    const stream = new FakeStream()
    grant(stream)
    await tick()
    expect(stream.track.stop).toHaveBeenCalledTimes(1)
    expect(rendered.phase()).toBe('idle')
  })

  it('does not announce the start to a reader on the Trigger, who hears it pressed', async () => {
    const rendered = render()
    rendered.trigger.focus()
    await record(rendered)
    expect(rendered.status.textContent).toBe('')
  })

  describe('in a Field', () => {
    it('registers the recording, is named by the label and is focused by it', async () => {
      const label = document.createElement('label')
      label.id = 'label'
      document.body.append(label)
      const rendered = render()
      const registerFieldControl = vi.fn()
      const field = {
        name: 'message',
        disabled: false,
        state: {},
        validityData: { initialValue: null, state: {}, error: '', errors: [], value: null },
        validationMode: 'onSubmit',
        focusOwnerRef: { current: null },
        setTouched: vi.fn(),
        setDirty: vi.fn(),
        setFilled: vi.fn(),
        setFocused: vi.fn(),
        registerFieldControl,
        validation: {
          change: vi.fn(),
          commit: vi.fn(),
          getInputControl: () => null,
          registeredInputs: new Map(),
        },
      }
      const link = new recorder.VoiceRecorderFieldLink(rendered.instance)
      const input = {
        id: 'recorder',
        field,
        form: { clearErrors: vi.fn(), elementRef: { current: null } },
        labelable: { labelId: 'label', getDescriptionProps: () => ({}) },
        scope: {},
      } as never
      link.write(input)
      link.sync(input)
      expect(rendered.root.getAttribute('aria-labelledby')).toBe('label')
      expect(rendered.input.getAttribute('name')).toBe('message')
      expect(field.setFilled).toHaveBeenLastCalledWith(false)
      label.click()
      expect(document.activeElement).toBe(rendered.trigger)
      await take(rendered)
      link.sync(input)
      const registration = registerFieldControl.mock.lastCall![1]
      expect(registration.getValue()).toBe(rendered.value())
      expect(registration.controlRef.current).toBe(rendered.trigger)
      expect(field.setFilled).toHaveBeenLastCalledWith(true)
      expect(field.validation.change).toHaveBeenCalledWith(rendered.value())
    })
  })

  it('covers the message of a Field during a take, and gives it back when the take is dropped', async () => {
    const rendered = render()
    const { input } = rendered
    input.setCustomValidity('Too quiet')
    rendered.instance.api.controller.syncInput()
    expect(input.validationMessage).toBe('Too quiet')
    await record(rendered)
    expect(input.validity.customError).toBe(true)
    expect(input.validationMessage).not.toBe('Too quiet')
    rendered.cancel.click()
    expect(input.validationMessage).toBe('Too quiet')
    await take(rendered)
    expect(rendered.phase()).toBe('recorded')
    expect(input.validity.valid).toBe(true)
  })

  describe('in a Prompt Input', () => {
    const setup = async (promptOptions: Record<string, unknown>, options = {}) => {
      const root = k.kernel.createInstance(prompt.promptInputPrimitive as never, {
        host: k.testHost.host(),
        options: promptOptions,
      })
      const mounted = mount(root as never, 'root', { tag: 'form' })
      cleanups.push(mounted.unmount)
      const form = mounted.element as HTMLFormElement
      const input = k.kernel.createInstance(prompt.promptInputInputPrimitive as never, {
        host: k.testHost.host(),
        options: { root },
      })
      cleanups.push(
        mount(input as never, 'root', { tag: 'textarea', container: () => form }).unmount,
      )
      const submit = mount(root as never, 'submit', { tag: 'button', container: () => form })
      cleanups.push(submit.unmount)
      const first = render(options, { parent: form })
      const second = render(options, { parent: form })
      await tick()
      return { form, submit: submit.element as HTMLButtonElement, first, second }
    }

    it('sends the files of every recorder and clears them', async () => {
      const onSubmit = vi.fn()
      const { form, submit, first, second } = await setup({ onSubmit })
      await take(first)
      await take(second)
      const files = [first.value()!.file, second.value()!.file]
      expect(form.hasAttribute('data-empty')).toBe(false)
      submit.click()
      await tick()
      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit.mock.calls[0]![0]).toEqual({ text: '', files })
      expect(onSubmit.mock.calls[0]![0].files[1]).toBe(files[1])
      expect(first.value()).toBe(null)
      expect(second.value()).toBe(null)
      expect(form.hasAttribute('data-empty')).toBe(true)
    })

    it('does not send while one records', async () => {
      const onSubmit = vi.fn()
      const { submit, first, second } = await setup({ onSubmit })
      await take(first)
      expect(submit.hasAttribute('aria-disabled')).toBe(false)
      await record(second)
      expect(submit.getAttribute('aria-disabled')).toBe('true')
      submit.click()
      await tick()
      expect(onSubmit).not.toHaveBeenCalled()
      expect(first.phase()).toBe('recorded')
    })

    it('puts each recording back whole when the send fails', async () => {
      let fail = (_: Error) => {}
      const submitAction = () =>
        new Promise<void>((_, reject) => {
          fail = reject
        })
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const { submit, first, second } = await setup({ submitAction, onActionError() {} })
      await take(second)
      const value = second.value()
      submit.click()
      await tick()
      expect(second.value()).toBe(null)
      fail(new Error('offline'))
      await tick()
      expect(second.value()).toBe(value)
      expect(first.value()).toBe(null)
      expect(second.phase()).toBe('recorded')
    })

    it('puts back a recording the app gave, in a recorder that mounted again too', async () => {
      let fail = (_: Error) => {}
      const submitAction = () =>
        new Promise<void>((_, reject) => {
          fail = reject
        })
      vi.spyOn(console, 'error').mockImplementation(() => {})
      const file = new File(['x'], 'draft.webm', { type: 'audio/webm' })
      const defaultValue = { file, duration: 3, peaks: [1] }
      const { form, submit, first, second } = await setup(
        { submitAction, onActionError() {} },
        { defaultValue },
      )
      submit.click()
      await tick()
      expect(first.value()).toBe(null)
      expect(second.value()).toBe(null)
      first.unmount()
      const again = render({}, { parent: form })
      await tick()
      fail(new Error('offline'))
      await tick()
      expect(second.value()).toBe(defaultValue)
      expect(again.value()).toBe(defaultValue)
    })
  })
})
