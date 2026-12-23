import { describe, expect, it } from 'vitest'
import {
  CAMERA_CAPTURE_CONSTRAINTS,
  DEFAULT_CAMERA_CAPTURE_LABELS,
  getCameraCaptureConstraints,
  getCameraCaptureDeviceAnnouncement,
  getCameraCaptureDeviceName,
  getCameraCaptureError,
  getCameraCaptureErrorLabel,
  getCameraCaptureFacing,
  getCameraCaptureFileName,
  getCameraCaptureFocusTarget,
  getCameraCaptureLabels,
  isCameraCaptureDeviceMissing,
  isCameraCaptureMirrored,
  isCameraCapturePartShown,
  reduceCameraCapture,
  trackCameraCaptureCodes,
} from '../src/camera-capture'
import type {
  CameraCaptureEvent,
  CameraCapturePart,
  CameraCaptureSeenCodes,
  CameraCaptureStatus,
} from '../src/camera-capture'

const STATUSES: CameraCaptureStatus[] = ['idle', 'starting', 'live', 'captured', 'error']
const at = (status: CameraCaptureStatus) => ({
  status,
  error: status === 'error' ? ('in-use' as const) : null,
})

describe('reduceCameraCapture', () => {
  it.each<{ event: CameraCaptureEvent; to: Partial<Record<CameraCaptureStatus, string>> }>([
    { event: { type: 'start' }, to: { idle: 'starting', error: 'starting' } },
    { event: { type: 'grant' }, to: { starting: 'live' } },
    { event: { type: 'restart' }, to: { live: 'starting' } },
    { event: { type: 'capture' }, to: { live: 'captured' } },
    { event: { type: 'retake', live: true }, to: { captured: 'live' } },
    { event: { type: 'retake', live: false }, to: { captured: 'starting' } },
    { event: { type: 'confirm' }, to: { captured: 'idle' } },
    { event: { type: 'stop' }, to: { starting: 'idle', live: 'idle', captured: 'idle' } },
  ])('applies $event to the statuses it belongs to only', ({ event, to }) => {
    for (const status of STATUSES) {
      const state = at(status)
      const next = reduceCameraCapture(state, event)
      if (to[status]) expect(next).toEqual({ status: to[status], error: null })
      else expect(next).toBe(state)
    }
  })

  it('fails from every status but `captured`, whose photo stays', () => {
    const event = { type: 'fail', error: 'not-allowed' } as const
    for (const status of ['idle', 'starting', 'live', 'error'] as const) {
      expect(reduceCameraCapture(at(status), event)).toEqual({
        status: 'error',
        error: 'not-allowed',
      })
    }
    const captured = at('captured')
    expect(reduceCameraCapture(captured, event)).toBe(captured)
  })
})

describe('the parts of a status', () => {
  const PARTS: CameraCapturePart[] = [
    'video',
    'preview',
    'start',
    'capture',
    'retake',
    'confirm',
    'stop',
    'error',
  ]

  it.each<{ status: CameraCaptureStatus; parts: CameraCapturePart[] }>([
    { status: 'idle', parts: ['start'] },
    { status: 'starting', parts: ['video', 'stop'] },
    { status: 'live', parts: ['video', 'capture', 'stop'] },
    { status: 'captured', parts: ['preview', 'retake', 'confirm', 'stop'] },
    { status: 'error', parts: ['start', 'error'] },
  ])('shows $parts in $status, the focus target among them', ({ status, parts }) => {
    expect(PARTS.filter((part) => isCameraCapturePartShown(part, status))).toEqual(parts)
    expect(parts).toContain(getCameraCaptureFocusTarget(status))
  })
})

describe('getCameraCaptureError', () => {
  it.each([
    { name: 'NotAllowedError', code: 'not-allowed', missing: false },
    { name: 'SecurityError', code: 'not-allowed', missing: false },
    { name: 'NotFoundError', code: 'not-found', missing: true },
    { name: 'OverconstrainedError', code: 'not-found', missing: true },
    { name: 'NotReadableError', code: 'in-use', missing: false },
    { name: 'AbortError', code: 'failed', missing: false },
    { name: 'TypeError', code: 'failed', missing: false },
  ])('reads $name as $code', ({ name, code, missing }) => {
    const error = Object.assign(new Error('no'), { name })
    expect(getCameraCaptureError(error)).toBe(code)
    expect(isCameraCaptureDeviceMissing(error)).toBe(missing)
  })

  it.each([
    { constraint: 'deviceId', missing: true },
    { constraint: '', missing: true },
    { constraint: 'width', missing: false },
  ])('takes a failed $constraint for a missing camera: $missing', ({ constraint, missing }) => {
    const error = Object.assign(new Error('no'), { name: 'OverconstrainedError', constraint })
    expect(isCameraCaptureDeviceMissing(error)).toBe(missing)
  })

  it('reads what is no error as `failed`', () => {
    expect(getCameraCaptureError(undefined)).toBe('failed')
    expect(getCameraCaptureError('NotAllowedError')).toBe('failed')
  })
})

describe('getCameraCaptureConstraints', () => {
  const constraints = CAMERA_CAPTURE_CONSTRAINTS

  it('asks for the facing side as an ideal, and never for audio', () => {
    expect(
      getCameraCaptureConstraints({ facingMode: 'environment', deviceId: null, constraints }),
    ).toEqual({
      audio: false,
      video: {
        facingMode: { ideal: 'environment' },
        width: { ideal: 1920 },
        height: { ideal: 1080 },
      },
    })
  })

  it('asks for the chosen camera exactly, and for no side', () => {
    expect(
      getCameraCaptureConstraints({
        facingMode: 'user',
        deviceId: 'b',
        constraints: { frameRate: 10, deviceId: 'a' },
      }),
    ).toEqual({ audio: false, video: { frameRate: 10, deviceId: { exact: 'b' } } })
  })
})

describe('the picture', () => {
  it.each([
    { mirror: 'auto' as const, facing: undefined, mirrored: false },
    { mirror: 'auto' as const, facing: null, mirrored: true },
    { mirror: 'auto' as const, facing: 'user' as const, mirrored: true },
    { mirror: 'auto' as const, facing: 'environment' as const, mirrored: false },
    { mirror: true, facing: 'environment' as const, mirrored: true },
    { mirror: false, facing: 'user' as const, mirrored: false },
  ])('mirror $mirror with a camera facing $facing: $mirrored', ({ mirror, facing, mirrored }) => {
    expect(isCameraCaptureMirrored(mirror, facing)).toBe(mirrored)
  })

  it('knows two sides', () => {
    expect(['user', 'environment', 'left', undefined].map(getCameraCaptureFacing)).toEqual([
      'user',
      'environment',
      null,
      null,
    ])
  })

  it.each([
    { name: 'photo', type: 'image/jpeg', file: 'photo.jpg' },
    { name: 'photo', type: 'image/webp', file: 'photo.webp' },
    { name: 'id.card.JPEG', type: 'image/png', file: 'id.card.png' },
    { name: 'v1.2', type: 'image/png', file: 'v1.2.png' },
  ])('names $name of $type $file', ({ name, type, file }) => {
    expect(getCameraCaptureFileName(name, type)).toBe(file)
  })
})

describe('trackCameraCaptureCodes', () => {
  const codes = (...values: string[]) => values.map((rawValue) => ({ rawValue, format: 'qr_code' }))
  const run = (results: string[][]) => {
    let seen: CameraCaptureSeenCodes = new Map()
    return results.map((values) => {
      const result = trackCameraCaptureCodes(seen, codes(...values))
      seen = result.seen
      return result.found.map(({ rawValue }) => rawValue)
    })
  }

  it('finds a value once while it stays in the frame', () => {
    expect(run([['a', 'a'], ['a'], ['a', 'b'], ['b', 'a']])).toEqual([['a'], [], ['b'], []])
  })

  it('finds it again after two results without it, not after one', () => {
    expect(run([['a'], [], ['a'], [], [], ['a']])).toEqual([['a'], [], [], [], [], ['a']])
  })
})

describe('the texts', () => {
  it('merges the labels, an empty one kept', () => {
    const labels = getCameraCaptureLabels({ live: '', start: 'Kamera', stop: undefined })
    expect(labels).toEqual({ ...DEFAULT_CAMERA_CAPTURE_LABELS, live: '', start: 'Kamera' })
  })

  it('has a text of its own for every error', () => {
    const texts = (
      [
        'unsupported',
        'insecure-context',
        'not-allowed',
        'not-found',
        'in-use',
        'interrupted',
        'failed',
      ] as const
    ).map((error) => getCameraCaptureErrorLabel(error, DEFAULT_CAMERA_CAPTURE_LABELS))
    expect(new Set(texts.filter(Boolean)).size).toBe(7)
  })

  it('names a camera by its place when the browser does not', () => {
    const labels = DEFAULT_CAMERA_CAPTURE_LABELS
    expect(getCameraCaptureDeviceName('FaceTime HD', 0, labels)).toBe('FaceTime HD')
    expect(getCameraCaptureDeviceName('', 1, labels)).toBe('Camera 2')
    expect(getCameraCaptureDeviceAnnouncement('Cam $& 1', labels)).toBe('Using Cam $& 1')
  })
})
