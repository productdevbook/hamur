import type { DeviceErrorCode } from './device-errors'
import type { REASONS } from './events'
import { mergeTagListLabels } from './tag-list'

/**
 * The pure decisions of CameraCapture: the status and its transitions, the error codes, the camera
 * request, the mirroring, the photo's file name, the codes a detector found, where focus goes and
 * the texts. The stream, the canvas and the elements are dom's `cameraCapturePrimitive`.
 */

export type CameraCaptureStatus = 'idle' | 'starting' | 'live' | 'captured' | 'error'

/** `interrupted`: a running camera stopped by itself; `failed`: any other failure. */
export type CameraCaptureError = DeviceErrorCode | 'interrupted' | 'failed'

export type CameraCaptureFacingMode = 'user' | 'environment'

export type CameraCaptureMirror = boolean | 'auto'

export type CameraCaptureImageType = 'image/jpeg' | 'image/png' | 'image/webp'

export type CameraCaptureStatusChangeReason =
  | typeof REASONS.triggerPress
  | typeof REASONS.cancelPress
  | typeof REASONS.confirmPress
  | typeof REASONS.inputChange
  | typeof REASONS.imperativeAction
  | typeof REASONS.disabled
  | typeof REASONS.none

export type CameraCaptureCaptureReason =
  | typeof REASONS.confirmPress
  | typeof REASONS.imperativeAction

export type CameraCaptureDeviceIdChangeReason = typeof REASONS.inputChange

export interface CameraCaptureDevice {
  readonly deviceId: string
  /** The browser's name for it, `''` before the permission. */
  readonly label: string
}

/** A code a detector found: the parts of a `DetectedBarcode` the component reads or passes on. */
export interface CameraCaptureCode {
  readonly rawValue: string
  readonly format: string
}

export const CAMERA_CAPTURE_CONSTRAINTS: MediaTrackConstraints = {
  width: { ideal: 1920 },
  height: { ideal: 1080 },
}

export const CAMERA_CAPTURE_DEFAULTS = {
  facingMode: 'user' as CameraCaptureFacingMode,
  mirror: 'auto' as CameraCaptureMirror,
  mirrorCapture: false,
  type: 'image/jpeg' as CameraCaptureImageType,
  quality: 0.92,
  fileName: 'photo',
  autoStart: false,
  detectInterval: 250,
  disabled: false,
}

/** The ms a camera may stay muted on a visible page before it counts as interrupted. */
export const CAMERA_CAPTURE_MUTE_TIMEOUT = 3000

/** The results in a row a code is missing from before it has left the frame. */
export const CAMERA_CAPTURE_CODE_MISSES = 2

// ---------------------------------------------------------------------------------------------
// The status
// ---------------------------------------------------------------------------------------------

export interface CameraCaptureStatusState {
  readonly status: CameraCaptureStatus
  /** Set in `error` only. */
  readonly error: CameraCaptureError | null
}

export type CameraCaptureEvent =
  | { type: 'start' | 'grant' | 'restart' | 'capture' | 'confirm' | 'stop' }
  /** `live`: the camera is still held, so it needs no new request. */
  | { type: 'retake'; live: boolean }
  | { type: 'fail'; error: CameraCaptureError }

const TRANSITIONS: Record<
  Exclude<CameraCaptureEvent['type'], 'fail' | 'retake'>,
  { from: readonly CameraCaptureStatus[]; to: CameraCaptureStatus }
> = {
  start: { from: ['idle', 'error'], to: 'starting' },
  grant: { from: ['starting'], to: 'live' },
  restart: { from: ['live'], to: 'starting' },
  capture: { from: ['live'], to: 'captured' },
  confirm: { from: ['captured'], to: 'idle' },
  stop: { from: ['starting', 'live', 'captured'], to: 'idle' },
}

/** The status after `event`; the same object when the event does not apply to it. */
export function reduceCameraCapture(
  state: CameraCaptureStatusState,
  event: CameraCaptureEvent,
): CameraCaptureStatusState {
  if (event.type === 'fail') {
    // A photo that was taken outlives its camera.
    return state.status === 'captured' ? state : { status: 'error', error: event.error }
  }
  if (event.type === 'retake') {
    if (state.status !== 'captured') return state
    return { status: event.live ? 'live' : 'starting', error: null }
  }
  const { from, to } = TRANSITIONS[event.type]
  return from.includes(state.status) ? { status: to, error: null } : state
}

export type CameraCapturePart =
  | 'video'
  | 'preview'
  | 'start'
  | 'capture'
  | 'retake'
  | 'confirm'
  | 'stop'
  | 'error'

const SHOWN: Record<CameraCapturePart, readonly CameraCaptureStatus[]> = {
  video: ['starting', 'live'],
  preview: ['captured'],
  start: ['idle', 'error'],
  capture: ['live'],
  retake: ['captured'],
  confirm: ['captured'],
  stop: ['starting', 'live', 'captured'],
  error: ['error'],
}

/** Whether a part applies to `status`: else it is not rendered, or `hidden` with `keepMounted`. */
export const isCameraCapturePartShown = (part: CameraCapturePart, status: CameraCaptureStatus) =>
  SHOWN[part].includes(status)

const FOCUS_TARGETS: Record<CameraCaptureStatus, CameraCapturePart> = {
  idle: 'start',
  starting: 'stop',
  live: 'capture',
  captured: 'confirm',
  error: 'start',
}

/** The trigger focus moves to when the element that has it goes as `status` begins. */
export const getCameraCaptureFocusTarget = (status: CameraCaptureStatus) => FOCUS_TARGETS[status]

// ---------------------------------------------------------------------------------------------
// The request
// ---------------------------------------------------------------------------------------------

const errorName = (error: unknown) => (error as { name?: unknown } | null | undefined)?.name

const ERRORS = new Map<unknown, CameraCaptureError>([
  ['NotAllowedError', 'not-allowed'],
  ['SecurityError', 'not-allowed'],
  ['NotFoundError', 'not-found'],
  ['OverconstrainedError', 'not-found'],
  ['NotReadableError', 'in-use'],
])

/** The code of a rejected `getUserMedia`, by the error's name. */
export const getCameraCaptureError = (error: unknown): CameraCaptureError =>
  ERRORS.get(errorName(error)) ?? 'failed'

/** Whether a request may have failed because the chosen camera is gone, so another can be tried. */
export const isCameraCaptureDeviceMissing = (error: unknown) =>
  getCameraCaptureError(error) === 'not-found' &&
  ((error as { constraint?: string }).constraint || 'deviceId') === 'deviceId'

export interface CameraCaptureRequest {
  facingMode: CameraCaptureFacingMode
  deviceId: string | null
  constraints: MediaTrackConstraints
}

/** What `getUserMedia` is asked for: the chosen camera, else one that faces `facingMode`. */
export function getCameraCaptureConstraints({
  facingMode,
  deviceId,
  constraints,
}: CameraCaptureRequest): MediaStreamConstraints {
  return {
    audio: false,
    video: deviceId
      ? { ...constraints, deviceId: { exact: deviceId } }
      : { facingMode: { ideal: facingMode }, ...constraints },
  }
}

// ---------------------------------------------------------------------------------------------
// The picture
// ---------------------------------------------------------------------------------------------

/** The side a track says its camera faces; `null` when it does not say. */
export const getCameraCaptureFacing = (facingMode: unknown): CameraCaptureFacingMode | null =>
  facingMode === 'user' || facingMode === 'environment' ? facingMode : null

/**
 * Whether the preview is mirrored: with `'auto'`, unless the camera says it faces away. `facing`
 * is `undefined` while there is no camera.
 */
export function isCameraCaptureMirrored(
  mirror: CameraCaptureMirror,
  facing: CameraCaptureFacingMode | null | undefined,
) {
  return mirror === 'auto' ? facing !== undefined && facing !== 'environment' : mirror
}

const EXTENSIONS: Record<string, string> = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
}

/** `name` with the extension of `type`, in place of an image extension it already has. */
export const getCameraCaptureFileName = (name: string, type: string) =>
  `${name.replace(/\.(?:jpe?g|png|webp)$/i, '')}${EXTENSIONS[type] ?? ''}`

// ---------------------------------------------------------------------------------------------
// The codes
// ---------------------------------------------------------------------------------------------

/** By value: the results in a row the code has been missing from. */
export type CameraCaptureSeenCodes = ReadonlyMap<string, number>

/**
 * The codes of one result that are new in the frame, each value once. A value stays seen until
 * `CAMERA_CAPTURE_CODE_MISSES` results in a row lack it: detectors miss a frame now and then.
 */
export function trackCameraCaptureCodes<Code extends CameraCaptureCode>(
  seen: CameraCaptureSeenCodes,
  codes: readonly Code[],
): { seen: CameraCaptureSeenCodes; found: Code[] } {
  const next = new Map<string, number>()
  const found: Code[] = []
  for (const code of codes) {
    if (!seen.has(code.rawValue) && !next.has(code.rawValue)) found.push(code)
    next.set(code.rawValue, 0)
  }
  for (const [value, misses] of seen) {
    if (!next.has(value) && misses + 1 < CAMERA_CAPTURE_CODE_MISSES) next.set(value, misses + 1)
  }
  return { seen: next, found }
}

// ---------------------------------------------------------------------------------------------
// The texts
// ---------------------------------------------------------------------------------------------

/** The texts of CameraCapture. An announced text of `''` is not announced. */
export interface CameraCaptureLabels {
  /** The Root's name. */
  root: string
  /** The Video's name. */
  video: string
  /** The Preview's `alt`. */
  preview: string
  /** The name of a StartTrigger without text, as are the next four of theirs. */
  start: string
  capture: string
  retake: string
  confirm: string
  stop: string
  /** The DeviceSelect's name. */
  device: string
  /** A camera the browser does not name; `{number}` is its place in the list. */
  deviceName: string
  /** Announced while the camera is requested. */
  starting: string
  /** Announced when the picture is live. */
  live: string
  /** Announced when a photo was taken. */
  captured: string
  /** Announced when the camera was turned off. */
  stopped: string
  /** Announced after a change of camera; `{device}` is its name. */
  usingDevice: string
  /** Announced when the detector found a code. */
  codeFound: string
  /** The error texts, shown by the ErrorMessage and announced. */
  unsupported: string
  insecureContext: string
  notAllowed: string
  notFound: string
  inUse: string
  interrupted: string
  failed: string
}

export const DEFAULT_CAMERA_CAPTURE_LABELS: CameraCaptureLabels = {
  root: 'Camera',
  video: 'Camera preview',
  preview: 'Photo taken with the camera',
  start: 'Start camera',
  capture: 'Take photo',
  retake: 'Retake photo',
  confirm: 'Use photo',
  stop: 'Stop camera',
  device: 'Camera',
  deviceName: 'Camera {number}',
  starting: 'Starting camera',
  live: 'Camera on',
  captured: 'Photo taken',
  stopped: 'Camera off',
  usingDevice: 'Using {device}',
  codeFound: 'Code found',
  unsupported: 'This browser cannot use the camera. Choose a file instead.',
  insecureContext: 'The camera only works on a secure (HTTPS) page. Choose a file instead.',
  notAllowed:
    'The camera was not allowed. Start it again and allow it. If the browser does not ask, allow it for this site in the browser settings, or choose a file instead.',
  notFound: 'No camera was found. Connect one and try again, or choose a file instead.',
  inUse: 'Another app is using the camera. Close it and try again.',
  interrupted: 'The camera stopped. Start it again.',
  failed: 'The camera could not be started. Try again, or choose a file instead.',
}

/** `labels` over the English defaults; an `undefined` override is ignored, `''` is kept. */
export const getCameraCaptureLabels = (labels: Partial<CameraCaptureLabels> | undefined) =>
  mergeTagListLabels(DEFAULT_CAMERA_CAPTURE_LABELS, labels)

const ERROR_LABELS: Record<CameraCaptureError, keyof CameraCaptureLabels> = {
  unsupported: 'unsupported',
  'insecure-context': 'insecureContext',
  'not-allowed': 'notAllowed',
  'not-found': 'notFound',
  'in-use': 'inUse',
  interrupted: 'interrupted',
  failed: 'failed',
}

/** The text of an error, for the ErrorMessage and the status region. */
export const getCameraCaptureErrorLabel = (
  error: CameraCaptureError,
  labels: CameraCaptureLabels,
) => labels[ERROR_LABELS[error]]

/** The name of a camera, by its place in the list when the browser gives none. */
export const getCameraCaptureDeviceName = (
  label: string,
  index: number,
  labels: CameraCaptureLabels,
) => label || labels.deviceName.replace('{number}', () => String(index + 1))

/** What is announced after a change to the camera `device`. */
export const getCameraCaptureDeviceAnnouncement = (device: string, labels: CameraCaptureLabels) =>
  labels.usingDevice.replace('{device}', () => device)
