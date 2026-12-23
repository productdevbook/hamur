import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { reasons, tick, values } from '../neutral/timing'
import { setPageHidden } from '../neutral/visibility'
import {
  Camera,
  CameraCapture,
  SIZE,
  error,
  firstFrame,
  flush,
  focus,
  get,
  goLive,
  installCamera,
  ported,
  press,
  query,
  region,
  said,
  status,
  stub,
  takePhoto,
} from './fixtures'

/**
 * The behavior tests of CameraCapture. Upstream has no camera component, so this file is the spec:
 * it is written once in the neutral form and runs on every adapter and on the React mirror.
 */

const actionsRef = () => ({ current: null as any })

const shown = () =>
  (['video', 'preview', 'error', 'start', 'capture', 'retake', 'confirm', 'stop'] as const).filter(
    (name) => query(name) !== null,
  )

const code = (rawValue: string) => ({ rawValue, format: 'qr_code' })

describe.skipIf(!ported)('<CameraCapture />', () => {
  const { render, renderToString } = createRenderer()

  describe('server rendering', () => {
    it('renders an idle group with only Start and an empty status, asks for nothing and hydrates', async () => {
      const camera = installCamera()
      const consoleError = vi.spyOn(console, 'error')
      const { container, hydrate } = await renderToString(<Camera />)
      const root = container.querySelector('[data-slot="camera-capture"]') as HTMLElement

      expect(root).toHaveAttribute('role', 'group')
      expect(root).toHaveAttribute('data-status', 'idle')
      expect(container.querySelector('video, img, select')).toBeNull()
      expect(container.querySelectorAll('button')).toHaveLength(1)
      expect(root.lastElementChild).toHaveAttribute('role', 'status')
      expect(root.lastElementChild!.textContent).toBe('')

      await act(async () => {
        await hydrate()
      })
      await flush()
      expect(camera.devices.getUserMedia).not.toHaveBeenCalled()
      expect(consoleError).not.toHaveBeenCalled()
      consoleError.mockRestore()
    })
  })

  describe('markup and names', () => {
    it('renders the elements of each part, named by the default labels', async () => {
      const camera = installCamera()
      await render(<Camera />)

      expect(get('root')).toHaveAccessibleName('Camera')
      expect(get('start').tagName).toBe('BUTTON')
      expect(get('start')).toHaveAttribute('type', 'button')

      await goLive(camera)
      expect(get('video').tagName).toBe('VIDEO')
      expect(get('video')).toHaveAttribute('aria-label', 'Camera preview')
      expect((get('video') as HTMLVideoElement).muted).toBe(true)
      expect(get('video')).toHaveAttribute('playsinline')
      expect(get('device').tagName).toBe('SELECT')
      expect(get('device')).toHaveAccessibleName('Camera')

      await takePhoto()
      expect(get('preview').tagName).toBe('IMG')
      expect(get('preview')).toHaveAttribute('alt', 'Photo taken with the camera')
      expect(get('preview').getAttribute('src')).toMatch(/^blob:/)
    })

    it('takes the names from labels, and aria-label and alt from the parts over them', async () => {
      const camera = installCamera()
      await render(
        <Camera
          rootProps={{ 'aria-label': 'Badge photo', labels: { video: 'Live view' } }}
          previewProps={{ alt: 'Your badge' }}
        />,
      )

      expect(get('root')).toHaveAccessibleName('Badge photo')
      await goLive(camera)
      expect(get('video')).toHaveAttribute('aria-label', 'Live view')
      await takePhoto()
      expect(get('preview')).toHaveAttribute('alt', 'Your badge')
    })

    it('names a trigger without text from labels and leaves one with text its text', async () => {
      installCamera()
      await render(
        <CameraCapture.Root labels={{ start: 'Open the camera' }}>
          <CameraCapture.StartTrigger data-testid="start">
            <svg aria-hidden="true" />
          </CameraCapture.StartTrigger>
          <CameraCapture.StartTrigger data-testid="capture">Go</CameraCapture.StartTrigger>
        </CameraCapture.Root>,
      )

      expect(get('start')).toHaveAccessibleName('Open the camera')
      expect(get('capture')).toHaveAccessibleName('Go')
      expect(get('capture')).not.toHaveAttribute('aria-label')
    })
  })

  describe('the statuses', () => {
    it('shows the parts of each status', async () => {
      const camera = installCamera()
      await render(<Camera />)
      expect([status(), ...shown()]).toEqual(['idle', 'start'])

      await press('start')
      expect([status(), ...shown()]).toEqual(['starting', 'video', 'stop'])

      await camera.last().grant()
      await firstFrame()
      expect([status(), ...shown()]).toEqual(['live', 'video', 'capture', 'stop'])

      await takePhoto()
      expect([status(), ...shown()]).toEqual(['captured', 'preview', 'retake', 'confirm', 'stop'])
    })

    it('keeps a keepMounted trigger in the document, hidden while it does not apply', async () => {
      const camera = installCamera()
      await render(<Camera triggerProps={{ keepMounted: true }} />)

      expect(get('start')).not.toHaveAttribute('hidden')
      expect(get('capture')).toHaveAttribute('hidden')
      expect(get('confirm')).toHaveAttribute('hidden')
      await goLive(camera)
      expect(get('start')).toHaveAttribute('hidden')
      expect(get('capture')).not.toHaveAttribute('hidden')
    })

    it('asks for video only, facing the person by default, once per start', async () => {
      const camera = installCamera()
      await render(<Camera />)
      await press('start')

      expect(camera.calls).toHaveLength(1)
      expect(camera.last().constraints).toEqual({
        audio: false,
        video: { facingMode: { ideal: 'user' }, width: { ideal: 1920 }, height: { ideal: 1080 } },
      })
    })

    it('sends facingMode and constraints', async () => {
      const camera = installCamera()
      await render(
        <Camera rootProps={{ facingMode: 'environment', constraints: { frameRate: 10 } }} />,
      )
      await press('start')

      expect(camera.last().constraints.video).toEqual({
        facingMode: { ideal: 'environment' },
        frameRate: 10,
      })
    })

    it('keeps Capture focusable and inert until the first frame', async () => {
      const camera = installCamera()
      await render(<Camera />)
      await press('start')
      const track = await camera.last().grant()

      expect(status()).toBe('live')
      if (isJSDOM) {
        expect(get('capture')).toHaveAttribute('aria-disabled', 'true')
        expect(get('capture')).toHaveAttribute('data-disabled')
        expect(get('capture')).not.toBeDisabled()
        await press('capture')
        expect(status()).toBe('live')
        expect(track.enabled).toBe(true)
      }
      await firstFrame()
      expect(get('capture')).not.toHaveAttribute('data-disabled')
    })

    it('writes the aspect ratio after the first frame and keeps it after a stop', async () => {
      const camera = installCamera()
      await render(<Camera />)
      const ratio = () => get('root').style.getPropertyValue('--camera-capture-aspect-ratio')
      expect(ratio()).toBe('')

      await goLive(camera)
      expect(ratio()).toBe(`${SIZE.width} / ${SIZE.height}`)
      await press('stop')
      expect(ratio()).toBe(`${SIZE.width} / ${SIZE.height}`)
    })

    it('hands status, error, mirrored, facing and disabled to className', async () => {
      const camera = installCamera()
      const className = vi.fn((state: any) =>
        [state.status, state.error, state.mirrored, state.facing, state.disabled].join('|'),
      )
      await render(<Camera rootProps={{ className }} />)
      expect(get('root').className).toBe('idle||false||false')

      await goLive(camera, 'user')
      expect(get('root').className).toBe('live||true|user|false')
    })
  })

  describe('the photo', () => {
    it.each([
      { type: 'image/jpeg', file: 'photo.jpg', fileName: undefined },
      { type: 'image/png', file: 'badge.png', fileName: 'badge' },
    ])('hands over $file of type $type on confirm only', async ({ type, file, fileName }) => {
      const camera = installCamera()
      const onCapture = vi.fn()
      await render(<Camera rootProps={{ type, onCapture, ...(fileName && { fileName }) }} />)
      await goLive(camera)
      await takePhoto()
      expect(onCapture).not.toHaveBeenCalled()

      await press('confirm')
      expect(onCapture).toHaveBeenCalledTimes(1)
      const taken = values(onCapture)[0] as File
      expect(taken).toBeInstanceOf(File)
      expect([taken.name, taken.type]).toEqual([file, type])
      expect(taken.size).toBeGreaterThan(0)
      expect(reasons(onCapture)).toEqual(['confirm-press'])
      expect(camera.states()).toEqual(['ended'])
      expect(status()).toBe('idle')
    })

    it('keeps the track, disabled, during the review and retakes without a new request', async () => {
      const camera = installCamera()
      const onCapture = vi.fn()
      await render(<Camera rootProps={{ onCapture }} />)
      const track = await goLive(camera)
      await takePhoto()
      expect([track.readyState, track.enabled]).toEqual(['live', false])

      await press('retake')
      expect([status(), track.enabled]).toEqual(['live', true])
      expect(query('preview')).toBeNull()
      expect(camera.calls).toHaveLength(1)
      await firstFrame()
      await takePhoto()
      await press('confirm')
      expect(onCapture).toHaveBeenCalledTimes(1)
    })

    it('keeps the photo when its camera ends, and asks again on retake', async () => {
      const camera = installCamera()
      const onError = vi.fn()
      await render(<Camera rootProps={{ onError }} />)
      const track = await goLive(camera)
      await takePhoto()

      await act(async () => {
        track.emit('ended')
      })
      expect(status()).toBe('captured')
      expect(onError).not.toHaveBeenCalled()
      await press('retake')
      expect(status()).toBe('starting')
      expect(camera.calls).toHaveLength(2)
    })

    it('confirms a photo that is still being encoded', async () => {
      const camera = installCamera()
      const actions = actionsRef()
      const onCapture = vi.fn()
      await render(<Camera rootProps={{ actionsRef: actions, onCapture }} />)
      await goLive(camera)

      await act(async () => {
        actions.current.capture()
        actions.current.confirm()
      })
      await waitFor(() => expect(onCapture).toHaveBeenCalledTimes(1))
      expect(reasons(onCapture)).toEqual(['imperative-action'])
      expect(status()).toBe('idle')
    })

    it('revokes the URL of a photo that is dropped', async () => {
      const camera = installCamera()
      await render(<Camera />)
      const revoke = vi.spyOn(URL, 'revokeObjectURL')
      await goLive(camera)
      await takePhoto()
      const url = get('preview').getAttribute('src')

      await press('retake')
      expect(revoke).toHaveBeenCalledWith(url)
      revoke.mockRestore()
    })
  })

  describe('the mirror', () => {
    it.each([
      { name: 'a camera that says nothing', facing: undefined, props: {}, mirrored: true },
      { name: 'a front camera', facing: 'user', props: {}, mirrored: true },
      { name: 'a rear camera', facing: 'environment', props: {}, mirrored: false },
      { name: 'mirror false', facing: 'user', props: { mirror: false }, mirrored: false },
      { name: 'mirror true', facing: 'environment', props: { mirror: true }, mirrored: true },
    ])('$name: mirrored $mirrored', async ({ facing, props, mirrored }) => {
      const camera = installCamera()
      await render(<Camera rootProps={props} />)
      await goLive(camera, facing)

      for (const part of [get('root'), get('video')]) {
        expect(part.hasAttribute('data-mirrored')).toBe(mirrored)
        expect(part.getAttribute('data-facing')).toBe(facing ?? null)
      }
      expect(get('video').style.transform).toBe(mirrored ? 'scaleX(-1)' : '')
      await takePhoto()
      expect(get('preview').style.transform).toBe(mirrored ? 'scaleX(-1)' : '')
    })

    it('does not mirror the Preview of a photo that is itself mirrored', async () => {
      const camera = installCamera()
      await render(<Camera rootProps={{ mirrorCapture: true }} />)
      await goLive(camera)
      await takePhoto()

      expect(get('preview').style.transform).toBe('')
    })

    it.skipIf(isJSDOM).each([false, true])(
      'writes the frame into the file, mirrored only with mirrorCapture %s',
      async (mirrorCapture) => {
        const camera = installCamera()
        const onCapture = vi.fn()
        await render(<Camera rootProps={{ mirrorCapture, onCapture, type: 'image/png' }} />)
        await goLive(camera)
        await takePhoto()
        await press('confirm')

        const bitmap = await createImageBitmap(values(onCapture)[0] as File)
        const canvas = document.createElement('canvas')
        canvas.width = bitmap.width
        canvas.height = bitmap.height
        const drawing = canvas.getContext('2d')!
        drawing.drawImage(bitmap, 0, 0)
        const [red, , blue] = drawing.getImageData(20, 20, 1, 1).data
        expect([bitmap.width, bitmap.height]).toEqual([SIZE.width, SIZE.height])
        expect(red > blue).toBe(!mirrorCapture)
      },
    )
  })

  describe('letting the camera go', () => {
    it.each([
      {
        name: 'Stop',
        leave: async () => {
          await press('stop')
        },
      },
      {
        name: 'pagehide',
        leave: async () => {
          await act(async () => {
            window.dispatchEvent(new Event('pagehide'))
          })
        },
      },
    ])('$name ends every track and returns to idle', async ({ leave }) => {
      const camera = installCamera()
      await render(<Camera />)
      await goLive(camera)

      await leave()
      expect(camera.states()).toEqual(['ended'])
      expect(status()).toBe('idle')
    })

    it('Stop during the review drops the photo', async () => {
      const camera = installCamera()
      const onCapture = vi.fn()
      await render(<Camera rootProps={{ onCapture }} />)
      await goLive(camera)
      await takePhoto()

      await press('stop')
      expect(camera.states()).toEqual(['ended'])
      expect([status(), query('preview')]).toEqual(['idle', null])
      expect(onCapture).not.toHaveBeenCalled()
    })

    it('unmounting ends every track', async () => {
      const camera = installCamera()
      const { unmount } = await render(<Camera />)
      await goLive(camera)

      await act(async () => {
        unmount()
      })
      expect(camera.states()).toEqual(['ended'])
    })

    it('disabled turns a running camera off and ignores every press', async () => {
      const camera = installCamera()
      const onStatusChange = vi.fn()
      const { setProps } = await render(<Camera rootProps={{ onStatusChange }} />)
      await goLive(camera)

      await setProps({ rootProps: { onStatusChange, disabled: true } })
      await flush()
      expect(camera.states()).toEqual(['ended'])
      expect(status()).toBe('idle')
      expect(reasons(onStatusChange).at(-1)).toBe('disabled')
      expect(get('start')).toHaveAttribute('data-disabled')
      await press('start')
      expect(camera.calls).toHaveLength(1)
    })

    it.each([
      { name: 'a Stop', leave: 'stop' },
      { name: 'an unmount', leave: 'unmount' },
    ])('ends the stream that arrives after $name during starting', async ({ leave }) => {
      const camera = installCamera()
      const onError = vi.fn()
      const { unmount } = await render(<Camera rootProps={{ onError }} />)
      await press('start')
      if (leave === 'stop') {
        await press('stop')
      } else {
        await act(async () => {
          unmount()
        })
      }

      await camera.last().grant()
      expect(camera.states()).toEqual(['ended'])
      expect(onError).not.toHaveBeenCalled()
    })

    it('lets a second Start take over the request that is still open', async () => {
      const camera = installCamera()
      await render(<Camera />)
      await press('start')
      await press('stop')
      await press('start')
      expect(camera.calls).toHaveLength(1)

      await camera.last().grant()
      expect(status()).toBe('live')
      expect(camera.states()).toEqual(['live'])
    })

    it.skipIf(isJSDOM)('turns the camera off when the Root is no longer displayed', async () => {
      const camera = installCamera()
      function Page({ hidden }: { hidden?: boolean }) {
        return (
          <div style={{ display: hidden ? 'none' : undefined }}>
            <Camera />
          </div>
        )
      }
      const { setProps } = await render(<Page />)
      await goLive(camera)

      await setProps({ hidden: true })
      await waitFor(() => expect(camera.states()).toEqual(['ended']))
      expect(status()).toBe('idle')
    })

    it.skipIf(isJSDOM)('waits with autoStart until the Root is displayed', async () => {
      const camera = installCamera()
      function Page({ hidden }: { hidden?: boolean }) {
        return (
          <div style={{ display: hidden ? 'none' : undefined }}>
            <Camera rootProps={{ autoStart: true }} />
          </div>
        )
      }
      const { setProps } = await render(<Page hidden />)
      await flush()
      expect(camera.calls).toHaveLength(0)

      await setProps({ hidden: false })
      await waitFor(() => expect(camera.calls).toHaveLength(1))
    })

    it.skipIf(isJSDOM)('waits with start() until the Root is displayed', async () => {
      const camera = installCamera()
      const actions = actionsRef()
      function Page({ hidden }: { hidden?: boolean }) {
        return (
          <div style={{ display: hidden ? 'none' : undefined }}>
            <Camera rootProps={{ actionsRef: actions }} />
          </div>
        )
      }
      const { setProps } = await render(<Page hidden />)
      await act(async () => {
        actions.current.start()
      })
      expect([status(), camera.calls.length]).toEqual(['idle', 0])

      await setProps({ hidden: false })
      await waitFor(() => expect(camera.calls).toHaveLength(1))
      expect(status()).toBe('starting')
    })

    it('requests on mount with autoStart, once', async () => {
      const camera = installCamera()
      await render(<Camera rootProps={{ autoStart: true }} />)
      await flush()

      expect(camera.calls).toHaveLength(1)
      expect(status()).toBe('starting')
    })
  })

  describe('errors', () => {
    it.each([
      { name: 'NotAllowedError', expected: 'not-allowed', text: /camera was not allowed/ },
      { name: 'SecurityError', expected: 'not-allowed', text: /camera was not allowed/ },
      { name: 'NotFoundError', expected: 'not-found', text: /No camera was found/ },
      { name: 'OverconstrainedError', expected: 'not-found', text: /No camera was found/ },
      { name: 'NotReadableError', expected: 'in-use', text: /Another app is using/ },
      { name: 'AbortError', expected: 'failed', text: /could not be started/ },
    ])('$name is $expected, shown and announced', async ({ name, expected, text }) => {
      const camera = installCamera()
      const onError = vi.fn()
      await render(<Camera rootProps={{ onError }} />)
      await press('start')
      await camera.last().refuse(name)

      expect(status()).toBe('error')
      expect(error()).toBe(expected)
      expect(get('error').textContent).toMatch(text)
      expect(said()).toMatch(text)
      expect(onError.mock.calls[0][0]).toBe(expected)
      expect(onError.mock.calls[0][1].name).toBe(name)
      expect(shown()).toEqual(['error', 'start'])
    })

    it('lets the children of the ErrorMessage replace its text', async () => {
      const camera = installCamera()
      await render(<Camera errorChildren="Allow the camera in settings." />)
      await press('start')
      await camera.last().refuse('NotAllowedError')

      expect(get('error')).toHaveTextContent('Allow the camera in settings.')
      expect(get('error')).not.toHaveTextContent('was not allowed')
    })

    it('tries again from the error', async () => {
      const camera = installCamera()
      await render(<Camera />)
      await press('start')
      await camera.last().refuse('NotReadableError')

      await goLive(camera)
      expect([status(), error()]).toEqual(['live', null])
      expect(query('error')).toBeNull()
    })

    it('is unsupported without mediaDevices', async () => {
      installCamera()
      stub(navigator, 'mediaDevices', undefined)
      await render(<Camera />)
      await press('start')

      expect(error()).toBe('unsupported')
    })

    it('is insecure-context on an insecure page, before any request', async () => {
      const camera = installCamera()
      stub(window, 'isSecureContext', false)
      await render(<Camera />)
      await press('start')

      expect(error()).toBe('insecure-context')
      expect(camera.calls).toHaveLength(0)
    })

    it('is interrupted when the running track ends', async () => {
      const camera = installCamera()
      const onError = vi.fn()
      await render(<Camera rootProps={{ onError }} />)
      const track = await goLive(camera)

      await act(async () => {
        track.emit('ended')
      })
      expect(error()).toBe('interrupted')
      expect(values(onError)).toEqual(['interrupted'])
    })

    it('is interrupted after a track stays muted on a visible page', async () => {
      const camera = installCamera()
      await render(<Camera />)
      const track = await goLive(camera)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        await act(async () => {
          track.emit('mute')
        })
        await tick(2999)
        expect(status()).toBe('live')
        await tick(1)
        expect(error()).toBe('interrupted')
      } finally {
        vi.useRealTimers()
      }
    })

    it.each([
      { name: 'unmutes in time', hidden: false },
      { name: 'is muted on a hidden page', hidden: true },
    ])('stays live when the track $name', async ({ hidden }) => {
      const camera = installCamera()
      await render(<Camera />)
      const track = await goLive(camera)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        if (hidden) {
          await setPageHidden(true)
        }
        await act(async () => {
          track.emit('mute')
        })
        if (!hidden) {
          await tick(2000)
          await act(async () => {
            track.emit('unmute')
          })
        }
        await tick(5000)
        expect(status()).toBe('live')
      } finally {
        vi.useRealTimers()
        await setPageHidden(null)
      }
    })
  })

  describe('choosing a camera', () => {
    const select = () => get('device') as HTMLSelectElement
    const options = () => Array.from(select().options, (each) => [each.value, each.text])

    it('lists the cameras after the first start, numbering one the browser does not name', async () => {
      const camera = installCamera()
      await render(<Camera />)
      expect(query('device')).toBeNull()

      await goLive(camera)
      await waitFor(() =>
        expect(options()).toEqual([
          ['a', 'Front'],
          ['b', 'Camera 2'],
        ]),
      )
      expect(select().value).toBe('a')
    })

    it('has no DeviceSelect with one camera, and follows devicechange', async () => {
      const camera = installCamera()
      camera.devices.cameras = camera.devices.cameras.slice(0, 1)
      await render(<Camera />)
      await goLive(camera)
      expect(query('device')).toBeNull()

      await camera.changeDevices([
        ...camera.devices.cameras,
        { kind: 'videoinput', deviceId: 'b', label: 'Back' },
      ])
      expect(select().options).toHaveLength(2)
    })

    it('stops the old track before it asks for the chosen camera, and announces it', async () => {
      const camera = installCamera()
      const onDeviceIdChange = vi.fn()
      const { user } = await render(<Camera rootProps={{ onDeviceIdChange }} />)
      await goLive(camera)

      await user.selectOptions(select(), 'b')
      await flush()
      expect(values(onDeviceIdChange)).toEqual(['b'])
      expect(reasons(onDeviceIdChange)).toEqual(['input-change'])
      expect(camera.calls).toHaveLength(2)
      expect(camera.last().live).toBe(0)
      expect(camera.last().constraints.video.deviceId).toEqual({ exact: 'b' })

      await camera.last().grant('b')
      expect(said()).toBe('Using Camera 2')
    })

    it('stays on the camera in use when the change is canceled', async () => {
      const camera = installCamera()
      const onDeviceIdChange = vi.fn((_: unknown, details: any) => details.cancel())
      const { user } = await render(<Camera rootProps={{ onDeviceIdChange }} />)
      await goLive(camera)

      await user.selectOptions(select(), 'b')
      await flush()
      expect(select().value).toBe('a')
      expect(camera.calls).toHaveLength(1)
    })

    it('follows a controlled deviceId', async () => {
      const camera = installCamera()
      const { setProps } = await render(<Camera rootProps={{ deviceId: null }} />)
      await goLive(camera)

      await setProps({ rootProps: { deviceId: 'b' } })
      await flush()
      expect(camera.last().constraints.video.deviceId).toEqual({ exact: 'b' })
      expect(camera.states()).toEqual(['ended'])
    })

    it('shows a controlled deviceId that changes after a stop', async () => {
      const camera = installCamera()
      const { setProps } = await render(<Camera rootProps={{ deviceId: null }} />)
      await goLive(camera)
      await press('stop')
      expect(select().value).toBe('a')

      await setProps({ rootProps: { deviceId: 'b' } })
      await flush()
      expect(select().value).toBe('b')
      expect(camera.calls).toHaveLength(1)
    })

    it('falls back once to any camera when the chosen one is gone', async () => {
      const camera = installCamera()
      await render(<Camera rootProps={{ defaultDeviceId: 'gone' }} />)
      await press('start')
      await camera.last().refuse('OverconstrainedError')

      expect(camera.calls).toHaveLength(2)
      expect(camera.last().constraints.video.deviceId).toBeUndefined()
      await camera.last().refuse('NotFoundError')
      expect(camera.calls).toHaveLength(2)
      expect(error()).toBe('not-found')
    })
  })

  describe('focus', () => {
    it('follows the trigger that goes: Stop while starting, then Capture, Use, Capture and Start', async () => {
      const camera = installCamera()
      await render(<Camera />)

      await focus(get('start'))
      await press('start')
      expect(get('stop')).toHaveFocus()
      await camera.last().grant()
      await firstFrame()
      expect(get('capture')).toHaveFocus()
      await takePhoto()
      expect(get('confirm')).toHaveFocus()
      await focus(get('retake'))
      await press('retake')
      expect(get('capture')).toHaveFocus()
      await focus(get('stop'))
      await press('stop')
      expect(get('start')).toHaveFocus()
    })

    it('goes to Start after a confirm and after an error', async () => {
      const camera = installCamera()
      await render(<Camera />)
      await goLive(camera)
      await takePhoto()
      await focus(get('confirm'))
      await press('confirm')
      expect(get('start')).toHaveFocus()

      await press('start')
      await camera.last().refuse('NotAllowedError')
      expect(get('start')).toHaveFocus()
    })

    it('is not taken from an element outside the Root', async () => {
      const camera = installCamera()
      await render(
        <div>
          <Camera />
          <button type="button">Outside</button>
        </div>,
      )
      await focus(get('start'))
      await press('start')
      const outside = screen.getByRole('button', { name: 'Outside' })
      await focus(outside)

      await camera.last().grant()
      await firstFrame()
      expect(outside).toHaveFocus()
      await takePhoto()
      expect(outside).toHaveFocus()
    })
  })

  describe('announcements and events', () => {
    it('announces each change in one polite status', async () => {
      const camera = installCamera()
      await render(<Camera />)
      expect(region()).toHaveAttribute('aria-live', 'polite')
      expect(said()).toBe('')

      await press('start')
      expect(said()).toBe('Starting camera')
      await camera.last().grant()
      expect(said()).toBe('Camera on')
      await firstFrame()
      await takePhoto()
      expect(said()).toBe('Photo taken')
      await press('confirm')
      expect(said()).toBe('Camera off')
      expect(
        get('root').querySelectorAll('[aria-live], [role="status"], [role="alert"]'),
      ).toHaveLength(1)
    })

    it('does not announce a text whose label is empty', async () => {
      installCamera()
      await render(<Camera rootProps={{ labels: { starting: '' } }} />)
      await press('start')

      expect(said()).toBe('')
    })

    it('reports each status with its reason', async () => {
      const camera = installCamera()
      const onStatusChange = vi.fn()
      await render(<Camera rootProps={{ onStatusChange }} />)
      await goLive(camera)
      await takePhoto()
      await press('retake')
      await firstFrame()
      await press('stop')

      expect(values(onStatusChange)).toEqual(['starting', 'live', 'captured', 'live', 'idle'])
      expect(reasons(onStatusChange)).toEqual([
        'trigger-press',
        'none',
        'trigger-press',
        'trigger-press',
        'cancel-press',
      ])
    })

    it('does the same through actionsRef, with reason imperative-action', async () => {
      const camera = installCamera()
      const actions = actionsRef()
      const onStatusChange = vi.fn()
      await render(<Camera rootProps={{ actionsRef: actions, onStatusChange }} />)

      await act(async () => {
        actions.current.start()
      })
      await camera.last().grant()
      await firstFrame()
      await act(async () => {
        actions.current.capture()
      })
      await waitFor(() => expect(status()).toBe('captured'))
      await act(async () => {
        actions.current.retake()
      })
      expect(status()).toBe('live')
      await act(async () => {
        actions.current.stop()
      })
      expect(status()).toBe('idle')
      expect(reasons(onStatusChange).filter((reason) => reason !== 'none')).toEqual([
        'imperative-action',
        'imperative-action',
        'imperative-action',
        'imperative-action',
      ])
    })
  })

  describe('prop: detector', () => {
    const scripted = (results: string[][]) => {
      let call = 0
      return {
        detect: vi.fn(async () => {
          const result = results[Math.min(call, results.length - 1)]
          call += 1
          return result.map(code)
        }),
      }
    }

    it('reports a code once until two results in a row lack it', async () => {
      const camera = installCamera()
      const detector = scripted([['one'], [], ['one'], [], [], ['one'], []])
      const onDetect = vi.fn()
      await render(<Camera rootProps={{ detector, onDetect, detectInterval: 5 }} />)
      await goLive(camera)

      await waitFor(() => expect(detector.detect.mock.calls.length).toBeGreaterThan(7))
      expect(values(onDetect)).toEqual([[code('one')], [code('one')]])
      expect(said()).toBe('Code found')
    })

    it('runs on the Video only while the camera is live and the page is visible', async () => {
      const camera = installCamera()
      const detector = scripted([[]])
      await render(<Camera rootProps={{ detector, detectInterval: 5 }} />)
      await press('start')
      expect(detector.detect).not.toHaveBeenCalled()
      await camera.last().grant()
      await firstFrame()
      await waitFor(() => expect(detector.detect).toHaveBeenCalledWith(get('video')))

      const settled = () => act(() => new Promise((resolve) => setTimeout(resolve, 40)))
      try {
        await setPageHidden(true)
        await settled()
        const hidden = detector.detect.mock.calls.length
        await settled()
        expect(detector.detect.mock.calls.length).toBe(hidden)
        await setPageHidden(false)
        await waitFor(() => expect(detector.detect.mock.calls.length).toBeGreaterThan(hidden))
      } finally {
        await setPageHidden(null)
      }

      await takePhoto()
      await settled()
      const captured = detector.detect.mock.calls.length
      await settled()
      expect(detector.detect.mock.calls.length).toBe(captured)
    })

    it('reports a detector that throws once as failed and keeps the preview', async () => {
      const camera = installCamera()
      const failure = new Error('no decoder')
      const detector = { detect: vi.fn(async () => Promise.reject(failure)) }
      const onError = vi.fn()
      await render(<Camera rootProps={{ detector, onError, detectInterval: 5 }} />)
      await goLive(camera)

      await waitFor(() => expect(onError).toHaveBeenCalled())
      await act(() => new Promise((resolve) => setTimeout(resolve, 40)))
      expect(onError.mock.calls).toEqual([['failed', failure]])
      expect(detector.detect).toHaveBeenCalledTimes(1)
      expect(status()).toBe('live')
      expect(camera.states()).toEqual(['live'])
    })
  })
})
