import { vi } from 'vitest'

export class FakeTrack extends EventTarget {
  muted = false
  readonly stop = vi.fn()
}

export class FakeStream {
  readonly track = new FakeTrack()
  getTracks() {
    return [this.track]
  }
  getAudioTracks() {
    return [this.track]
  }
}

export class FakeRecorder extends EventTarget {
  static made: FakeRecorder[] = []
  static content = 'sound'
  static isTypeSupported = (type: string) => type === 'audio/webm'
  state = 'inactive'
  readonly mimeType: string
  constructor(
    readonly stream: FakeStream,
    readonly options: MediaRecorderOptions,
  ) {
    super()
    this.mimeType = options.mimeType ?? 'audio/webm;codecs=opus'
    FakeRecorder.made.push(this)
  }
  start() {
    this.state = 'recording'
  }
  pause() {
    this.state = 'paused'
  }
  resume() {
    this.state = 'recording'
  }
  stop() {
    this.state = 'inactive'
    queueMicrotask(() => {
      const data = new Blob(FakeRecorder.content ? [FakeRecorder.content] : [], {
        type: this.mimeType,
      })
      this.dispatchEvent(Object.assign(new Event('dataavailable'), { data }))
      this.dispatchEvent(new Event('stop'))
    })
  }
}

export class FakeAudioContext {
  static made: FakeAudioContext[] = []
  static level = 0.5
  state = 'running'
  close = vi.fn(async () => {
    this.state = 'closed'
  })
  constructor() {
    FakeAudioContext.made.push(this)
  }
  async resume() {}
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

export interface Request {
  grant(): Promise<unknown>
  refuse(name: string): Promise<unknown>
}

/**
 * No test environment has a microphone a test can drive, so this replaces `getUserMedia`,
 * `MediaRecorder`, `AudioContext` and the object URLs in jsdom and in a browser, and moves
 * `performance.now` forward on request. `act` runs what answers a request, as the renderer needs.
 */
export function installFakeMedia(act: (answer: () => Promise<void>) => Promise<unknown>) {
  FakeRecorder.made = []
  FakeRecorder.content = 'sound'
  FakeAudioContext.made = []
  FakeAudioContext.level = 0.5
  const streams: FakeStream[] = []
  const requests: Request[] = []
  let manual = false
  const open = () => {
    const stream = new FakeStream()
    streams.push(stream)
    return stream
  }
  const getUserMedia = vi.fn((_constraints: MediaStreamConstraints): Promise<any> => {
    if (!manual) {
      return Promise.resolve(open())
    }
    return new Promise((resolve, reject) => {
      requests.push({
        grant: () =>
          act(async () => {
            resolve(open())
          }),
        refuse: (name) =>
          act(async () => {
            reject(Object.assign(new Error(name), { name }))
          }),
      })
    })
  })
  const restores: (() => void)[] = []
  const define = (target: object, key: string, value: unknown) => {
    const last = Object.getOwnPropertyDescriptor(target, key)
    Object.defineProperty(target, key, { configurable: true, writable: true, value })
    restores.push(() => {
      if (last) Object.defineProperty(target, key, last)
      else Reflect.deleteProperty(target, key)
    })
  }
  let urls = 0
  const revoke = vi.fn()
  define(window, 'isSecureContext', true)
  define(window.navigator, 'mediaDevices', { getUserMedia })
  define(window, 'MediaRecorder', FakeRecorder)
  define(window, 'AudioContext', FakeAudioContext)
  define(window.URL, 'createObjectURL', () => `blob:voice-${(urls += 1)}`)
  define(window.URL, 'revokeObjectURL', revoke)
  const now = performance.now.bind(performance)
  let offset = 0
  const clock = vi.spyOn(performance, 'now').mockImplementation(() => now() + offset)

  return {
    getUserMedia,
    streams,
    requests,
    revoke,
    define,
    /** Later requests stay open until the test grants or refuses them. */
    holdRequests() {
      manual = true
    },
    /** Moves `performance.now` forward, which the take's clock and the hold read. */
    advance(ms: number) {
      offset += ms
    },
    restore() {
      clock.mockRestore()
      for (const restore of restores.splice(0).reverse()) restore()
    },
  }
}
