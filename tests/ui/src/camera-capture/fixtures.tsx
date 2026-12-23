import * as React from 'react'
import * as CameraCaptureModule from '@base-ui/react/camera-capture'
import { afterEach, vi } from 'vitest'
import { act, fireEvent, screen, waitFor } from '@mui/internal-test-utils'
import { isJSDOM } from '#test-utils'

/**
 * Shared by the CameraCapture suite. Upstream has no camera: the suite is the spec.
 *
 * No test reaches a real camera: `installCamera` puts a fake `mediaDevices` on `navigator`. jsdom
 * gets fake streams and a stubbed canvas; a browser gets real tracks of a canvas stream, so the
 * video plays and the photo is encoded by the browser.
 */
export const CameraCapture = (CameraCaptureModule as Record<string, any>).CameraCapture
export const ported = CameraCapture != null

const isWebKit = !isJSDOM && /AppleWebKit(?!.*Chrome)/.test(navigator.userAgent)

/** The size of the fake camera's picture. */
export const SIZE = isJSDOM ? { width: 640, height: 480 } : { width: 320, height: 200 }

export const CAMERAS = [
  { kind: 'videoinput', deviceId: 'a', label: 'Front' },
  { kind: 'videoinput', deviceId: 'b', label: '' },
  { kind: 'audioinput', deviceId: 'm', label: 'Microphone' },
]

export interface Call {
  constraints: { audio: boolean; video: Record<string, any> }
  /** The tracks that were live when the call was made. */
  live: number
  grant(deviceId?: string, facingMode?: string): Promise<any>
  refuse(name: string): Promise<void>
}

const restores: Array<() => void> = []

afterEach(() => {
  restoreCameras()
})

export function restoreCameras() {
  while (restores.length) {
    restores.pop()!()
  }
}

function stub(target: object, key: string, value: unknown) {
  const own = Object.getOwnPropertyDescriptor(target, key)
  Object.defineProperty(target, key, { configurable: true, writable: true, value })
  const restore = () => {
    if (own) {
      Object.defineProperty(target, key, own)
    } else {
      delete (target as Record<string, unknown>)[key]
    }
  }
  restores.push(restore)
}

export async function flush() {
  await act(async () => {
    for (let index = 0; index < 20; index += 1) {
      await Promise.resolve()
    }
  })
}

function fakeTracks() {
  if (isJSDOM) {
    return () => {
      const track = Object.assign(new EventTarget(), {
        kind: 'video',
        readyState: 'live',
        enabled: true,
        stop() {
          track.readyState = 'ended'
        },
      })
      return {
        track: track as any,
        stream: { getTracks: () => [track], getVideoTracks: () => [track] },
      }
    }
  }
  const canvas = document.createElement('canvas')
  canvas.width = SIZE.width
  canvas.height = SIZE.height
  const drawing = canvas.getContext('2d')!
  const draw = () => {
    drawing.fillStyle = 'red'
    drawing.fillRect(0, 0, SIZE.width / 2, SIZE.height)
    drawing.fillStyle = 'blue'
    drawing.fillRect(SIZE.width / 2, 0, SIZE.width / 2, SIZE.height)
  }
  draw()
  const timer = window.setInterval(draw, 30)
  restores.push(() => window.clearInterval(timer))
  return () => {
    const stream = canvas.captureStream(30)
    return { track: stream.getVideoTracks()[0] as any, stream }
  }
}

function stubEncoding() {
  if (!isJSDOM) {
    return
  }
  let urls = 0
  stub(HTMLMediaElement.prototype, 'play', () => Promise.resolve())
  stub(HTMLCanvasElement.prototype, 'getContext', () => ({
    translate() {},
    scale() {},
    drawImage() {},
  }))
  stub(HTMLCanvasElement.prototype, 'toBlob', (done: (blob: Blob) => void, type: string) => {
    queueMicrotask(() => done(new Blob(['photo'], { type })))
  })
  stub(URL, 'createObjectURL', () => {
    urls += 1
    return `blob:photo-${urls}`
  })
  stub(URL, 'revokeObjectURL', () => {})
}

/**
 * The fake `mediaDevices`. Each `getUserMedia` waits for its call to be granted or refused; with
 * `auto` it grants or refuses at once.
 */
export function installCamera(options: { auto?: 'grant' | 'refuse' } = {}) {
  const make = fakeTracks()
  stubEncoding()
  const calls: Call[] = []
  const tracks: any[] = []
  const devices = Object.assign(new EventTarget(), {
    cameras: [...CAMERAS],
    enumerateDevices: vi.fn(async () => devices.cameras),
    getUserMedia: vi.fn((constraints: Call['constraints']) => {
      return new Promise((resolve, reject) => {
        const create = (deviceId = 'a', facingMode?: string) => {
          const { track, stream } = make()
          const label = devices.cameras.find((camera) => camera.deviceId === deviceId)?.label ?? ''
          let muted = false
          Object.defineProperty(track, 'label', { configurable: true, get: () => label })
          Object.defineProperty(track, 'muted', { configurable: true, get: () => muted })
          Object.defineProperty(track, 'getSettings', {
            configurable: true,
            value: () => ({ deviceId, facingMode }),
          })
          // Firefox delivers no event a script dispatches on a real track.
          const events = new EventTarget()
          for (const key of ['addEventListener', 'removeEventListener', 'dispatchEvent'] as const) {
            Object.defineProperty(track, key, {
              configurable: true,
              value: events[key].bind(events),
            })
          }
          /** What the browser does to a track: it ends it, mutes it or unmutes it. */
          track.emit = (type: 'ended' | 'mute' | 'unmute') => {
            if (type === 'ended') {
              track.stop()
            } else {
              muted = type === 'mute'
            }
            track.dispatchEvent(new Event(type))
          }
          tracks.push(track)
          resolve(stream)
          return track
        }
        const refuse = (name: string) => reject(Object.assign(new Error(name), { name }))
        calls.push({
          constraints,
          live: tracks.filter((track) => track.readyState === 'live').length,
          async grant(deviceId, facingMode) {
            const track = create(deviceId, facingMode)
            await flush()
            return track
          },
          async refuse(name) {
            refuse(name)
            await flush()
          },
        })
        if (options.auto === 'grant') {
          create()
        } else if (options.auto === 'refuse') {
          refuse('NotAllowedError')
        }
      })
    }),
  })
  stub(navigator, 'mediaDevices', devices)
  return {
    devices,
    calls,
    tracks,
    last: () => calls[calls.length - 1],
    states: () => tracks.map((track) => track.readyState as string),
    async changeDevices(cameras: typeof CAMERAS) {
      devices.cameras = cameras
      await act(async () => {
        devices.dispatchEvent(new Event('devicechange'))
      })
      await flush()
    },
  }
}

export type FakeCamera = ReturnType<typeof installCamera>

export { stub }

export interface CameraProps {
  rootProps?: Record<string, any>
  triggerProps?: Record<string, any>
  errorChildren?: React.ReactNode
  previewProps?: Record<string, any>
}

/** A Root with every part; each has its name as `data-testid`. */
export function Camera(props: CameraProps) {
  const { rootProps, triggerProps, errorChildren, previewProps } = props
  return (
    <CameraCapture.Root data-testid="root" {...rootProps}>
      <CameraCapture.Video data-testid="video" />
      <CameraCapture.Preview data-testid="preview" {...previewProps} />
      <CameraCapture.ErrorMessage data-testid="error">{errorChildren}</CameraCapture.ErrorMessage>
      <CameraCapture.StartTrigger data-testid="start" {...triggerProps}>
        Start camera
      </CameraCapture.StartTrigger>
      <CameraCapture.CaptureTrigger data-testid="capture" {...triggerProps}>
        Take photo
      </CameraCapture.CaptureTrigger>
      <CameraCapture.RetakeTrigger data-testid="retake" {...triggerProps}>
        Retake
      </CameraCapture.RetakeTrigger>
      <CameraCapture.ConfirmTrigger data-testid="confirm" {...triggerProps}>
        Use photo
      </CameraCapture.ConfirmTrigger>
      <CameraCapture.StopTrigger data-testid="stop" {...triggerProps}>
        Stop
      </CameraCapture.StopTrigger>
      <CameraCapture.DeviceSelect data-testid="device" />
    </CameraCapture.Root>
  )
}

export type PartName =
  | 'root'
  | 'video'
  | 'preview'
  | 'error'
  | 'start'
  | 'capture'
  | 'retake'
  | 'confirm'
  | 'stop'
  | 'device'

export const get = (name: PartName) => screen.getByTestId(name)
export const query = (name: PartName) => screen.queryByTestId(name)
export const status = () => get('root').getAttribute('data-status')
export const error = () => get('root').getAttribute('data-error')
export const region = () => get('root').querySelector('[role="status"]') as HTMLElement
export const said = () => region().textContent!.replace('\u2060', '')

export async function press(name: PartName) {
  await act(async () => {
    fireEvent.click(get(name))
  })
  await flush()
}

export async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

/** The first frame arrives, so a photo can be taken. */
export async function firstFrame() {
  if (isJSDOM) {
    const video = get('video')
    for (const [key, value] of [
      ['videoWidth', SIZE.width],
      ['videoHeight', SIZE.height],
      ['readyState', 4],
    ] as const) {
      Object.defineProperty(video, key, { configurable: true, value })
    }
    await act(async () => {
      video.dispatchEvent(new Event('loadeddata'))
    })
  }
  await waitFor(
    () => {
      const video = get('video') as HTMLVideoElement
      // WebKit gives an element that joins a canvas stream late no frame until it loads again.
      if (isWebKit && video.readyState < 2) video.load()
      expect(get('capture')).not.toHaveAttribute('aria-disabled')
    },
    { timeout: 5000, interval: isWebKit ? 500 : 50 },
  )
}

/** Presses Start, grants the request and delivers the first frame. */
export async function goLive(camera: FakeCamera, facingMode?: string) {
  await press('start')
  const track = await camera.last().grant('a', facingMode)
  await firstFrame()
  return track
}

export async function takePhoto() {
  await press('capture')
  await waitFor(() => {
    expect(status()).toBe('captured')
  })
}
