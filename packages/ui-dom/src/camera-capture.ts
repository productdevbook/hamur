import {
  CAMERA_CAPTURE_CONSTRAINTS,
  CAMERA_CAPTURE_DEFAULTS,
  CAMERA_CAPTURE_MUTE_TIMEOUT,
  REASONS,
  createGenericEventDetails,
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
  isClipboardTriggerNamed,
  reduceCameraCapture,
  trackCameraCaptureCodes,
} from '@hamur/ui-core'
import type {
  CameraCaptureCaptureReason,
  CameraCaptureCode,
  CameraCaptureDevice,
  CameraCaptureDeviceIdChangeReason,
  CameraCaptureError,
  CameraCaptureEvent,
  CameraCaptureFacingMode,
  CameraCaptureLabels,
  CameraCaptureMirror,
  CameraCapturePart,
  CameraCaptureSeenCodes,
  CameraCaptureStatus,
  CameraCaptureStatusChangeReason,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { LiveStatus } from './live-status'
import { Timeout } from './popups/timeout'

export interface CameraCaptureStatusChangeEventDetails {
  reason: CameraCaptureStatusChangeReason
  event: Event
}

export interface CameraCaptureCaptureEventDetails {
  reason: CameraCaptureCaptureReason
  event: Event
}

/** Reads codes from the live picture: a `BarcodeDetector`, or anything with its `detect`. */
export interface CameraCaptureDetector {
  detect(source: HTMLVideoElement): PromiseLike<readonly CameraCaptureCode[]>
}

export interface CameraCaptureActions {
  /**
   * Requests the camera, once the Root is displayed; nothing while it runs or the component is
   * disabled.
   */
  start(): void
  /** Turns the camera off and drops a photo that was not confirmed. */
  stop(): void
  /** Takes a photo of the live picture. */
  capture(): void
  /** Drops the photo and shows the live picture again. */
  retake(): void
  /** Hands over the photo, also right after `capture()`, and turns the camera off. */
  confirm(): void
}

const cameraCaptureOptions = /* @__PURE__ */ defineOptions({
  facingMode: /* @__PURE__ */ opt.enum(['user', 'environment'] as const, {
    default: CAMERA_CAPTURE_DEFAULTS.facingMode,
    doc: 'The side the camera should face, while no `deviceId` is chosen: the person or away from them.',
  }),
  deviceId: /* @__PURE__ */ opt.value<string | null, CameraCaptureDeviceIdChangeReason>({
    controlled: true,
    default: null,
    reasons: [REASONS.inputChange],
    doc: 'The chosen camera, `null` for none. When it is gone, another one is used.\nTo render an uncontrolled camera, use `defaultDeviceId` instead.',
  }),
  constraints: /* @__PURE__ */ opt.value<MediaTrackConstraints>({
    default: CAMERA_CAPTURE_CONSTRAINTS,
    doc: 'What to ask of the camera beside `facingMode` and `deviceId`. Prefer `ideal` values: a camera\nthat cannot meet an exact one is not found.',
  }),
  mirror: /* @__PURE__ */ opt.value<CameraCaptureMirror>({
    default: CAMERA_CAPTURE_DEFAULTS.mirror,
    doc: 'Whether the live picture is mirrored. `auto` mirrors it unless the camera says it faces away.',
  }),
  mirrorCapture: /* @__PURE__ */ opt.boolean({
    default: CAMERA_CAPTURE_DEFAULTS.mirrorCapture,
    doc: 'Whether the photo itself is mirrored.',
  }),
  type: /* @__PURE__ */ opt.enum(['image/jpeg', 'image/png', 'image/webp'] as const, {
    default: CAMERA_CAPTURE_DEFAULTS.type,
    doc: 'The type of the photo. A browser that cannot write it writes a PNG.',
  }),
  quality: /* @__PURE__ */ opt.number({
    default: CAMERA_CAPTURE_DEFAULTS.quality,
    doc: 'The quality of a JPEG or WebP photo, from 0 to 1.',
  }),
  fileName: /* @__PURE__ */ opt.string({
    default: CAMERA_CAPTURE_DEFAULTS.fileName,
    doc: "The name of the photo's file. The extension of its type is added.",
  }),
  autoStart: /* @__PURE__ */ opt.boolean({
    default: CAMERA_CAPTURE_DEFAULTS.autoStart,
    doc: 'Whether the camera is requested on mount, or once the component is first displayed.',
  }),
  onCapture: /* @__PURE__ */ opt.callback<
    (file: File, eventDetails: CameraCaptureCaptureEventDetails) => void
  >({ doc: 'Event handler called with the photo when it is confirmed.' }),
  onStatusChange: /* @__PURE__ */ opt.callback<
    (status: CameraCaptureStatus, eventDetails: CameraCaptureStatusChangeEventDetails) => void
  >({ doc: 'Event handler called when the status changes.' }),
  onError: /* @__PURE__ */ opt.callback<(error: CameraCaptureError, cause: unknown) => void>({
    doc: 'Event handler called when the camera fails, and with `failed` when `detector` does, which\nleaves the camera on. `cause` is what was thrown, if anything was.',
  }),
  detector: /* @__PURE__ */ opt.value<CameraCaptureDetector | undefined>({
    doc: 'Reads codes from the live picture: a `BarcodeDetector`, or an object with the same `detect`.',
  }),
  onDetect: /* @__PURE__ */ opt.callback<(codes: CameraCaptureCode[]) => void>({
    doc: 'Event handler called with the codes that came into the frame, once each until they leave it.',
  }),
  detectInterval: /* @__PURE__ */ opt.number({
    default: CAMERA_CAPTURE_DEFAULTS.detectInterval,
    doc: 'The milliseconds between the end of a detection and the next one.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: CAMERA_CAPTURE_DEFAULTS.disabled,
    doc: 'Whether the component should ignore user interaction. A running camera is turned off.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<CameraCaptureLabels>>({
    doc: 'The texts, in English by default: the names, the announcements and the error messages.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: CameraCaptureActions | null }>({
    doc: 'A ref to imperative actions: `start()`, `stop()`, `capture()`, `retake()` and `confirm()`.',
  }),
})

export type CameraCaptureOptions = ResolvedOptions<typeof cameraCaptureOptions> & {
  readonly defaultDeviceId?: string | null | undefined
}

export interface CameraCaptureStill {
  readonly url: string
  /** Whether the Preview mirrors it, so it looks as the live picture did. */
  readonly mirrored: boolean
}

export interface CameraCaptureView {
  readonly deviceId: string | null
  readonly status: CameraCaptureStatus
  readonly error: CameraCaptureError | null
  /** Whether a frame can be captured. */
  readonly ready: boolean
  /** The side the camera says it faces: `null` when it does not, `undefined` without a camera. */
  readonly facing: CameraCaptureFacingMode | null | undefined
  readonly aspectRatio: string | undefined
  readonly devices: readonly CameraCaptureDevice[]
  /** The camera in use, or the last one. */
  readonly activeDeviceId: string | null
  readonly still: CameraCaptureStill | null
}

export interface CameraCaptureApi {
  readonly actions: CameraCaptureActions
  attachRoot(element: HTMLElement, watchProps?: (fn: () => void) => () => void): () => void
  attachVideo(element: HTMLVideoElement): () => void
  attachStatus(element: HTMLElement): () => void
  /** A part that comes and goes with the status, for the focus. */
  attachPart(
    part: CameraCapturePart | 'device',
    element: HTMLElement,
    watchProps?: (fn: () => void) => () => void,
  ): () => void
  press(part: CameraCapturePart, event: Event): void
  selectDevice(select: HTMLSelectElement, event: Event): void
}

const getSelectedDevice = (state: CameraCaptureView) => state.activeDeviceId ?? state.deviceId ?? ''

// An empty control has a border while it is displayed, and no content.
const BORDER_BOX: ResizeObserverOptions = { box: 'border-box' }

const NO_DEVICES: readonly CameraCaptureDevice[] = []

const parentOf = (element: Element): Element | null =>
  element.assignedSlot ??
  element.parentElement ??
  (element.parentNode as ShadowRoot | null)?.host ??
  null

/** Whether an element has a place on the page; one with `display: contents`, whether its parent has. */
function isRendered(element: Element): boolean {
  const { getComputedStyle } = ownerWindow(element)
  let node: Element | null = element
  while (node && getComputedStyle(node).display === 'contents') node = parentOf(node)
  if (node?.checkVisibility) return node.checkVisibility()
  for (; node; node = parentOf(node)) {
    if (getComputedStyle(node).display === 'none') return false
  }
  return true
}

type Source = [reason: CameraCaptureStatusChangeReason, event?: Event | undefined]

const stopTracks = (stream: MediaStream) => {
  for (const track of stream.getTracks()) track.stop()
}

function createCameraCaptureRuntime(context: {
  instance: AnyInstance
  state: object
  options: object
  set(key: string, value: unknown): void
  change(key: string, value: unknown, init: { reason: string; event: Event }): void
}): CameraCaptureApi & { dispose(): void } {
  const { instance } = context
  const state = context.state as CameraCaptureView
  const options = context.options as CameraCaptureOptions
  let root: HTMLElement | null = null
  let video: HTMLVideoElement | null = null
  let stream: MediaStream | null = null
  let track: MediaStreamTrack | null = null
  let stopTrackListeners: (() => void) | undefined
  let stopDeviceListener: (() => void) | undefined
  /** Counts the cameras asked for and let go: what an older one still brings is dropped. */
  let generation = 0
  /** The one call of `getUserMedia` that has not settled, and the generation it is for. */
  let request: { key: string; owner: number } | null = null
  let isQueued = false
  let requestKey = ''
  let isSwitching = false
  let requestedDevice: string | null = null
  let changeEvent: Event | undefined
  let photo: File | null = null
  let isEncoding = false
  let confirming: { reason: CameraCaptureCaptureReason; event: Event | undefined } | null = null
  let seen: CameraCaptureSeenCodes = new Map()
  let isDetecting = false
  let isWaiting = false
  let brokenDetector: CameraCaptureDetector | null = null
  /** A start that waits until the Root is displayed. */
  let waiting: Source | null = null
  let observer: ResizeObserver | null = null
  let focus: { from: Element | null; part: CameraCapturePart } | null = null
  let movedTo: Element | null = null
  const parts = new Set<{ part: CameraCapturePart | 'device'; element: HTMLElement }>()
  const observed = new Set<Element>()
  const status = new LiveStatus()
  const muted = new Timeout()
  const detection = new Timeout()
  const place = new Timeout()

  const labels = () => getCameraCaptureLabels(options.labels)
  const mediaDevices = () =>
    root ? (ownerWindow(root).navigator.mediaDevices as MediaDevices | undefined) : undefined
  const write = (view: Partial<CameraCaptureView>) =>
    instance.batch(() => {
      for (const [key, value] of Object.entries(view)) context.set(key, value)
    })

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  const focused = () => (root ? activeElement(ownerDocument(root)) : null)
  const isNowhere = (element: Element | null) => !element || element === ownerDocument(element).body

  /** Notes, before `next` is rendered, that the element with focus goes and where focus follows. */
  const aimFocus = (next: CameraCaptureStatus) => {
    const active = focused()
    const goes = ({ part, element }: { part: string; element: Element }) =>
      part !== 'device' &&
      contains(element, active) &&
      (!isCameraCapturePartShown(part as CameraCapturePart, next) ||
        (next === 'live' && part === 'stop' && element === movedTo))
    const isLost = focus !== null && isNowhere(active)
    const from = !isNowhere(active) && [...parts].some(goes) ? active : null
    focus = from || isLost ? { from, part: getCameraCaptureFocusTarget(next) } : null
  }

  /** Moves focus once its target is rendered, unless it has gone elsewhere meanwhile. */
  const settleFocus = () => {
    if (!focus) return
    const active = focused()
    if (!isNowhere(active) && active !== focus.from) {
      focus = null
      return
    }
    const { part } = focus
    const target = [...parts].find(
      (each) => each.part === part && each.element.isConnected && !each.element.hidden,
    )
    if (!target) return
    focus = null
    movedTo = target.element
    target.element.focus()
  }

  // -------------------------------------------------------------------------------------------
  // The status
  // -------------------------------------------------------------------------------------------

  const move = (
    event: CameraCaptureEvent,
    reason: CameraCaptureStatusChangeReason,
    source: Event | undefined,
    text: string,
    view: Partial<CameraCaptureView> = {},
  ) => {
    const before = { status: state.status, error: state.error }
    const after = reduceCameraCapture(before, event)
    if (after === before) return false
    aimFocus(after.status)
    write({ ...view, ...after })
    settleFocus()
    status.announce(text)
    if (after.status !== before.status) {
      options.onStatusChange?.(
        after.status,
        createGenericEventDetails(reason, source) as CameraCaptureStatusChangeEventDetails,
      )
    }
    return true
  }

  const dropPhoto = () => {
    if (state.still && root) ownerWindow(root).URL.revokeObjectURL(state.still.url)
    photo = null
  }

  const stopDetection = () => {
    detection.clear()
    isWaiting = false
  }

  /** Lets the camera go, and whatever was asked of it. */
  const release = () => {
    generation += 1
    isQueued = false
    isEncoding = false
    confirming = null
    muted.clear()
    stopDetection()
    stopTrackListeners?.()
    stopTrackListeners = undefined
    if (stream) stopTracks(stream)
    stream = null
    track = null
    if (video) video.srcObject = null
  }

  const fail = (
    error: CameraCaptureError,
    cause: unknown,
    reason: CameraCaptureStatusChangeReason = REASONS.none,
    event?: Event,
  ) => {
    release()
    move({ type: 'fail', error }, reason, event, getCameraCaptureErrorLabel(error, labels()), {
      ready: false,
      facing: undefined,
    })
    options.onError?.(error, cause)
  }

  // -------------------------------------------------------------------------------------------
  // The camera
  // -------------------------------------------------------------------------------------------

  const constraintsOf = (deviceId: string | null) =>
    getCameraCaptureConstraints({
      facingMode: options.facingMode,
      deviceId,
      constraints: options.constraints,
    })
  const keyOf = () => JSON.stringify(constraintsOf(state.deviceId))

  const settleRequest = (current: { owner: number }, given: MediaStream | null, error: unknown) => {
    request = null
    if (current.owner === generation) {
      if (given) grant(given)
      else fail(getCameraCaptureError(error), error)
      return
    }
    if (given) stopTracks(given)
    if (isQueued) {
      isQueued = false
      openCamera()
    }
  }

  const openCamera = () => {
    const current = { key: requestKey, owner: generation }
    request = current
    const open = async (deviceId: string | null) =>
      mediaDevices()!.getUserMedia(constraintsOf(deviceId))
    const { deviceId } = state
    open(deviceId)
      .catch((error: unknown) => {
        const isCurrent = current.owner === generation
        if (deviceId && isCurrent && isCameraCaptureDeviceMissing(error)) return open(null)
        throw error
      })
      .then(
        (given) => settleRequest(current, given, null),
        (error: unknown) => settleRequest(current, null, error),
      )
  }

  /**
   * One call at a time: a camera asked for again while the prompt of the same request is open takes
   * that one over, and another request waits for it.
   */
  const requestCamera = () => {
    if (state.status !== 'starting') return
    requestKey = keyOf()
    requestedDevice = state.deviceId
    if (!request) openCamera()
    else if (request.key === requestKey) request.owner = generation
    else isQueued = true
  }

  const interrupt = () => {
    if (state.status === 'live') fail('interrupted', undefined)
  }

  const watchMute = () => {
    if (!root || !track?.muted || ownerDocument(root).hidden) return
    muted.start(CAMERA_CAPTURE_MUTE_TIMEOUT, () => {
      if (track?.muted) interrupt()
    })
  }

  const refreshDevices = () => {
    const owner = root
    mediaDevices()
      ?.enumerateDevices?.()
      .then(
        (all) => {
          if (!root || root !== owner) return
          const devices = all
            .filter((device) => device.kind === 'videoinput')
            .map(({ deviceId, label }) => ({ deviceId, label }))
          if (devices.length < 2) {
            const active = focused()
            if ([...parts].some((each) => each.part === 'device' && each.element === active)) {
              focus = { from: active, part: getCameraCaptureFocusTarget(state.status) }
            }
          }
          write({ devices })
          settleFocus()
        },
        () => {},
      )
  }

  const connectVideo = () => {
    if (!video || !stream || video.srcObject === stream) return
    const playing = stream
    video.srcObject = playing
    video.play()?.catch((error: unknown) => {
      const isCutShort = (error as Error | undefined)?.name === 'AbortError'
      if (video?.srcObject === playing && !isCutShort) fail('failed', error)
    })
  }

  const readFrame = () => {
    if (!video || !stream) return
    const { videoWidth, videoHeight } = video
    if (!videoWidth || !videoHeight) return
    write({
      aspectRatio: `${videoWidth} / ${videoHeight}`,
      ready: state.ready || video.readyState >= 2,
    })
    detect()
  }

  const grant = (given: MediaStream) => {
    const [camera] = given.getVideoTracks()
    if (!camera || camera.readyState === 'ended') {
      stopTracks(given)
      fail(camera ? 'interrupted' : 'not-found', undefined)
      return
    }
    stream = given
    track = camera
    const stops = [
      addEventListener(camera, 'ended', interrupt),
      addEventListener(camera, 'mute', watchMute),
      addEventListener(camera, 'unmute', muted.clear),
    ]
    stopTrackListeners = () => {
      for (const stop of stops) stop()
    }
    seen = new Map()
    const settings = camera.getSettings()
    const text = isSwitching
      ? getCameraCaptureDeviceAnnouncement(
          getCameraCaptureDeviceName(
            camera.label,
            Math.max(
              0,
              state.devices.findIndex(({ deviceId }) => deviceId === settings.deviceId),
            ),
            labels(),
          ),
          labels(),
        )
      : labels().live
    isSwitching = false
    connectVideo()
    move({ type: 'grant' }, REASONS.none, undefined, text, {
      ready: false,
      facing: getCameraCaptureFacing(settings.facingMode),
      activeDeviceId: settings.deviceId ?? null,
    })
    if (stream !== given) return
    readFrame()
    watchMute()
    const media = mediaDevices()
    if (media && !stopDeviceListener) {
      stopDeviceListener = addEventListener(media, 'devicechange', refreshDevices)
    }
    refreshDevices()
  }

  const start = (...[reason, event]: Source) => {
    if (!root || options.disabled || (state.status !== 'idle' && state.status !== 'error')) return
    waiting = isRendered(root) ? null : [reason, event]
    if (waiting) return
    isSwitching = false
    brokenDetector = null
    const isInsecure = ownerWindow(root).isSecureContext === false
    if (isInsecure || !mediaDevices()?.getUserMedia) {
      fail(isInsecure ? 'insecure-context' : 'unsupported', undefined, reason, event)
      return
    }
    release()
    move({ type: 'start' }, reason, event, labels().starting)
    requestCamera()
  }

  const stop = (...[reason, event]: Source) => {
    waiting = null
    if (state.status === 'idle' || state.status === 'error') return
    release()
    dropPhoto()
    move({ type: 'stop' }, reason, event, labels().stopped, {
      ready: false,
      facing: undefined,
      still: null,
    })
  }

  const restart = () => {
    const event = changeEvent
    isSwitching ||= requestedDevice !== state.deviceId
    release()
    move({ type: 'restart' }, event ? REASONS.inputChange : REASONS.none, event, '', {
      ready: false,
      facing: undefined,
      activeDeviceId: null,
    })
    requestCamera()
  }

  // -------------------------------------------------------------------------------------------
  // The photo
  // -------------------------------------------------------------------------------------------

  const capture = (...[reason, event]: Source) => {
    if (!root || !video || !state.ready || state.status !== 'live' || isEncoding) return
    if (video.readyState < 2) return
    const { mirrorCapture, fileName } = options
    const mirrored = isCameraCaptureMirrored(options.mirror, state.facing) !== mirrorCapture
    const owner = generation
    isEncoding = true
    const encoded = (blob: Blob | null) => {
      if (owner !== generation || !root) return
      isEncoding = false
      if (!blob) {
        fail('failed', undefined, reason, event)
        return
      }
      const win = ownerWindow(root) as Window & typeof globalThis
      photo = new win.File([blob], getCameraCaptureFileName(fileName, blob.type), {
        type: blob.type,
        lastModified: Date.now(),
      })
      // The browser may let the camera rest until the retake, without asking again.
      if (track) track.enabled = false
      muted.clear()
      stopDetection()
      const next = confirming
      confirming = null
      move({ type: 'capture' }, reason, event, labels().captured, {
        still: { url: win.URL.createObjectURL(photo), mirrored },
      })
      if (next) confirm(next.reason, next.event)
    }
    try {
      const { videoWidth: width, videoHeight: height } = video
      const canvas = ownerDocument(root).createElement('canvas')
      canvas.width = width
      canvas.height = height
      const drawing = canvas.getContext('2d')!
      if (mirrorCapture) {
        drawing.translate(width, 0)
        drawing.scale(-1, 1)
      }
      drawing.drawImage(video, 0, 0, width, height)
      canvas.toBlob(encoded, options.type, options.quality)
    } catch (error) {
      fail('failed', error, reason, event)
    }
  }

  const retake = (...[reason, event]: Source) => {
    if (state.status !== 'captured') return
    dropPhoto()
    if (track?.readyState === 'live' && requestKey === keyOf()) {
      track.enabled = true
      seen = new Map()
      move({ type: 'retake', live: true }, reason, event, labels().live, {
        ready: false,
        still: null,
      })
      watchMute()
      return
    }
    isSwitching = false
    release()
    move({ type: 'retake', live: false }, reason, event, labels().starting, {
      ready: false,
      facing: undefined,
      still: null,
    })
    requestCamera()
  }

  const confirm = (reason: CameraCaptureCaptureReason, event?: Event) => {
    if (isEncoding) {
      confirming = { reason, event }
      return
    }
    const file = photo
    if (state.status !== 'captured' || !file) return
    release()
    dropPhoto()
    move({ type: 'confirm' }, reason, event, labels().stopped, {
      ready: false,
      facing: undefined,
      still: null,
    })
    options.onCapture?.(
      file,
      createGenericEventDetails(reason, event) as CameraCaptureCaptureEventDetails,
    )
  }

  // -------------------------------------------------------------------------------------------
  // The codes
  // -------------------------------------------------------------------------------------------

  const detect = () => {
    const { detector } = options
    if (!detector || detector === brokenDetector || isDetecting || isWaiting) return
    if (!video || !root || !state.ready || ownerDocument(root).hidden) return
    if (state.status !== 'live') return
    isDetecting = true
    const known = seen
    const source = video
    // A new session, also a retake on the same track, begins with a `seen` of its own.
    const isCurrent = () =>
      seen === known && state.status === 'live' && options.detector === detector
    const run = async () => detector.detect(source)
    run()
      .then(
        (codes) => {
          if (!isCurrent()) return
          const result = trackCameraCaptureCodes(seen, codes)
          seen = result.seen
          if (result.found.length === 0) return
          status.announce(labels().codeFound)
          options.onDetect?.(result.found)
        },
        (error: unknown) => {
          if (!isCurrent()) return
          brokenDetector = detector
          options.onError?.('failed', error)
        },
      )
      .finally(() => {
        isDetecting = false
        if (!root) return
        isWaiting = true
        detection.start(options.detectInterval, () => {
          isWaiting = false
          detect()
        })
      })
  }

  // -------------------------------------------------------------------------------------------
  // The elements
  // -------------------------------------------------------------------------------------------

  // Read from the DOM's side of a render, so a callback never runs inside one.
  const sync = () => {
    if (options.disabled) {
      stop(REASONS.disabled)
      return
    }
    if ((state.status === 'live' || state.status === 'starting') && requestKey !== keyOf()) {
      restart()
    } else if (state.activeDeviceId && state.deviceId && state.deviceId !== requestedDevice) {
      context.set('activeDeviceId', null)
    }
    changeEvent = undefined
    detect()
  }

  const observe = (element: Element) => {
    observed.add(element)
    observer?.observe(element, BORDER_BOX)
    return () => {
      observed.delete(element)
      observer?.unobserve(element)
    }
  }

  const checkPlace = () => {
    if (!root) return
    if (isRendered(root)) {
      if (waiting) start(...waiting)
    } else if (state.status !== 'idle') stop(REASONS.none)
  }

  // After the observer's callback: a render inside one makes the browser report a resize loop.
  const handleResize = () => place.start(0, checkPlace)

  const handleVisibility = () => {
    if (!root) return
    if (ownerDocument(root).hidden) {
      muted.clear()
      return
    }
    if (track?.readyState === 'ended') interrupt()
    watchMute()
    detect()
  }

  const actions: CameraCaptureActions = {
    start: () => start(REASONS.imperativeAction),
    stop: () => stop(REASONS.imperativeAction),
    capture: () => capture(REASONS.imperativeAction),
    retake: () => retake(REASONS.imperativeAction),
    confirm: () => confirm(REASONS.imperativeAction),
  }

  const dispose = () => {
    release()
    dropPhoto()
    stopDeviceListener?.()
    stopDeviceListener = undefined
    observer?.disconnect()
    observer = null
    place.clear()
    focus = null
    movedTo = null
    waiting = null
  }

  return {
    actions,
    dispose,
    attachRoot(element, watchProps) {
      root = element
      const doc = ownerDocument(element)
      const win = ownerWindow(element) as Window & typeof globalThis
      if (win.ResizeObserver) {
        observer = new win.ResizeObserver(handleResize)
        for (const each of observed) observer.observe(each, BORDER_BOX)
      }
      const stops = [
        observe(element),
        addEventListener(doc, 'visibilitychange', handleVisibility),
        addEventListener(win, 'pagehide', () => stop(REASONS.none)),
      ]
      let { actionsRef } = options
      if (actionsRef) actionsRef.current = actions
      stops.push(
        instance.watch((tracker) => {
          const next = (instance.view(tracker).options as CameraCaptureOptions).actionsRef
          if (next === actionsRef) return
          if (actionsRef) actionsRef.current = null
          actionsRef = next
          if (actionsRef) actionsRef.current = actions
        }),
      )
      const stopProps = watchProps?.(sync)
      if (stopProps) stops.push(stopProps)
      if (options.autoStart) start(REASONS.none)
      return () => {
        for (const each of stops) each()
        dispose()
        if (actionsRef) actionsRef.current = null
        root = null
        write({ status: 'idle', error: null, ready: false, facing: undefined, still: null })
      }
    },
    attachVideo(element) {
      video = element
      // Set here: a renderer may write `muted` as an attribute, which does not mute a stream.
      element.muted = true
      element.autoplay = true
      element.setAttribute('playsinline', '')
      const stops = ['loadedmetadata', 'loadeddata', 'playing', 'resize'].map((type) =>
        addEventListener(element, type as 'resize', readFrame),
      )
      connectVideo()
      return () => {
        for (const each of stops) each()
        element.srcObject = null
        if (video === element) video = null
      }
    },
    attachStatus(element) {
      status.setStatusElement(element)
      return () => status.setStatusElement(null)
    },
    attachPart(part, element, watchProps) {
      const entry = { part, element }
      parts.add(entry)
      const stops = [
        observe(element),
        // Without a `relatedTarget` the window lost the focus, as to the permission prompt.
        addEventListener(element, 'blur', ({ relatedTarget }) => {
          if (relatedTarget && movedTo === element) movedTo = null
        }),
      ]
      const stopProps = watchProps?.(settleFocus)
      if (stopProps) stops.push(stopProps)
      settleFocus()
      return () => {
        for (const each of stops) each()
        parts.delete(entry)
      }
    },
    press(part, event) {
      if (options.disabled) return
      if (part === 'start') start(REASONS.triggerPress, event)
      else if (part === 'stop') stop(REASONS.cancelPress, event)
      else if (part === 'capture') capture(REASONS.triggerPress, event)
      else if (part === 'retake') retake(REASONS.triggerPress, event)
      else if (part === 'confirm') confirm(REASONS.confirmPress, event)
    },
    selectDevice(select, event) {
      const { value } = select
      changeEvent = event
      context.change('deviceId', value, { reason: REASONS.inputChange, event })
      // Shown again until a controlled `deviceId` follows.
      if (state.deviceId !== value) select.value = getSelectedDevice(state)
    },
  }
}

type CameraCaptureRuntime = ReturnType<typeof createCameraCaptureRuntime>

// A renderer that keeps a destroyed instance (StrictMode) builds the api again.
const runtimes = new WeakMap<AnyInstance, CameraCaptureRuntime>()

const on = (flag: unknown) => (flag ? '' : undefined)

const isMirrored = (state: CameraCaptureView, options: CameraCaptureOptions) =>
  isCameraCaptureMirrored(options.mirror, state.facing)

const MIRROR = 'transform:scaleX(-1)'

const statusAttrs = {
  'data-status': (state: CameraCaptureView) => state.status,
  'data-error': (state: CameraCaptureView) => state.error ?? undefined,
}

const pictureAttrs = {
  ...statusAttrs,
  'data-mirrored': (state: CameraCaptureView, options: CameraCaptureOptions) =>
    on(isMirrored(state, options)),
  'data-facing': (state: CameraCaptureView) => state.facing ?? undefined,
}

export interface CameraCapturePartState {
  status: CameraCaptureStatus
  error: CameraCaptureError | null
}

export interface CameraCapturePictureState extends CameraCapturePartState {
  mirrored: boolean
  facing: CameraCaptureFacingMode | null
}

export interface CameraCaptureRootState extends CameraCapturePictureState {
  disabled: boolean
}

export interface CameraCaptureControlState extends CameraCapturePartState {
  disabled: boolean
}

const partState = ({ status, error }: CameraCaptureView): CameraCapturePartState => ({
  status,
  error,
})

const pictureState = (
  state: CameraCaptureView,
  options: CameraCaptureOptions,
): CameraCapturePictureState => ({
  ...partState(state),
  mirrored: isMirrored(state, options),
  facing: state.facing ?? null,
})

const labelling = {
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
}

type Labelling = { 'aria-label'?: string | undefined; 'aria-labelledby'?: string | undefined }

const labelled = (key: keyof CameraCaptureLabels) => ({
  'aria-label': (_: CameraCaptureView, options: CameraCaptureOptions, props: Labelling) =>
    props['aria-label'] ??
    (props['aria-labelledby'] == null ? getCameraCaptureLabels(options.labels)[key] : undefined),
  'aria-labelledby': (_: CameraCaptureView, __: CameraCaptureOptions, props: Labelling) =>
    props['aria-labelledby'],
})

type Part = PartContext<any, any, CameraCaptureApi>
const watcherOf = (part: Part) => part.watchProps && ((fn: () => void) => part.watchProps!(fn))
const attach = (name: CameraCapturePart | 'device') => (el: Element, part: Part) =>
  part.api.attachPart(name, el as HTMLElement, watcherOf(part))

type Trigger = 'start' | 'capture' | 'retake' | 'confirm' | 'stop'

export interface CameraCaptureTriggerProps extends Labelling {
  readonly keepMounted: boolean
  readonly nativeButton: boolean
  readonly text?: string | undefined
}

const isTriggerDisabled = (
  trigger: Trigger,
  state: CameraCaptureView,
  options: CameraCaptureOptions,
) => options.disabled || (trigger === 'capture' && !state.ready)

const pressableTrigger = (trigger: Trigger) =>
  pressable({
    slot: `${trigger}Trigger`,
    disabled: (state: CameraCaptureView, options: CameraCaptureOptions) =>
      isTriggerDisabled(trigger, state, options),
    native: (_: CameraCaptureOptions, props: CameraCaptureTriggerProps) =>
      props.nativeButton ?? true,
    focusableWhenDisabled: () => true,
  })

const triggerSlot = (trigger: Trigger) => ({
  props: {
    keepMounted: /* @__PURE__ */ opt.boolean({
      default: false,
      doc: 'Whether to keep the element in the DOM, hidden, while the button does not apply.',
    }),
    nativeButton: /* @__PURE__ */ opt.boolean({
      default: true,
      doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
    }),
    ...labelling,
    /** The text of the children outside `aria-hidden` elements, which names the button. */
    text: /* @__PURE__ */ opt.string({ internal: true }),
  },
  attrs: {
    hidden: (state: CameraCaptureView) => on(!isCameraCapturePartShown(trigger, state.status)),
    'aria-label': (
      _: CameraCaptureView,
      options: CameraCaptureOptions,
      props: CameraCaptureTriggerProps,
    ) =>
      props['aria-label'] ??
      (isClipboardTriggerNamed({
        label: undefined,
        labelledBy: props['aria-labelledby'],
        text: props.text ?? '',
      })
        ? undefined
        : getCameraCaptureLabels(options.labels)[trigger]),
    'aria-labelledby': (
      _: CameraCaptureView,
      __: CameraCaptureOptions,
      props: CameraCaptureTriggerProps,
    ) => props['aria-labelledby'],
    // Enabled, a focusable button writes no `aria-disabled` (not `"false"`).
    'aria-disabled': (state: CameraCaptureView, options: CameraCaptureOptions) =>
      isTriggerDisabled(trigger, state, options) ? 'true' : undefined,
    ...statusAttrs,
    'data-disabled': (state: CameraCaptureView, options: CameraCaptureOptions) =>
      on(isTriggerDisabled(trigger, state, options)),
  },
  present: (state: CameraCaptureView, _: CameraCaptureOptions, props: CameraCaptureTriggerProps) =>
    props.keepMounted || isCameraCapturePartShown(trigger, state.status),
  instant: true,
  press: (part: Part, event: Event) => part.api.press(trigger, event),
  bind: attach(trigger),
  state: (state: CameraCaptureView, options: CameraCaptureOptions): CameraCaptureControlState => ({
    ...partState(state),
    disabled: isTriggerDisabled(trigger, state, options),
  }),
})

/**
 * CameraCapture as a primitive: the Root is a group that holds the camera from the request to the
 * photo, and the parts come and go with its status. The camera is requested on a start, never
 * while rendering, and let go on a stop, a confirm, `disabled`, unmount, `pagehide` and when the
 * Root is no longer displayed; a stream that arrives for a request that was given up is stopped at
 * once. Focus follows only when the element that has it goes. The renderer renders the `status`
 * region as the Root's last child, and the DeviceSelect's options and the ErrorMessage's text from
 * `getCameraCaptureDevices` and `getCameraCaptureErrorText`.
 */
export const cameraCapturePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'camera-capture',
  options: cameraCaptureOptions,
  uses: [
    /* @__PURE__ */ pressableTrigger('start'),
    /* @__PURE__ */ pressableTrigger('capture'),
    /* @__PURE__ */ pressableTrigger('retake'),
    /* @__PURE__ */ pressableTrigger('confirm'),
    /* @__PURE__ */ pressableTrigger('stop'),
  ],
  state: () => ({
    status: 'idle' as CameraCaptureStatus,
    error: null as CameraCaptureError | null,
    ready: false,
    facing: undefined as CameraCaptureFacingMode | null | undefined,
    aspectRatio: undefined as string | undefined,
    devices: NO_DEVICES,
    activeDeviceId: null as string | null,
    still: null as CameraCaptureStill | null,
  }),
  api: (context): CameraCaptureApi => {
    let runtime = runtimes.get(context.instance)
    if (!runtime) {
      runtime = createCameraCaptureRuntime(context as never)
      runtimes.set(context.instance, runtime)
    }
    context.own(runtime.dispose)
    return runtime
  },
  slots: (slot) => ({
    root: slot({
      props: labelling,
      attrs: {
        role: 'group',
        ...labelled('root'),
        ...pictureAttrs,
        style: (state) =>
          state.aspectRatio ? `--camera-capture-aspect-ratio:${state.aspectRatio}` : undefined,
      },
      bind: (el, part) => part.api.attachRoot(el as HTMLElement, watcherOf(part as Part)),
      state: (state, options): CameraCaptureRootState => {
        // Read here, so the Root commits a change of them and the camera follows it.
        void [state.deviceId, options.facingMode, options.constraints, options.detector]
        return { ...pictureState(state, options), disabled: options.disabled }
      },
    }),
    video: slot({
      props: labelling,
      attrs: {
        ...labelled('video'),
        ...pictureAttrs,
        style: (state, options) => (isMirrored(state, options) ? MIRROR : undefined),
      },
      present: (state) => isCameraCapturePartShown('video', state.status),
      instant: true,
      bind: (el, part) => {
        const detach = attach('video')(el, part as Part)
        const detachVideo = part.api.attachVideo(el as HTMLVideoElement)
        return () => {
          detachVideo()
          detach()
        }
      },
      state: pictureState,
    }),
    preview: slot({
      props: {
        alt: /* @__PURE__ */ opt.string({
          doc: 'The text alternative. Defaults to `labels.preview`.',
        }),
      },
      attrs: {
        src: (state) => state.still?.url,
        alt: (_, options, props) => props.alt ?? getCameraCaptureLabels(options.labels).preview,
        ...statusAttrs,
        style: (state) => (state.still?.mirrored ? MIRROR : undefined),
      },
      present: (state) => isCameraCapturePartShown('preview', state.status),
      instant: true,
      bind: (el, part) => attach('preview')(el, part as Part),
      state: partState,
    }),
    startTrigger: slot(triggerSlot('start')),
    captureTrigger: slot(triggerSlot('capture')),
    retakeTrigger: slot(triggerSlot('retake')),
    confirmTrigger: slot(triggerSlot('confirm')),
    stopTrigger: slot(triggerSlot('stop')),
    deviceSelect: slot({
      props: labelling,
      attrs: {
        value: getSelectedDevice,
        disabled: (_, options) => on(options.disabled),
        ...labelled('device'),
        ...statusAttrs,
        'data-disabled': (_, options) => on(options.disabled),
      },
      present: (state) => state.devices.length > 1,
      instant: true,
      on: {
        change: (event, part) => part.api.selectDevice(part.el as HTMLSelectElement, event),
      },
      bind: (el, part) => attach('device')(el, part as Part),
      state: (state, options): CameraCaptureControlState => ({
        ...partState(state),
        disabled: options.disabled,
      }),
    }),
    errorMessage: slot({
      attrs: statusAttrs,
      present: (state) => isCameraCapturePartShown('error', state.status),
      instant: true,
      bind: (el, part) => attach('error')(el, part as Part),
      state: partState,
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>),
      },
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
    }),
  }),
})

/** The options of the DeviceSelect: each camera's id and name. */
export const getCameraCaptureDevices = (
  state: CameraCaptureView,
  options: CameraCaptureOptions,
): { value: string; label: string }[] => {
  const labels = getCameraCaptureLabels(options.labels)
  return state.devices.map(({ deviceId, label }, index) => ({
    value: deviceId,
    label: getCameraCaptureDeviceName(label, index, labels),
  }))
}

/** The ErrorMessage's text, which its children replace. */
export const getCameraCaptureErrorText = (
  state: CameraCaptureView,
  options: CameraCaptureOptions,
) =>
  state.error
    ? getCameraCaptureErrorLabel(state.error, getCameraCaptureLabels(options.labels))
    : undefined

/** The element each part renders as; the `status` is rendered by the Root, as its last child. */
export const cameraCaptureTags = {
  root: 'div',
  video: 'video',
  preview: 'img',
  startTrigger: 'button',
  captureTrigger: 'button',
  retakeTrigger: 'button',
  confirmTrigger: 'button',
  stopTrigger: 'button',
  deviceSelect: 'select',
  errorMessage: 'div',
  status: 'div',
} as const

const STATUS_ATTRIBUTES = {
  'data-status': 'The status: `idle`, `starting`, `live`, `captured` or `error`.',
  'data-error':
    'The error, in `error`: `unsupported`, `insecure-context`, `not-allowed`, `not-found`,\n`in-use`, `interrupted` or `failed`.',
}

const PICTURE_ATTRIBUTES = {
  ...STATUS_ATTRIBUTES,
  'data-mirrored': 'Present while the live picture is mirrored.',
  'data-facing': 'The side the camera faces, `user` or `environment`, when it says.',
}

const CONTROL_ATTRIBUTES = {
  ...STATUS_ATTRIBUTES,
  'data-disabled': 'Present while the control cannot be used.',
}

const LABELLING = ['aria-label', 'aria-labelledby']

const triggerDocs = (slot: string, name: string, description: string) => ({
  slot,
  export: `CameraCapture${name}`,
  description: `${description}\nRenders a \`<button>\` element.`,
  attributes: CONTROL_ATTRIBUTES,
  accepted: LABELLING,
})

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const cameraCaptureSamples = {
  deviceId: [null, 'front'],
}

const createCameraCaptureDocs = () => ({
  component: 'CameraCapture',
  source: 'packages/ui-dom/src/camera-capture.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'CameraCaptureRoot',
      description:
        'Groups the parts and holds the camera from the request to the photo.\nRenders a `<div>` element, with the status region as its last child.',
      options: true,
      props: {
        deviceId: { type: 'string | null' },
        defaultDeviceId: {
          type: 'string | null',
          default: 'null',
          description: 'The chosen camera when the component is initially rendered.',
        },
        onDeviceIdChange: {
          type: '((deviceId: string | null, eventDetails: CameraCaptureRootDeviceIdChangeEventDetails) => void)',
          description: 'Event handler called when another camera is chosen.',
        },
        constraints: {
          type: 'MediaTrackConstraints',
          default: '{ width: { ideal: 1920 }, height: { ideal: 1080 } }',
        },
        mirror: { type: "boolean | 'auto'" },
        onCapture: {
          type: '((file: File, eventDetails: CameraCaptureCaptureEventDetails) => void)',
        },
        onStatusChange: {
          type: '((status: CameraCaptureStatus, eventDetails: CameraCaptureStatusChangeEventDetails) => void)',
        },
        onError: { type: '((error: CameraCaptureError, cause: unknown) => void)' },
        detector: { type: 'CameraCaptureDetector' },
        onDetect: { type: '((codes: CameraCaptureCode[]) => void)' },
        labels: { type: 'Partial<CameraCaptureLabels>' },
        actionsRef: { type: 'React.RefObject<CameraCaptureActions | null>' },
      },
      attributes: PICTURE_ATTRIBUTES,
      accepted: LABELLING,
      cssVariables: {
        '--camera-capture-aspect-ratio': {
          description:
            "The camera's aspect ratio, such as `1920 / 1080`. Not set before the first frame.",
          type: 'string',
        },
      },
    },
    Video: {
      slot: 'video',
      export: 'CameraCaptureVideo',
      description:
        'The live picture. Rendered while the camera starts and runs.\nRenders a `<video>` element.',
      attributes: PICTURE_ATTRIBUTES,
      accepted: LABELLING,
    },
    Preview: {
      slot: 'preview',
      export: 'CameraCapturePreview',
      description:
        'The photo that was taken, as the live picture looked. Rendered until it is confirmed or\nretaken.\nRenders an `<img>` element.',
      attributes: STATUS_ATTRIBUTES,
    },
    StartTrigger: triggerDocs(
      'startTrigger',
      'StartTrigger',
      'Requests the camera, and again after an error.',
    ),
    CaptureTrigger: triggerDocs(
      'captureTrigger',
      'CaptureTrigger',
      'Takes a photo of the live picture.',
    ),
    RetakeTrigger: triggerDocs(
      'retakeTrigger',
      'RetakeTrigger',
      'Drops the photo and shows the live picture again.',
    ),
    ConfirmTrigger: triggerDocs(
      'confirmTrigger',
      'ConfirmTrigger',
      'Hands the photo to `onCapture` and turns the camera off.',
    ),
    StopTrigger: triggerDocs(
      'stopTrigger',
      'StopTrigger',
      'Turns the camera off, also while it is being requested.',
    ),
    DeviceSelect: {
      slot: 'deviceSelect',
      export: 'CameraCaptureDeviceSelect',
      description:
        'Chooses the camera. Rendered once the camera has run and there is more than one.\nRenders a `<select>` element with an `<option>` per camera.',
      attributes: CONTROL_ATTRIBUTES,
      accepted: LABELLING,
    },
    ErrorMessage: {
      slot: 'errorMessage',
      export: 'CameraCaptureErrorMessage',
      description:
        'Says why the camera cannot be used and what to do. Its children replace the text.\nRendered after an error.\nRenders a `<div>` element.',
      attributes: STATUS_ATTRIBUTES,
    },
  },
})

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const cameraCaptureDocs = /* @__PURE__ */ createCameraCaptureDocs()

export const cameraCaptureTree: PartTree = {
  component: 'CameraCapture',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Video' },
      { part: 'Preview' },
      { part: 'ErrorMessage' },
      { part: 'StartTrigger', bind: { keepMounted: 'keepMounted' }, children: ['Start camera'] },
      { part: 'CaptureTrigger', bind: { keepMounted: 'keepMounted' }, children: ['Take photo'] },
      { part: 'RetakeTrigger', bind: { keepMounted: 'keepMounted' }, children: ['Retake'] },
      { part: 'ConfirmTrigger', bind: { keepMounted: 'keepMounted' }, children: ['Use photo'] },
      { part: 'StopTrigger', bind: { keepMounted: 'keepMounted' }, children: ['Stop'] },
      { part: 'DeviceSelect' },
    ],
  },
}
