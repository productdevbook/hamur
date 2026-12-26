import {
  IMAGE_CROPPER_MISSING_ALT_WARNING,
  REASONS,
  clampImageCropperCrop,
  clampImageCropperZoom,
  getImageCropperZoomRange,
  createChangeEventDetails,
  createGenericEventDetails,
  createImageCropperChangeDetails,
  getImageCropperDetails,
  getImageCropperDuplicateHandleWarning,
  getImageCropperFixedCrop,
  getImageCropperInitialCrop,
  getImageCropperKeyAction,
  getImageCropperModel,
  getImageCropperPropWarnings,
  getImageCropperSourceMap,
  getImageCropperStatusMessage,
  getImageCropperStep,
  getImageCropperZoomedCrop,
  getImageCropperZoomedPan,
  isImageCropperEdge,
  isImageCropperStatusReason,
  isSameImageCropperCrop,
  moveImageCropperCrop,
  placeImageCropperCrop,
  resizeImageCropperCrop,
  roundImageCropperCrop,
  toNativeEvent,
  transformImageCropperCrop,
  getImageCropperImagePoint,
  clampImageCropperPan,
  createFieldFocusTracker,
  getImageCropperAreaProps,
  getImageCropperAreaState,
  getImageCropperFormValue,
  getImageCropperGridProps,
  getImageCropperGridState,
  getImageCropperHandleProps,
  getImageCropperHandleState,
  getImageCropperImageProps,
  getImageCropperImageState,
  getImageCropperInstructionsProps,
  getImageCropperLabels,
  getImageCropperRootState,
  getImageCropperViewportProps,
  getImageCropperViewportState,
  getLiveRegionProps,
  styleToString,
  visuallyHiddenInput,
} from '@hamur/ui-core'
import type {
  ImageCropperAspectRatio,
  ImageCropperChangeEventDetails,
  ImageCropperChangeReason,
  ImageCropperCrop,
  ImageCropperDetails,
  ImageCropperEdgePosition,
  ImageCropperFlip,
  ImageCropperHandlePosition,
  ImageCropperLabels,
  ImageCropperModel,
  ImageCropperModelOptions,
  ImageCropperPoint,
  ImageCropperShape,
  ImageCropperSize,
  ImageCropperState,
  ImageCropperStatusCause,
  ImageCropperView,
  ImageCropperWheelZoom,
  ImageLoadingStatus,
  Props,
} from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { warn } from '@hamur/ui-utils/warn'
import {
  FIELD_STATE,
  defineOptions,
  definePrimitive,
  names as declaredNames,
  opt,
  ref,
} from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  AttrNames,
  Context,
  FieldState,
  ResolvedOptions,
  PartTree,
} from '@hamur/ui-core/primitive/index'
import { FormReset } from './form-reset'
import { LiveStatus } from './live-status'
import { matchesFocusVisible } from './popups/element'
import { Timeout } from './popups/timeout'
import { fieldStateOf } from './primitive/fieldControl'
import type { FieldLike } from './primitive/fieldControl'
import type { GroupFieldInput } from './primitive/groupField'

/**
 * The DOM glue of Image Cropper, on core's `image-cropper` decisions: the image and its object
 * URL, the measuring, the pointer, wheel and pinch gestures, the keys, the commit timers, the
 * Status, the form reset and the actions. The adapters render the parts from `getSnapshot()`
 * through core's props and hand the Area's keys to `handleKeyDown`.
 */

export type ImageCropperCommitEventDetails = {
  reason: ImageCropperChangeReason
  event: Event
} & ImageCropperDetails

export interface ImageCropperGenericChangeEventDetails {
  reason: ImageCropperChangeReason
  event: any
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
  trigger: Element | undefined
  /** Whether the component changed what the application asked for. */
  corrected: boolean
}

export interface ImageCropperControllerParams {
  /** `undefined` when uncontrolled. */
  value: ImageCropperCrop | null | undefined
  defaultValue: ImageCropperCrop | null
  zoom: number | undefined
  defaultZoom: number
  rotation: number | undefined
  defaultRotation: number
  flip: ImageCropperFlip | undefined
  defaultFlip: ImageCropperFlip
  src: string | Blob | undefined
  fixedArea: boolean
  aspectRatio: ImageCropperAspectRatio | undefined
  shape: ImageCropperShape
  minWidth: number
  minHeight: number
  maxWidth: number
  maxHeight: number
  restrictToImage: boolean
  initialCoverage: number
  minZoom: number
  maxZoom: number
  zoomStep: number
  step: number
  largeStep: number
  wheelZoom: ImageCropperWheelZoom
  pinchZoom: boolean
  disabled: boolean
  readOnly: boolean
  labels: ImageCropperLabels
  locale: Intl.LocalesArgument | undefined
  onValueChange?:
    | ((value: ImageCropperCrop | null, details: ImageCropperChangeEventDetails) => void)
    | undefined
  onValueCommitted?:
    | ((value: ImageCropperCrop | null, details: ImageCropperCommitEventDetails) => void)
    | undefined
  onZoomChange?:
    | ((zoom: number, details: ImageCropperGenericChangeEventDetails) => void)
    | undefined
  onRotationChange?:
    | ((rotation: number, details: ImageCropperGenericChangeEventDetails) => void)
    | undefined
  onFlipChange?:
    | ((flip: ImageCropperFlip, details: ImageCropperGenericChangeEventDetails) => void)
    | undefined
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
}

export interface ImageCropperSnapshot {
  model: ImageCropperModel
  /** The Image's `src`: the string, or the Blob's object URL once created. */
  src: string | undefined
}

/** The parts of a `keydown` or `keyup` the controller reads; native or a framework's wrapper. */
export interface ImageCropperKeyboardEvent {
  key: string
  shiftKey: boolean
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
  target: EventTarget | null
  currentTarget: EventTarget | null
  nativeEvent?: Event | undefined
  preventDefault(): void
}

export interface ImageCropperOutputOptions {
  type?: string | undefined
  quality?: number | undefined
  background?: string | undefined
  maxWidth?: number | undefined
  maxHeight?: number | undefined
  maxArea?: number | undefined
  signal?: AbortSignal | undefined
}

export interface ImageCropperActions {
  setValue(crop: ImageCropperCrop): void
  reset(): void
  toBlob(options?: ImageCropperOutputOptions): Promise<Blob>
  toCanvas(canvas: HTMLCanvasElement, options?: ImageCropperOutputOptions): Promise<void>
  getDetails(): ImageCropperDetails | null
}

type Part = 'area' | ImageCropperEdgePosition

interface Proposal {
  crop?: ImageCropperCrop | null
  zoom?: number
  rotation?: number
  flip?: ImageCropperFlip
  pan?: ImageCropperPoint
}

interface Snapshot {
  crop: ImageCropperCrop | null
  zoom: number
  pan: ImageCropperPoint
}

interface Gesture {
  kind: 'move' | 'resize' | 'pan' | 'place' | 'pinch'
  pointerId: number
  element: Element
  start: ImageCropperPoint
  startState: Snapshot
  handle: ImageCropperHandlePosition | null
  ratio: number | undefined
  view: ImageCropperView
  moved: boolean
  changed: boolean
}

interface Pinch {
  startState: Snapshot
  distance: number
  midpoint: ImageCropperPoint
  view: ImageCropperView
  zoom: number
  changed: boolean
}

const COMMIT_DELAY = 300
const STATUS_DELAY = 500
const CLICK_DISTANCE = 4

export const IMAGE_CROPPER_NOT_LOADED_ERROR =
  'Base UI: ImageCropper cannot export before its image has loaded. There is no image to draw ' +
  "yet. Call it after onLoadingStatusChange reports 'loaded'."

function samePoint(a: ImageCropperPoint, b: ImageCropperPoint) {
  return a.x === b.x && a.y === b.y
}

/** The edges rounded as the value is, without the clamp: what the application gave. */
function roundGiven(crop: ImageCropperCrop | null) {
  return crop ? roundImageCropperCrop(crop, { width: Infinity, height: Infinity }) : null
}

function copyCrop(crop: ImageCropperCrop | null | undefined): ImageCropperCrop | null {
  return crop ? { x: crop.x, y: crop.y, width: crop.width, height: crop.height } : null
}

function getModelOptions(params: ImageCropperControllerParams): ImageCropperModelOptions {
  return {
    fixedArea: params.fixedArea,
    aspectRatio: params.aspectRatio,
    shape: params.shape,
    minWidth: params.minWidth,
    minHeight: params.minHeight,
    maxWidth: params.maxWidth,
    maxHeight: params.maxHeight,
    restrictToImage: params.restrictToImage,
    initialCoverage: params.initialCoverage,
    minZoom: params.minZoom,
    maxZoom: params.maxZoom,
    step: params.step,
    largeStep: params.largeStep,
    pinchZoom: params.pinchZoom,
    disabled: params.disabled,
    readOnly: params.readOnly,
  }
}

function sameOptions(a: ImageCropperModelOptions, b: ImageCropperModelOptions) {
  return (Object.keys(a) as (keyof ImageCropperModelOptions)[]).every((key) => {
    const left = a[key]
    const right = b[key]
    if (typeof left === 'object' && typeof right === 'object' && left && right) {
      return left.min === right.min && left.max === right.max
    }
    return left === right
  })
}

/**
 * Holds one Image Cropper: its state (the float crop, the zoom, the pan, the transform and the
 * image), the elements and every listener on one `AbortController`, renewed when an element
 * changes.
 */
export class ImageCropperController {
  private viewport: HTMLElement | null = null
  private image: HTMLImageElement | null = null
  private area: HTMLElement | null = null
  private input: HTMLInputElement | null = null
  private readonly formReset = new FormReset((event) => this.handleReset(event))
  private handles = new Map<ImageCropperHandlePosition, HTMLElement>()
  private boundHandles = new Map<HTMLElement, ImageCropperHandlePosition>()
  private listeners: AbortController | null = null
  private gestureListeners: AbortController | null = null
  private resizeObserver: ResizeObserver | null = null
  private connected = false

  private state: ImageCropperState
  private options: ImageCropperModelOptions
  private snapshot: ImageCropperSnapshot
  private subscribers = new Set<() => void>()

  private source: string | Blob | undefined
  private objectUrl: string | undefined
  private shownSrc: string | undefined
  private imageChanged = false
  private initialDone = false
  private initialRequested = false

  private pending: {
    crop?: ImageCropperCrop
    value?: ImageCropperCrop
    zoom?: number
    rotation?: number
    flip?: ImageCropperFlip
  } = {}
  private lastCorrection = ''
  private lastZoomCorrection = ''

  private gesture: Gesture | null = null
  private pinch: Pinch | null = null
  private pointers = new Map<number, ImageCropperPoint>()
  /** Whether the controller is moving focus for a press, so the focus is not keyboard focus. */
  focusingOnPress = false
  private safariGesture: { zoom: number; view: ImageCropperView; point: ImageCropperPoint } | null =
    null

  private keyCommitPending = false
  private keyCommitEvent: Event | undefined
  private keyTimeout = new Timeout()
  private wheelTimeout = new Timeout()
  private wheelChanged = false
  private wheelReason: ImageCropperChangeReason = REASONS.wheel
  private statusTimeout = new Timeout()
  private loadingTimeout = new Timeout()
  private statusCause: ImageCropperStatusCause | null = null
  private liveStatus = new LiveStatus()

  constructor(private getParams: () => ImageCropperControllerParams) {
    const params = getParams()
    this.options = getModelOptions(params)
    this.source = params.src
    this.shownSrc = typeof params.src === 'string' ? params.src : undefined
    this.state = {
      imageSize: null,
      viewport: null,
      crop: copyCrop(params.value !== undefined ? params.value : params.defaultValue),
      zoom: clampImageCropperZoom(
        params.zoom ?? params.defaultZoom,
        getImageCropperZoomRange({
          minZoom: params.minZoom,
          maxZoom: params.maxZoom,
          fixedArea: false,
          fixedSize: null,
          constraints: null,
          minWidth: params.minWidth,
          minHeight: params.minHeight,
        }),
      ),
      rotation: params.rotation ?? params.defaultRotation,
      flip: params.flip ?? params.defaultFlip,
      pan: { x: 0, y: 0 },
      loadingStatus: 'idle',
      gesture: null,
      gestureHandle: null,
    }
    this.snapshot = {
      model: getImageCropperModel(this.state, this.options),
      src: this.shownSrc,
    }
  }

  // -------------------------------------------------------------------------------------------
  // Snapshot
  // -------------------------------------------------------------------------------------------

  subscribe = (listener: () => void) => {
    this.subscribers.add(listener)
    return () => {
      this.subscribers.delete(listener)
    }
  }

  getSnapshot = (): ImageCropperSnapshot => this.snapshot

  private get model() {
    return this.snapshot.model
  }

  private rebuild() {
    this.snapshot = {
      model: getImageCropperModel(this.state, this.options),
      src: this.shownSrc,
    }
    this.subscribers.forEach((listener) => listener())
  }

  private setState(partial: Partial<ImageCropperState>) {
    this.state = { ...this.state, ...partial }
    this.rebuild()
  }

  // -------------------------------------------------------------------------------------------
  // Elements and listeners
  // -------------------------------------------------------------------------------------------

  /** Attaches the listeners and starts loading. Call on mount; `dispose()` undoes it. */
  connect() {
    if (this.connected) {
      return
    }
    this.connected = true
    this.warnProps()
    this.applySource(this.getParams().src)
    if (this.shownSrc && this.state.loadingStatus === 'idle') {
      this.setLoadingStatus('loading')
    } else if (this.state.loadingStatus === 'loading') {
      this.startLoadingTimeout()
    }
    this.bind()
    this.checkImage()
    this.measure()
  }

  setViewportElement(element: HTMLElement | null) {
    if (element === this.viewport) {
      return
    }
    this.viewport = element
    if (this.connected) {
      this.bind()
      this.measure()
    }
  }

  setImageElement(element: HTMLImageElement | null) {
    if (element === this.image) {
      return
    }
    this.image = element
    if (this.connected) {
      this.bind()
      this.checkImage()
    }
  }

  setAreaElement(element: HTMLElement | null) {
    this.area = element
  }

  setHandleElement(position: ImageCropperHandlePosition, element: HTMLElement | null) {
    if (element === null) {
      return
    }
    this.boundHandles.set(element, position)
    this.handles.set(position, element)
    this.warnDuplicateHandles()
  }

  removeHandleElement(position: ImageCropperHandlePosition, element: HTMLElement | null) {
    if (element && this.boundHandles.get(element) === position) {
      this.boundHandles.delete(element)
    }
    if (this.handles.get(position) === element) {
      this.handles.delete(position)
    }
  }

  /**
   * Two Handles at one position count only once both are in the document: a renderer may bind a
   * Handle while its Area is still out of it (Angular), so `update()` counts again.
   */
  private warnDuplicateHandles() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    const seen = new Set<ImageCropperHandlePosition>()
    for (const [element, position] of this.boundHandles) {
      if (!element.isConnected) {
        continue
      }
      if (seen.has(position)) {
        warn(getImageCropperDuplicateHandleWarning(position))
      }
      seen.add(position)
    }
  }

  setStatusElement(element: HTMLElement | null) {
    this.liveStatus.setStatusElement(element)
  }

  setInputElement(element: HTMLInputElement | null) {
    if (element === this.input) {
      return
    }
    this.input = element
    if (this.connected) {
      this.formReset.sync(element)
    }
  }

  /** The Status's props: polite, atomic, visually hidden. */
  getStatusProps(): Props {
    return this.liveStatus.getStatusProps()
  }

  private bind() {
    this.listeners?.abort()
    this.listeners = null
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    const { viewport, image } = this
    if (!this.connected) {
      return
    }
    const listeners = new AbortController()
    const { signal } = listeners
    this.listeners = listeners
    if (viewport) {
      viewport.addEventListener('pointerdown', this.handlePointerDown, { signal })
      viewport.addEventListener('wheel', this.handleWheel, { signal, passive: false })
      viewport.addEventListener('gesturestart', this.handleGestureStart, { signal })
      viewport.addEventListener('gesturechange', this.handleGestureChange, { signal })
      viewport.addEventListener('gestureend', this.handleGestureEnd, { signal })
      viewport.addEventListener('focusout', this.handleFocusOut, { signal })
      const Observer = ownerWindow(viewport).ResizeObserver
      if (typeof Observer === 'function') {
        if (!this.resizeObserver) {
          this.resizeObserver = new Observer(() => this.measure())
        }
        this.resizeObserver.observe(viewport)
      }
    }
    if (image) {
      image.addEventListener('load', this.handleLoad, { signal })
      image.addEventListener('error', this.handleError, { signal })
      image.addEventListener('dragstart', this.preventDefault, { signal })
    }
    this.formReset.sync(this.input)
  }

  private preventDefault = (event: Event) => {
    event.preventDefault()
  }

  // -------------------------------------------------------------------------------------------
  // The image
  // -------------------------------------------------------------------------------------------

  private applySource(src: string | Blob | undefined) {
    const changed = src !== this.source
    const hadImage = this.state.imageSize !== null || this.state.loadingStatus !== 'idle'
    this.source = src
    if (this.objectUrl && (changed || !this.connected)) {
      URL.revokeObjectURL(this.objectUrl)
      this.objectUrl = undefined
    }
    if (typeof src === 'string') {
      this.shownSrc = src
    } else if (src) {
      if (!this.objectUrl && this.connected) {
        this.objectUrl = URL.createObjectURL(src)
      }
      this.shownSrc = this.objectUrl
    } else {
      this.shownSrc = undefined
    }
    if (!changed) {
      if (this.snapshot.src !== this.shownSrc) {
        this.rebuild()
      }
      return
    }
    if (hadImage) {
      this.imageChanged = true
      this.initialDone = false
      this.initialRequested = false
    }
    this.setLoadingStatus(this.shownSrc ? 'loading' : 'idle', { imageSize: null })
  }

  private setLoadingStatus(status: ImageLoadingStatus, partial: Partial<ImageCropperState> = {}) {
    const previous = this.state.loadingStatus
    this.setState({ ...partial, loadingStatus: status })
    if (status === previous) {
      return
    }
    this.getParams().onLoadingStatusChange?.(status)
    this.loadingTimeout.clear()
    if (status === 'loading') {
      this.startLoadingTimeout()
    } else if (status === 'error') {
      this.statusTimeout.clear()
      this.liveStatus.announce(this.getParams().labels.imageError)
    }
  }

  private startLoadingTimeout() {
    this.loadingTimeout.start(STATUS_DELAY, () => {
      if (this.state.loadingStatus === 'loading') {
        this.liveStatus.announce(this.getParams().labels.imageLoading)
      }
    })
  }

  /** An image already loaded (cached, or loaded before hydration) has no `load` to wait for. */
  private checkImage() {
    const { image } = this
    if (!image) {
      return
    }
    if (process.env.NODE_ENV !== 'production' && !image.hasAttribute('alt')) {
      warn(IMAGE_CROPPER_MISSING_ALT_WARNING)
    }
    if (image.getAttribute('src') && image.complete) {
      if (image.naturalWidth > 0) {
        this.handleLoad()
      } else if (this.shownSrc) {
        this.handleError()
      }
    }
  }

  private handleLoad = () => {
    const { image } = this
    if (!image || !this.shownSrc) {
      return
    }
    const width = image.naturalWidth
    const height = image.naturalHeight
    if (!(width > 0) || !(height > 0)) {
      this.handleError()
      return
    }
    const size = this.state.imageSize
    if (
      size &&
      size.width === width &&
      size.height === height &&
      this.state.loadingStatus === 'loaded'
    ) {
      return
    }
    this.setLoadingStatus('loaded', { imageSize: { width, height } })
    this.settle()
  }

  private handleError = () => {
    if (!this.shownSrc) {
      return
    }
    this.setLoadingStatus('error', { imageSize: null })
  }

  // -------------------------------------------------------------------------------------------
  // Measuring
  // -------------------------------------------------------------------------------------------

  /** Reads the Viewport's content box (not the observer's entry, so a test can drive it). */
  measure = () => {
    const { viewport } = this
    if (!this.connected || !viewport) {
      return
    }
    const style = ownerWindow(viewport).getComputedStyle(viewport)
    const left = parseFloat(style.paddingLeft) || 0
    const right = parseFloat(style.paddingRight) || 0
    const top = parseFloat(style.paddingTop) || 0
    const bottom = parseFloat(style.paddingBottom) || 0
    const box = {
      width: Math.max(0, viewport.clientWidth - left - right),
      height: Math.max(0, viewport.clientHeight - top - bottom),
      left,
      top,
    }
    const current = this.state.viewport
    if (
      current &&
      current.width === box.width &&
      current.height === box.height &&
      current.left === box.left &&
      current.top === box.top
    ) {
      return
    }
    const resized = current !== null && current.width > 0 && current.height > 0
    this.setState({ viewport: box })
    if (resized && this.initialDone) {
      this.applyFloor()
    }
    this.settle()
  }

  /** On a container resize, the screen floor may force a larger crop (free mode). */
  private applyFloor() {
    const { crop } = this.state
    const { constraints } = this.model
    if (!crop || !constraints || this.options.fixedArea) {
      return
    }
    if (crop.width >= constraints.minWidth - 1e-9 && crop.height >= constraints.minHeight - 1e-9) {
      return
    }
    const next = clampImageCropperCrop(crop, constraints)
    this.request({ crop: next }, REASONS.containerResize)
  }

  /** Once the image and the Viewport are measured: the initial crop or the clamp of a given one. */
  private settle() {
    if (!this.model.ready || this.initialDone) {
      return
    }
    this.initialDone = true
    const params = this.getParams()
    let reason: ImageCropperChangeReason = REASONS.initial
    if (this.imageChanged) {
      this.imageChanged = false
      reason = REASONS.imageChange
      this.request(
        {
          rotation: params.rotation === undefined ? params.defaultRotation : undefined,
          flip: params.flip === undefined ? params.defaultFlip : undefined,
          zoom: params.zoom === undefined ? params.defaultZoom : undefined,
          pan: { x: 0, y: 0 },
        },
        reason,
      )
      if (params.value === undefined) {
        this.setState({ crop: null })
      }
    }
    const { crop } = this.state
    if (!crop) {
      this.requestInitial(reason)
      return
    }
    const next = this.normalizeCrop(crop, { deriveZoom: true })
    if (!this.requestZoom(next.zoom, reason)) {
      return
    }
    if (isSameImageCropperCrop(this.round(next.crop), roundGiven(crop))) {
      this.setState({ crop: next.crop })
      return
    }
    this.request({ crop: next.crop }, reason, undefined, { corrected: true })
  }

  private requestInitial(reason: ImageCropperChangeReason) {
    if (this.initialRequested) {
      return
    }
    const crop = this.getInitialCrop(this.state)
    if (!crop) {
      return
    }
    this.initialRequested = true
    this.request({ crop }, reason)
  }

  private getInitialCrop(state: ImageCropperState): ImageCropperCrop | null {
    const model = getImageCropperModel(state, this.options)
    const { baseConstraints, fixedSize } = model
    if (!state.imageSize || !baseConstraints) {
      return null
    }
    if (this.options.fixedArea && fixedSize) {
      const zoom = clampImageCropperZoom(state.zoom, model.zoomRange)
      const { outputSize } = baseConstraints
      return getImageCropperFixedCrop(
        {
          x: outputSize.width / 2,
          y: outputSize.height / 2,
          width: 0,
          height: 0,
        },
        zoom,
        fixedSize,
        baseConstraints,
      )
    }
    return getImageCropperInitialCrop({
      imageSize: state.imageSize,
      rotation: state.rotation,
      constraints: baseConstraints,
      initialCoverage: this.options.initialCoverage,
    })
  }

  // -------------------------------------------------------------------------------------------
  // The props
  // -------------------------------------------------------------------------------------------

  /** Applies the application's props after a render, without reporting them back. */
  update() {
    const params = this.getParams()
    const gesture = this.gesture
    if (
      gesture &&
      (params.disabled ||
        (params.readOnly &&
          (params.fixedArea || gesture.kind === 'move' || gesture.kind === 'resize')))
    ) {
      this.pointers.clear()
      this.endGesture(false)
      this.restore(gesture.startState, REASONS.none)
    }
    this.warnDuplicateHandles()
    if (this.connected) {
      this.formReset.sync(this.input)
    }
    if (
      params.src !== this.source ||
      (this.connected && params.src instanceof Blob && !this.objectUrl)
    ) {
      this.applySource(params.src)
    }
    const options = getModelOptions(params)
    const optionsChanged = !sameOptions(options, this.options)
    if (optionsChanged) {
      this.warnProps()
      this.options = options
      this.rebuild()
    }

    const previous = this.state
    let transformChanged = false
    let statusCause: ImageCropperStatusCause | null = null
    let next: ImageCropperState = previous

    if (params.rotation !== undefined && params.rotation !== previous.rotation) {
      const echo = this.pending.rotation === params.rotation
      delete this.pending.rotation
      next = { ...next, rotation: params.rotation }
      if (!echo) {
        transformChanged = true
        statusCause = 'rotation'
      }
    }
    if (params.flip !== undefined && params.flip !== previous.flip) {
      const echo = this.pending.flip === params.flip
      delete this.pending.flip
      next = { ...next, flip: params.flip }
      if (!echo) {
        transformChanged = true
        statusCause = 'flip'
      }
    }
    let zoomByProp = false
    const propZoom =
      params.zoom === undefined
        ? undefined
        : clampImageCropperZoom(params.zoom, this.model.zoomRange)
    if (propZoom !== undefined && propZoom !== previous.zoom) {
      const echo = this.pending.zoom === params.zoom
      delete this.pending.zoom
      next = { ...next, zoom: propZoom }
      if (!echo) {
        zoomByProp = true
        statusCause = 'zoom'
      }
    }
    if (propZoom !== undefined && propZoom !== params.zoom) {
      this.reportZoomCorrection(params.zoom!, propZoom)
    }
    let valueByProp = false
    if (params.value !== undefined) {
      const current = roundGiven(previous.crop)
      if (!isSameImageCropperCrop(params.value, current)) {
        if (this.pending.value && isSameImageCropperCrop(params.value, this.pending.value)) {
          next = { ...next, crop: copyCrop(this.pending.crop) }
        } else {
          next = { ...next, crop: copyCrop(params.value) }
          valueByProp = true
          statusCause = statusCause ?? 'value'
        }
        delete this.pending.value
        delete this.pending.crop
        if (params.value !== null) {
          this.initialRequested = false
        }
      }
    }
    let candidate = next.crop
    if (transformChanged && previous.crop && previous.imageSize && !valueByProp) {
      candidate = transformImageCropperCrop(previous.crop, previous.imageSize, previous, next)
    }
    if (next !== previous) {
      this.state = next
      this.rebuild()
    }

    if (statusCause) {
      this.scheduleStatus(statusCause, REASONS.none)
    }

    if (!this.model.ready || !this.initialDone) {
      return
    }
    if (candidate === null) {
      this.requestInitial(REASONS.initial)
      return
    }
    if (transformChanged || zoomByProp || valueByProp || optionsChanged) {
      this.reconcile(candidate, { transformChanged, zoomByProp, valueByProp, params })
    }
  }

  private reportZoomCorrection(given: number, zoom: number) {
    const key = JSON.stringify([given, zoom])
    if (key === this.lastZoomCorrection) {
      return
    }
    this.lastZoomCorrection = key
    this.getParams().onZoomChange?.(zoom, this.genericDetails(REASONS.none, undefined, true))
  }

  /**
   * Brings the state inside the constraints after the props moved it, and reports what that
   * changed: a correction of a prop the application set, or a change of another piece of state.
   */
  private reconcile(
    crop: ImageCropperCrop,
    options: {
      transformChanged: boolean
      zoomByProp: boolean
      valueByProp: boolean
      params: ImageCropperControllerParams
    },
  ) {
    const { params } = options
    const fixed = this.options.fixedArea
    const deriveZoom = fixed && options.valueByProp && !options.zoomByProp
    const normalized = this.normalizeCrop(crop, { deriveZoom })
    const zoom = normalized.zoom
    const zoomChanged = zoom !== this.state.zoom
    const pan = clampImageCropperPan(
      this.state.pan,
      this.state.viewport!,
      this.model.outputSize!,
      zoom,
    )
    if (zoomChanged) {
      const corrected = options.zoomByProp && params.zoom !== undefined
      if (!this.requestZoom(zoom, REASONS.none, undefined, corrected)) {
        return
      }
    }
    if (!samePoint(pan, this.state.pan)) {
      this.setState({ pan })
    }
    const nextValue = this.round(normalized.crop)
    const reportedValue = params.value !== undefined ? params.value : roundGiven(this.state.crop)
    if (isSameImageCropperCrop(nextValue, reportedValue)) {
      if (!isSameImageCropperCrop(normalized.crop, crop)) {
        this.setState({ crop: normalized.crop })
      }
      return
    }
    const reason = options.transformChanged ? REASONS.transformChange : REASONS.none
    const corrected = options.valueByProp && !options.transformChanged
    if (params.value !== undefined) {
      const key = JSON.stringify([params.value, nextValue])
      if (key === this.lastCorrection) {
        return
      }
      this.lastCorrection = key
    }
    this.request({ crop: normalized.crop }, reason, undefined, { corrected })
  }

  /** The crop in the constraints; in `fixedArea` sized by the zoom (or the zoom by the crop). */
  private normalizeCrop(
    crop: ImageCropperCrop,
    options: { deriveZoom?: boolean; zoom?: number } = {},
  ): { crop: ImageCropperCrop; zoom: number } {
    const model = this.model
    const { baseConstraints, fixedSize, zoomRange } = model
    if (!baseConstraints) {
      return { crop, zoom: this.state.zoom }
    }
    if (this.options.fixedArea && fixedSize) {
      let zoom = options.zoom ?? this.state.zoom
      if (options.deriveZoom && crop.width > 0) {
        zoom = fixedSize.width / crop.width
      }
      zoom = clampImageCropperZoom(zoom, zoomRange)
      return { crop: getImageCropperFixedCrop(crop, zoom, fixedSize, baseConstraints), zoom }
    }
    return {
      crop: clampImageCropperCrop(crop, baseConstraints),
      zoom: clampImageCropperZoom(options.zoom ?? this.state.zoom, zoomRange),
    }
  }

  private warnProps() {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    getImageCropperPropWarnings(this.getParams()).forEach((message) => warn(message))
  }

  // -------------------------------------------------------------------------------------------
  // Requests
  // -------------------------------------------------------------------------------------------

  private round(crop: ImageCropperCrop | null | undefined) {
    if (!crop) {
      return null
    }
    return roundImageCropperCrop(
      crop,
      this.model.outputSize ?? { width: Infinity, height: Infinity },
      this.model.baseConstraints ?? undefined,
    )
  }

  private genericDetails(
    reason: ImageCropperChangeReason,
    event?: Event | undefined,
    corrected = false,
  ): ImageCropperGenericChangeEventDetails {
    return createChangeEventDetails(reason, event, undefined, {
      corrected,
    }) as ImageCropperGenericChangeEventDetails
  }

  private requestZoom(
    zoom: number,
    reason: ImageCropperChangeReason,
    event?: Event | undefined,
    corrected = false,
  ) {
    if (zoom === this.state.zoom) {
      return true
    }
    const params = this.getParams()
    const details = this.genericDetails(reason, event, corrected)
    params.onZoomChange?.(zoom, details)
    if (details.isCanceled) {
      return false
    }
    if (!corrected) {
      this.scheduleStatus('zoom', reason)
    }
    if (params.zoom !== undefined && !corrected) {
      this.pending.zoom = zoom
      return true
    }
    this.setState({ zoom })
    return true
  }

  /**
   * Reports a change and applies what is uncontrolled. A controlled piece waits for its prop; the
   * float crop is kept for the value the application sets. Returns whether nothing was canceled.
   */
  private request(
    proposal: Proposal,
    reason: ImageCropperChangeReason,
    event?: Event | undefined,
    options: { corrected?: boolean; trigger?: Element | undefined } = {},
  ) {
    const params = this.getParams()
    const corrected = options.corrected ?? false
    if (proposal.rotation !== undefined && proposal.rotation !== this.state.rotation) {
      const details = this.genericDetails(reason, event)
      params.onRotationChange?.(proposal.rotation, details)
      if (details.isCanceled) {
        return false
      }
      this.scheduleStatus('rotation', reason)
      if (params.rotation !== undefined) {
        this.pending.rotation = proposal.rotation
      } else {
        this.setState({ rotation: proposal.rotation })
      }
    }
    if (proposal.flip !== undefined && proposal.flip !== this.state.flip) {
      const details = this.genericDetails(reason, event)
      params.onFlipChange?.(proposal.flip, details)
      if (details.isCanceled) {
        return false
      }
      this.scheduleStatus('flip', reason)
      if (params.flip !== undefined) {
        this.pending.flip = proposal.flip
      } else {
        this.setState({ flip: proposal.flip })
      }
    }
    if (proposal.zoom !== undefined && !this.requestZoom(proposal.zoom, reason, event)) {
      return false
    }
    if (proposal.pan && !samePoint(proposal.pan, this.state.pan)) {
      this.setState({ pan: proposal.pan })
    }
    if (proposal.crop === undefined) {
      return true
    }
    const crop = copyCrop(proposal.crop)
    const value = this.round(crop)
    const controlled = params.value !== undefined
    const current = controlled ? params.value : roundGiven(this.state.crop)
    if (isSameImageCropperCrop(value, current)) {
      if (!isSameImageCropperCrop(crop, this.state.crop)) {
        this.setState({ crop })
      }
      return true
    }
    const fields = crop
      ? getImageCropperDetails(
          getImageCropperModel({ ...this.state, crop }, this.options),
          corrected,
        )
      : null
    const details = fields
      ? createImageCropperChangeDetails(reason, fields, event, options.trigger)
      : (createChangeEventDetails(reason, event, options.trigger, {
          corrected,
        }) as ImageCropperChangeEventDetails)
    params.onValueChange?.(value, details)
    if (details.isCanceled) {
      return false
    }
    this.markChanged()
    this.scheduleStatus('value', reason)
    if (controlled) {
      this.pending.crop = crop ?? undefined
      this.pending.value = value ?? undefined
      return true
    }
    this.setState({ crop })
    return true
  }

  private changedFlag = false

  private markChanged() {
    this.changedFlag = true
    if (this.gesture) {
      this.gesture.changed = true
    }
    if (this.pinch) {
      this.pinch.changed = true
    }
  }

  private commit(reason: ImageCropperChangeReason, event?: Event | undefined) {
    const params = this.getParams()
    const value = params.value !== undefined ? params.value : this.round(this.state.crop)
    const fields = getImageCropperDetails(this.model)
    const details = createGenericEventDetails(reason, event, fields ?? {})
    params.onValueCommitted?.(value, details as ImageCropperCommitEventDetails)
  }

  // -------------------------------------------------------------------------------------------
  // The Status
  // -------------------------------------------------------------------------------------------

  private scheduleStatus(cause: ImageCropperStatusCause, reason: string) {
    if (!isImageCropperStatusReason(reason) || !this.connected) {
      return
    }
    if (cause !== 'value' || this.statusCause === null) {
      this.statusCause = cause
    }
    this.statusTimeout.start(STATUS_DELAY, () => {
      const pending = this.statusCause
      this.statusCause = null
      if (!pending) {
        return
      }
      const { labels, locale } = this.getParams()
      const { state, value } = this.model
      const message = getImageCropperStatusMessage(pending, {
        value,
        zoom: state.zoom,
        rotation: state.rotation,
        flip: state.flip,
        labels,
        locale,
      })
      this.liveStatus.announce(message)
    })
  }

  // -------------------------------------------------------------------------------------------
  // Pointer gestures
  // -------------------------------------------------------------------------------------------

  private getLocalPoint(event: { clientX: number; clientY: number }): ImageCropperPoint {
    const { viewport } = this
    if (!viewport) {
      return { x: event.clientX, y: event.clientY }
    }
    const rect = viewport.getBoundingClientRect()
    return {
      x: event.clientX - rect.left - viewport.clientLeft,
      y: event.clientY - rect.top - viewport.clientTop,
    }
  }

  private findHandle(target: Element | null): ImageCropperHandlePosition | null {
    for (const [position, element] of this.handles) {
      if (contains(element, target)) {
        return position
      }
    }
    return null
  }

  private saveState(): Snapshot {
    return { crop: copyCrop(this.state.crop), zoom: this.state.zoom, pan: { ...this.state.pan } }
  }

  private handlePointerDown = (event: PointerEvent) => {
    const params = this.getParams()
    const { viewport } = this
    const model = this.model
    if (!viewport || params.disabled || !model.ready || !model.view) {
      return
    }
    if (event.pointerType === 'mouse' && event.button !== 0) {
      return
    }
    const point = this.getLocalPoint(event)
    this.pointers.set(event.pointerId, point)

    if (this.pointers.size === 2 && params.pinchZoom && !(params.readOnly && params.fixedArea)) {
      if (this.gesture) {
        const { startState } = this.gesture
        this.endGesture(false)
        this.restore(startState, REASONS.none, event)
      }
      this.startPinch(event)
      return
    }
    if (this.gesture || this.pinch || this.pointers.size > 1) {
      return
    }

    const target = getTarget(event) as Element | null
    const handle = this.findHandle(target)
    const onArea = handle === null && contains(this.area, target)
    let kind: Gesture['kind']
    const focusTarget = this.area
    if (handle) {
      kind = 'resize'
    } else if (onArea && !params.fixedArea) {
      kind = 'move'
    } else if (params.fixedArea) {
      kind = 'pan'
    } else {
      kind = 'place'
    }
    const readOnly = params.readOnly
    if (readOnly && (kind === 'move' || kind === 'resize')) {
      this.pointers.delete(event.pointerId)
      return
    }
    if (readOnly && params.fixedArea) {
      this.pointers.delete(event.pointerId)
      return
    }

    event.preventDefault()
    this.focusingOnPress = true
    try {
      focusTarget?.focus({ preventScroll: true })
    } finally {
      this.focusingOnPress = false
    }

    const element = (handle ? this.handles.get(handle) : onArea ? this.area : viewport) ?? viewport
    try {
      element.setPointerCapture?.(event.pointerId)
    } catch {
      // The pointer is already released.
    }
    const crop = this.state.crop
    this.gesture = {
      kind,
      pointerId: event.pointerId,
      element,
      start: point,
      startState: this.saveState(),
      handle,
      ratio: crop && crop.height > 0 ? crop.width / crop.height : undefined,
      view: model.view,
      moved: false,
      changed: false,
    }
    this.changedFlag = false
    if (kind === 'move' || kind === 'resize') {
      this.setState({ gesture: kind, gestureHandle: handle })
    }
    this.listenToGesture()
  }

  private listenToGesture() {
    this.gestureListeners?.abort()
    const doc = ownerDocument(this.viewport)
    const listeners = new AbortController()
    const { signal } = listeners
    this.gestureListeners = listeners
    doc.addEventListener('pointermove', this.handlePointerMove, { signal })
    doc.addEventListener('pointerup', this.handlePointerUp, { signal })
    doc.addEventListener('pointercancel', this.handlePointerCancel, { signal })
    doc.addEventListener('keydown', this.handleEscape, { signal, capture: true })
  }

  private handlePointerMove = (event: PointerEvent) => {
    if (!this.pointers.has(event.pointerId)) {
      return
    }
    const point = this.getLocalPoint(event)
    this.pointers.set(event.pointerId, point)
    if (this.pinch) {
      this.movePinch(event)
      return
    }
    const gesture = this.gesture
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return
    }
    const dx = point.x - gesture.start.x
    const dy = point.y - gesture.start.y
    if (!gesture.moved && Math.hypot(dx, dy) >= CLICK_DISTANCE) {
      gesture.moved = true
    }
    const { view, startState } = gesture
    const scale = view.scale
    const model = this.model
    if (!startState.crop || !(scale > 0)) {
      return
    }
    switch (gesture.kind) {
      case 'move': {
        const constraints = model.baseConstraints
        if (constraints) {
          const crop = moveImageCropperCrop(startState.crop, dx / scale, dy / scale, constraints)
          this.request({ crop }, REASONS.drag, event)
        }
        break
      }
      case 'resize': {
        const constraints = model.constraints
        if (constraints && gesture.handle) {
          const keepRatio = event.shiftKey && model.constraints?.ratio.lock === undefined
          const crop = resizeImageCropperCrop(
            startState.crop,
            gesture.handle,
            dx / scale,
            dy / scale,
            constraints,
            { ratio: keepRatio ? gesture.ratio : undefined },
          )
          this.request({ crop }, REASONS.drag, event)
        }
        break
      }
      case 'pan':
      case 'place': {
        if (!gesture.moved) {
          return
        }
        if (this.options.fixedArea) {
          const constraints = model.baseConstraints
          if (constraints) {
            this.setGesture('pan')
            const crop = moveImageCropperCrop(
              startState.crop,
              -dx / scale,
              -dy / scale,
              constraints,
            )
            this.request({ crop }, REASONS.drag, event)
          }
        } else if (this.state.zoom > 1 && this.state.viewport && model.outputSize) {
          this.setGesture('pan')
          const pan = clampImageCropperPan(
            { x: startState.pan.x + dx, y: startState.pan.y + dy },
            this.state.viewport,
            model.outputSize,
            this.state.zoom,
          )
          if (!samePoint(pan, this.state.pan)) {
            this.setState({ pan })
          }
        }
        break
      }
      default:
        break
    }
  }

  private setGesture(kind: 'pan' | 'pinch' | null) {
    if (this.state.gesture !== kind) {
      this.setState({ gesture: kind, gestureHandle: null })
    }
  }

  private handlePointerUp = (event: PointerEvent) => {
    this.pointers.delete(event.pointerId)
    if (this.pinch) {
      if (this.pointers.size < 2) {
        this.endPinch()
      }
      return
    }
    const gesture = this.gesture
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return
    }
    if (gesture.kind === 'place' && !gesture.moved) {
      const model = this.model
      const crop = this.state.crop
      const constraints = model.baseConstraints
      if (crop && constraints && model.view && !this.getParams().readOnly) {
        const point = getImageCropperImagePoint(model.view, this.getLocalPoint(event))
        const next = placeImageCropperCrop(crop, point, constraints)
        this.request({ crop: next }, REASONS.trackPress, event, {
          trigger: this.viewport ?? undefined,
        })
      }
    }
    const changed = gesture.changed
    this.endGesture(true)
    if (changed) {
      this.commit(
        gesture.kind === 'place' && !gesture.moved ? REASONS.trackPress : REASONS.drag,
        event,
      )
    }
  }

  private handlePointerCancel = (event: PointerEvent) => {
    this.pointers.delete(event.pointerId)
    if (this.pinch) {
      const { startState } = this.pinch
      this.endPinch(false)
      this.restore(startState, REASONS.none, event)
      return
    }
    const gesture = this.gesture
    if (!gesture || gesture.pointerId !== event.pointerId) {
      return
    }
    this.endGesture(false)
    this.restore(gesture.startState, REASONS.none, event)
  }

  private handleEscape = (event: KeyboardEvent) => {
    if (event.key !== 'Escape') {
      return
    }
    const startState = this.gesture?.startState ?? this.pinch?.startState
    if (!startState) {
      return
    }
    event.preventDefault()
    event.stopPropagation()
    if (this.pinch) {
      this.endPinch(false)
    } else {
      this.endGesture(false)
    }
    this.pointers.clear()
    this.restore(startState, REASONS.escapeKey, event)
  }

  private restore(snapshot: Snapshot, reason: ImageCropperChangeReason, event?: Event) {
    this.request({ zoom: snapshot.zoom, pan: snapshot.pan, crop: snapshot.crop }, reason, event)
  }

  private endGesture(keepListeners: boolean) {
    const gesture = this.gesture
    if (gesture) {
      try {
        if (gesture.element.hasPointerCapture?.(gesture.pointerId)) {
          gesture.element.releasePointerCapture(gesture.pointerId)
        }
      } catch {
        // The pointer is already released.
      }
    }
    this.gesture = null
    if (!keepListeners || this.pointers.size === 0) {
      this.gestureListeners?.abort()
      this.gestureListeners = null
    }
    if (this.state.gesture !== null) {
      this.setState({ gesture: null, gestureHandle: null })
    }
  }

  private startPinch(event: PointerEvent) {
    const points = [...this.pointers.values()]
    const model = this.model
    if (!model.view || points.length < 2) {
      return
    }
    event.preventDefault()
    this.pinch = {
      startState: this.saveState(),
      distance: Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y) || 1,
      midpoint: { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 },
      view: model.view,
      zoom: this.state.zoom,
      changed: false,
    }
    this.setGesture('pinch')
    this.listenToGesture()
  }

  private movePinch(event: PointerEvent) {
    const pinch = this.pinch
    const points = [...this.pointers.values()]
    if (!pinch || points.length < 2) {
      return
    }
    const distance = Math.hypot(points[0].x - points[1].x, points[0].y - points[1].y)
    const midpoint = { x: (points[0].x + points[1].x) / 2, y: (points[0].y + points[1].y) / 2 }
    const nextZoom = clampImageCropperZoom(
      (pinch.zoom * distance) / pinch.distance,
      this.model.zoomRange,
    )
    this.zoomAbout(nextZoom, pinch.view, pinch.zoom, pinch.midpoint, midpoint, REASONS.pinch, event)
    if (pinch.changed) {
      this.wheelReason = REASONS.pinch
      this.wheelChanged = true
      this.wheelTimeout.start(COMMIT_DELAY, this.commitWheel)
    }
  }

  private endPinch(commit = true) {
    this.pinch = null
    this.pointers.clear()
    this.gestureListeners?.abort()
    this.gestureListeners = null
    this.setGesture(null)
    if (!commit) {
      this.wheelChanged = false
      this.wheelTimeout.clear()
    }
  }

  /**
   * Zooms about a Viewport point of `view` (taken at `zoom`), keeping the image point under
   * `point` under `target`: the pan in free mode, the crop in `fixedArea`.
   */
  private zoomAbout(
    nextZoom: number,
    view: ImageCropperView,
    zoom: number,
    point: ImageCropperPoint,
    target: ImageCropperPoint,
    reason: ImageCropperChangeReason,
    event?: Event,
  ) {
    const model = this.model
    const { viewport } = this.state
    const { outputSize, fixedSize, baseConstraints } = model
    if (!viewport || !outputSize) {
      return false
    }
    if (this.options.fixedArea) {
      if (!fixedSize || !baseConstraints) {
        return false
      }
      const crop = getImageCropperZoomedCrop({
        view,
        viewport,
        outputSize,
        zoom,
        nextZoom,
        point,
        target,
        fixedSize,
        constraints: baseConstraints,
      })
      if (!crop) {
        return false
      }
      return this.request({ zoom: nextZoom, crop }, reason, event)
    }
    const pan = getImageCropperZoomedPan({
      view,
      viewport,
      outputSize,
      zoom,
      nextZoom,
      point,
      target,
    })
    return this.request({ zoom: nextZoom, pan }, reason, event)
  }

  // -------------------------------------------------------------------------------------------
  // Wheel and Safari's gesture events
  // -------------------------------------------------------------------------------------------

  private handleWheel = (event: WheelEvent) => {
    const params = this.getParams()
    const model = this.model
    if (params.disabled || !model.view || params.wheelZoom === 'never') {
      return
    }
    if (params.readOnly && params.fixedArea) {
      return
    }
    if (params.wheelZoom === 'ctrl' && !event.ctrlKey && !event.metaKey) {
      return
    }
    let delta = event.deltaY
    if (delta === 0) {
      return
    }
    if (event.deltaMode === 1) {
      delta *= 16
    } else if (event.deltaMode === 2) {
      delta *= this.state.viewport?.height ?? 0
    }
    const factor = (1 + params.zoomStep) ** (-delta / 100)
    const zoom = this.state.zoom
    const nextZoom = clampImageCropperZoom(zoom * factor, model.zoomRange)
    // At a limit too, or the browser zooms the page.
    if (nextZoom !== zoom || event.ctrlKey || event.metaKey) {
      event.preventDefault()
    }
    if (nextZoom === zoom) {
      return
    }
    const point = this.getLocalPoint(event)
    this.changedFlag = false
    this.zoomAbout(nextZoom, model.view, zoom, point, point, REASONS.wheel, event)
    if (this.changedFlag) {
      this.wheelChanged = true
    }
    this.wheelReason = REASONS.wheel
    this.wheelTimeout.start(COMMIT_DELAY, this.commitWheel)
  }

  private commitWheel = () => {
    if (this.wheelChanged) {
      this.wheelChanged = false
      this.commit(this.wheelReason)
    }
  }

  private handleGestureStart = (event: Event) => {
    const params = this.getParams()
    const model = this.model
    if (
      params.disabled ||
      !model.view ||
      !params.pinchZoom ||
      (params.readOnly && params.fixedArea)
    ) {
      return
    }
    event.preventDefault()
    const gestureEvent = event as Event & { clientX?: number; clientY?: number }
    this.safariGesture = {
      zoom: this.state.zoom,
      view: model.view,
      point: this.getLocalPoint({
        clientX: gestureEvent.clientX ?? 0,
        clientY: gestureEvent.clientY ?? 0,
      }),
    }
  }

  private handleGestureChange = (event: Event) => {
    const gesture = this.safariGesture
    if (!gesture) {
      return
    }
    event.preventDefault()
    const scale = (event as Event & { scale?: number }).scale ?? 1
    const nextZoom = clampImageCropperZoom(gesture.zoom * scale, this.model.zoomRange)
    this.changedFlag = false
    this.zoomAbout(
      nextZoom,
      gesture.view,
      gesture.zoom,
      gesture.point,
      gesture.point,
      REASONS.wheel,
      event,
    )
    if (this.changedFlag) {
      this.wheelChanged = true
    }
    this.wheelReason = REASONS.wheel
    this.wheelTimeout.start(COMMIT_DELAY, this.commitWheel)
  }

  private handleGestureEnd = (event: Event) => {
    if (this.safariGesture) {
      event.preventDefault()
      this.safariGesture = null
    }
  }

  // -------------------------------------------------------------------------------------------
  // Keys
  // -------------------------------------------------------------------------------------------

  /**
   * A `keydown` on the Area. The adapter calls it from the part's handler; a key that bubbled from
   * a child is not the Area's.
   */
  handleKeyDown(event: ImageCropperKeyboardEvent, part: Part) {
    if (event.target !== event.currentTarget) {
      return
    }
    const params = this.getParams()
    const model = this.model
    const crop = this.state.crop
    if (!model.ready || !crop || !model.view) {
      return
    }
    const steps = getImageCropperStep(params.step, params.largeStep, model.view.scale)
    const action = getImageCropperKeyAction({
      key: event.key,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      part,
      fixedArea: params.fixedArea,
      readOnly: params.readOnly,
      disabled: params.disabled,
      step: steps.step,
      largeStep: steps.largeStep,
      ratio: model.constraints?.ratio.lock,
    })
    if (action.type === 'none') {
      return
    }
    event.preventDefault()
    const nativeEvent = toNativeEvent(event)
    this.changedFlag = false
    if (action.type === 'move' && model.baseConstraints) {
      const next = moveImageCropperCrop(crop, action.dx, action.dy, model.baseConstraints)
      this.request({ crop: next }, REASONS.keyboard, nativeEvent)
    } else if (action.type === 'resize' && model.constraints) {
      const next = resizeImageCropperCrop(
        crop,
        action.handle,
        action.dx,
        action.dy,
        model.constraints,
      )
      this.request({ crop: next }, REASONS.keyboard, nativeEvent)
    } else if (action.type === 'zoom' && model.view.area) {
      const zoom = this.state.zoom
      const nextZoom = clampImageCropperZoom(
        Math.round((zoom + action.direction * params.zoomStep) * 1e9) / 1e9,
        model.zoomRange,
      )
      if (nextZoom !== zoom) {
        const { area } = model.view
        const centre = { x: area.x + area.width / 2, y: area.y + area.height / 2 }
        this.zoomAbout(nextZoom, model.view, zoom, centre, centre, REASONS.keyboard, nativeEvent)
      }
    }
    if (this.changedFlag) {
      this.keyCommitPending = true
      this.keyCommitEvent = nativeEvent
      this.keyTimeout.start(COMMIT_DELAY, () => this.commitKeys())
    }
  }

  /** A `keyup` on the Area: commits the keys that changed the value. */
  handleKeyUp(event: ImageCropperKeyboardEvent) {
    if (this.keyCommitPending) {
      this.commitKeys(toNativeEvent(event))
    }
  }

  private commitKeys(event?: Event) {
    if (!this.keyCommitPending) {
      return
    }
    this.keyCommitPending = false
    this.keyTimeout.clear()
    this.commit(REASONS.keyboard, event ?? this.keyCommitEvent)
    this.keyCommitEvent = undefined
  }

  private handleFocusOut = (event: FocusEvent) => {
    if (this.keyCommitPending) {
      this.commitKeys(event)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Form reset
  // -------------------------------------------------------------------------------------------

  private handleReset(event: Event) {
    const params = this.getParams()
    this.resetTo(
      {
        crop: params.defaultValue,
        zoom: params.defaultZoom,
        rotation: params.defaultRotation,
        flip: params.defaultFlip,
      },
      REASONS.formReset,
      event,
    )
  }

  /** Sets the transform and zoom, then the crop (the automatic one when `null`). */
  private resetTo(
    target: {
      crop: ImageCropperCrop | null
      zoom: number
      rotation: number
      flip: ImageCropperFlip
    },
    reason: ImageCropperChangeReason,
    event?: Event,
  ) {
    const previous = this.state
    const transformed: ImageCropperState = {
      ...previous,
      rotation: target.rotation,
      flip: target.flip,
      zoom: target.zoom,
      pan: { x: 0, y: 0 },
    }
    let crop: ImageCropperCrop | null = copyCrop(target.crop)
    if (!this.model.ready) {
      this.request(
        { rotation: target.rotation, flip: target.flip, zoom: target.zoom, crop },
        reason,
        event,
      )
      return
    }
    if (crop) {
      const model = getImageCropperModel({ ...transformed, crop }, this.options)
      if (model.baseConstraints) {
        crop =
          this.options.fixedArea && model.fixedSize
            ? getImageCropperFixedCrop(
                crop,
                clampImageCropperZoom(model.fixedSize.width / crop.width, model.zoomRange),
                model.fixedSize,
                model.baseConstraints,
              )
            : clampImageCropperCrop(crop, model.baseConstraints)
      }
    } else {
      crop = this.getInitialCrop(transformed)
    }
    let zoom = target.zoom
    if (this.options.fixedArea && crop) {
      const model = getImageCropperModel({ ...transformed, crop }, this.options)
      if (model.fixedSize) {
        zoom = clampImageCropperZoom(model.fixedSize.width / crop.width, model.zoomRange)
      }
    }
    this.request(
      { rotation: target.rotation, flip: target.flip, zoom, pan: { x: 0, y: 0 }, crop },
      reason,
      event,
    )
  }

  // -------------------------------------------------------------------------------------------
  // Actions
  // -------------------------------------------------------------------------------------------

  readonly actions: ImageCropperActions = {
    setValue: (crop) => {
      const model = this.model
      if (!model.baseConstraints) {
        this.request({ crop: copyCrop(crop) }, REASONS.imperativeAction)
        return
      }
      const next = this.normalizeCrop(crop, { deriveZoom: true })
      this.request({ zoom: next.zoom, crop: next.crop }, REASONS.imperativeAction)
    },
    reset: () => {
      this.resetTo({ crop: null, zoom: 1, rotation: 0, flip: 'none' }, REASONS.imperativeAction)
    },
    toBlob: (options = {}) => {
      const { image } = this
      const crop = this.state.crop
      if (!image || this.state.loadingStatus !== 'loaded' || !crop) {
        return Promise.reject(new Error(IMAGE_CROPPER_NOT_LOADED_ERROR))
      }
      return cropImage(image, { ...options, ...this.getDrawOptions(crop) })
    },
    toCanvas: (canvas, options = {}) => {
      const { image } = this
      const crop = this.state.crop
      if (!image || this.state.loadingStatus !== 'loaded' || !crop) {
        return Promise.reject(new Error(IMAGE_CROPPER_NOT_LOADED_ERROR))
      }
      return drawCroppedImage(canvas, image, { ...options, ...this.getDrawOptions(crop) })
    },
    getDetails: () => (this.model.ready ? getImageCropperDetails(this.model) : null),
  }

  private getDrawOptions(crop: ImageCropperCrop) {
    const params = this.getParams()
    return {
      value: crop,
      rotation: this.state.rotation,
      flip: this.state.flip,
      shape: params.shape,
      crossOrigin: this.image?.crossOrigin ?? undefined,
    }
  }

  dispose() {
    this.connected = false
    this.listeners?.abort()
    this.listeners = null
    this.gestureListeners?.abort()
    this.gestureListeners = null
    this.resizeObserver?.disconnect()
    this.resizeObserver = null
    this.formReset.dispose()
    this.gesture = null
    this.pinch = null
    this.pointers.clear()
    this.safariGesture = null
    this.keyTimeout.clear()
    this.wheelTimeout.clear()
    this.statusTimeout.clear()
    this.loadingTimeout.clear()
    if (this.objectUrl) {
      URL.revokeObjectURL(this.objectUrl)
      this.objectUrl = undefined
    }
  }
}

// ---------------------------------------------------------------------------------------------
// The output helpers
// ---------------------------------------------------------------------------------------------

export type ImageCropperImageSource =
  | HTMLImageElement
  | ImageBitmap
  | HTMLCanvasElement
  | Blob
  | string

export interface DrawCroppedImageOptions {
  value: ImageCropperCrop | null
  rotation?: number | undefined
  flip?: ImageCropperFlip | undefined
  shape?: ImageCropperShape | undefined
  /** A CSS color filled before the image. */
  background?: string | undefined
  maxWidth?: number | undefined
  maxHeight?: number | undefined
  /** @default 16_777_216 */
  maxArea?: number | undefined
  /** For a string source only. */
  crossOrigin?: string | undefined
  signal?: AbortSignal | undefined
}

export interface CropImageOptions extends DrawCroppedImageOptions {
  /** @default 'image/png' */
  type?: string | undefined
  quality?: number | undefined
}

export const IMAGE_CROPPER_MAX_AREA = 16_777_216

export const CROP_IMAGE_TAINTED_ERROR =
  'Base UI: ImageCropper could not export the cropped image because the image is cross-origin ' +
  'and the canvas is not origin-clean. The browser does not let a page read pixels from another ' +
  'origin without its consent. Set `crossOrigin="anonymous"` on ImageCropper.Image (or pass ' +
  '`crossOrigin` to cropImage) and serve the image with an `Access-Control-Allow-Origin` header ' +
  'that allows this page.'

export const CROP_IMAGE_CIRCLE_JPEG_ERROR =
  'Base UI: cropImage cannot draw a circular crop as image/jpeg without a background. JPEG has no ' +
  'transparency, so the corners outside the circle would come out black. Pass `background` or ' +
  'use image/png or image/webp.'

export const CROP_IMAGE_DECODE_ERROR =
  'Base UI: cropImage could not decode the image. The source is not an image this browser can ' +
  'read, so there is nothing to crop. Check that the Blob or URL is a PNG, JPEG, WebP, AVIF or ' +
  'GIF file.'

export const CROP_IMAGE_ENCODE_ERROR =
  'Base UI: cropImage could not encode the cropped image. The browser returned no data, which ' +
  'happens when the canvas is larger than it can allocate. Lower `maxArea`, `maxWidth` or ' +
  '`maxHeight`.'

export function getCropImageTypeError(type: string) {
  return (
    `Base UI: cropImage could not encode the image as ${type}. This browser does not support ` +
    'that format and would have returned another one. Use image/png, image/jpeg or image/webp.'
  )
}

export const CROP_IMAGE_EMPTY_ERROR =
  'Base UI: cropImage needs a crop at least 1 pixel wide and high. Without one there is nothing ' +
  "to draw. Pass the cropper's value once it is not null, for example from onValueCommitted."

function isNamedError(error: unknown, ...names: string[]) {
  return (
    typeof error === 'object' &&
    error !== null &&
    names.includes((error as { name?: string }).name ?? '')
  )
}

function throwIfAborted(signal: AbortSignal | undefined) {
  if (signal?.aborted) {
    throw signal.reason ?? new DOMException('The operation was aborted.', 'AbortError')
  }
}

/** The output size: the crop's, scaled down to the limits keeping the ratio, at least 1 by 1. */
export function getCroppedImageSize(
  value: ImageCropperCrop,
  options: Pick<DrawCroppedImageOptions, 'maxWidth' | 'maxHeight' | 'maxArea'> = {},
): ImageCropperSize {
  const width = value.width
  const height = value.height
  const maxWidth = options.maxWidth ?? Infinity
  const maxHeight = options.maxHeight ?? Infinity
  const maxArea = options.maxArea ?? IMAGE_CROPPER_MAX_AREA
  const factor = Math.min(
    1,
    maxWidth / width,
    maxHeight / height,
    Math.sqrt(maxArea / (width * height)),
  )
  const size = {
    width: Math.max(1, Math.round(width * factor)),
    height: Math.max(1, Math.round(height * factor)),
  }
  if (size.width * size.height > maxArea) {
    size.width = Math.max(1, Math.floor(Math.min(width * factor, maxArea)))
    size.height = Math.max(1, Math.floor(Math.min(height * factor, maxArea)))
  }
  return size
}

function getDocument(source: ImageCropperImageSource): Document {
  if (typeof Node !== 'undefined' && source instanceof Node) {
    return ownerDocument(source)
  }
  return document
}

async function loadImage(
  doc: Document,
  src: string,
  crossOrigin: string | undefined,
  signal: AbortSignal | undefined,
): Promise<HTMLImageElement> {
  const image = doc.createElement('img')
  image.crossOrigin = crossOrigin ?? 'anonymous'
  image.decoding = 'async'
  await new Promise<void>((resolve, reject) => {
    const abort = () =>
      reject(signal?.reason ?? new DOMException('The operation was aborted.', 'AbortError'))
    signal?.addEventListener('abort', abort, { once: true })
    image.addEventListener('load', () => resolve(), { once: true })
    image.addEventListener(
      'error',
      () => reject(new DOMException('The image could not be loaded.', 'EncodingError')),
      { once: true },
    )
    image.src = src
  })
  return image
}

async function toBitmap(
  source: ImageCropperImageSource,
  options: DrawCroppedImageOptions,
): Promise<ImageBitmap> {
  const { signal } = options
  try {
    let input: ImageBitmapSource = source as ImageBitmapSource
    if (typeof source === 'string') {
      input = await loadImage(getDocument(source), source, options.crossOrigin, signal)
    } else if (typeof HTMLImageElement !== 'undefined' && source instanceof HTMLImageElement) {
      if (!source.complete || source.naturalWidth === 0) {
        await source.decode()
      }
    }
    throwIfAborted(signal)
    return await createImageBitmap(input, { imageOrientation: 'from-image' })
  } catch (error) {
    if (isNamedError(error, 'AbortError')) {
      throw error
    }
    if (isNamedError(error, 'SecurityError')) {
      throw new Error(CROP_IMAGE_TAINTED_ERROR, { cause: error })
    }
    throw new Error(CROP_IMAGE_DECODE_ERROR, { cause: error })
  }
}

function checkValue(value: ImageCropperCrop | null | undefined): ImageCropperCrop {
  if (!value || !(value.width >= 1) || !(value.height >= 1)) {
    throw new Error(CROP_IMAGE_EMPTY_ERROR)
  }
  return value
}

function draw(canvas: HTMLCanvasElement, bitmap: ImageBitmap, options: DrawCroppedImageOptions) {
  const value = checkValue(options.value)
  const size = getCroppedImageSize(value, options)
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  if (!context) {
    throw new Error(CROP_IMAGE_ENCODE_ERROR)
  }
  const map = getImageCropperSourceMap(
    { width: bitmap.width, height: bitmap.height },
    { rotation: options.rotation ?? 0, flip: options.flip ?? 'none' },
    value,
  )
  context.save()
  context.clearRect(0, 0, size.width, size.height)
  if (options.background) {
    context.fillStyle = options.background
    context.fillRect(0, 0, size.width, size.height)
  }
  if (options.shape === 'circle') {
    context.beginPath()
    context.ellipse(
      size.width / 2,
      size.height / 2,
      size.width / 2,
      size.height / 2,
      0,
      0,
      Math.PI * 2,
    )
    context.clip()
  }
  const sx = size.width / value.width
  const sy = size.height / value.height
  context.setTransform(sx, 0, 0, sy, -value.x * sx, -value.y * sy)
  context.transform(...map.matrix)
  context.imageSmoothingEnabled = true
  context.imageSmoothingQuality = 'high'
  const { source } = map
  if (source.width > 0 && source.height > 0) {
    context.drawImage(
      bitmap,
      source.x,
      source.y,
      source.width,
      source.height,
      source.x,
      source.y,
      source.width,
      source.height,
    )
  }
  context.restore()
}

/**
 * Draws the crop of `source` on `canvas`, sized to the crop (scaled down to `maxWidth`,
 * `maxHeight` and `maxArea`), with the EXIF orientation applied in the value's space.
 */
export async function drawCroppedImage(
  canvas: HTMLCanvasElement,
  source: ImageCropperImageSource,
  options: DrawCroppedImageOptions,
): Promise<void> {
  checkValue(options.value)
  throwIfAborted(options.signal)
  const bitmap = await toBitmap(source, options)
  try {
    throwIfAborted(options.signal)
    draw(canvas, bitmap, options)
  } finally {
    bitmap.close()
  }
}

/** The crop of `source` as a Blob of `type` (PNG by default). */
export async function cropImage(
  source: ImageCropperImageSource,
  options: CropImageOptions,
): Promise<Blob> {
  checkValue(options.value)
  const type = options.type ?? 'image/png'
  if (options.shape === 'circle' && type === 'image/jpeg' && !options.background) {
    throw new Error(CROP_IMAGE_CIRCLE_JPEG_ERROR)
  }
  throwIfAborted(options.signal)
  const bitmap = await toBitmap(source, options)
  let canvas: HTMLCanvasElement
  try {
    throwIfAborted(options.signal)
    canvas = getDocument(source).createElement('canvas')
    draw(canvas, bitmap, options)
  } finally {
    bitmap.close()
  }
  let blob: Blob | null
  try {
    blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, type, options.quality)
    })
  } catch (error) {
    if (isNamedError(error, 'SecurityError')) {
      throw new Error(CROP_IMAGE_TAINTED_ERROR, { cause: error })
    }
    throw error
  }
  throwIfAborted(options.signal)
  if (!blob) {
    throw new Error(CROP_IMAGE_ENCODE_ERROR)
  }
  if (blob.type !== type) {
    throw new Error(getCropImageTypeError(type))
  }
  return blob
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
const imageCropperOptions = /* @__PURE__ */ defineOptions({
  // Not a controlled key: the controller holds the crop, the zoom, the rotation and the flip.
  value: /* @__PURE__ */ opt.value<ImageCropperCrop | null | undefined>({
    doc: 'The crop. Use when controlled.',
  }),
  defaultValue: /* @__PURE__ */ opt.value<ImageCropperCrop | null>({
    default: null,
    doc: 'The crop when the component is initially rendered. Use when uncontrolled.',
  }),
  onValueChange: /* @__PURE__ */ opt.callback<
    (value: ImageCropperCrop | null, details: ImageCropperChangeEventDetails) => void
  >({ doc: 'Event handler called when the crop changes.' }),
  onValueCommitted: /* @__PURE__ */ opt.callback<
    (value: ImageCropperCrop | null, details: ImageCropperCommitEventDetails) => void
  >({ doc: 'Event handler called when an interaction ends.' }),
  zoom: /* @__PURE__ */ opt.number({ doc: 'The zoom. Use when controlled.' }),
  defaultZoom: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'The zoom when the component is initially rendered.',
  }),
  onZoomChange: /* @__PURE__ */ opt.callback<
    (zoom: number, details: ImageCropperGenericChangeEventDetails) => void
  >({ doc: 'Event handler called when the zoom changes.' }),
  minZoom: /* @__PURE__ */ opt.number({ default: 1, doc: 'The smallest zoom.' }),
  maxZoom: /* @__PURE__ */ opt.number({ default: 5, doc: 'The largest zoom.' }),
  zoomStep: /* @__PURE__ */ opt.number({
    default: 0.1,
    doc: 'The zoom a key adds or removes.',
  }),
  rotation: /* @__PURE__ */ opt.number({ doc: 'The rotation in degrees. Use when controlled.' }),
  defaultRotation: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'The rotation when the component is initially rendered.',
  }),
  onRotationChange: /* @__PURE__ */ opt.callback<
    (rotation: number, details: ImageCropperGenericChangeEventDetails) => void
  >({ doc: 'Event handler called when the rotation changes.' }),
  flip: /* @__PURE__ */ opt.value<ImageCropperFlip>({ doc: 'The flip. Use when controlled.' }),
  defaultFlip: /* @__PURE__ */ opt.value<ImageCropperFlip>({
    default: 'none',
    doc: 'The flip when the component is initially rendered.',
  }),
  onFlipChange: /* @__PURE__ */ opt.callback<
    (flip: ImageCropperFlip, details: ImageCropperGenericChangeEventDetails) => void
  >({ doc: 'Event handler called when the flip changes.' }),
  aspectRatio: /* @__PURE__ */ opt.value<ImageCropperAspectRatio>({
    doc: 'The width / height ratio of the crop.',
  }),
  shape: /* @__PURE__ */ opt.enum(['rectangle', 'circle'] as const, {
    default: 'rectangle',
    doc: 'The shape of the crop.',
  }),
  fixedArea: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the crop area is fixed in the centre and the image moves under it.',
  }),
  minWidth: /* @__PURE__ */ opt.number({ default: 1, doc: 'The smallest width.' }),
  minHeight: /* @__PURE__ */ opt.number({ default: 1, doc: 'The smallest height.' }),
  maxWidth: /* @__PURE__ */ opt.number({ default: Infinity, doc: 'The largest width.' }),
  maxHeight: /* @__PURE__ */ opt.number({ default: Infinity, doc: 'The largest height.' }),
  restrictToImage: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the crop must stay inside the rotated image.',
  }),
  initialCoverage: /* @__PURE__ */ opt.number({
    default: 0.8,
    doc: 'The share of each side of the image the automatic crop covers.',
  }),
  step: /* @__PURE__ */ opt.number({
    default: 1,
    doc: 'The distance an arrow key moves.',
  }),
  largeStep: /* @__PURE__ */ opt.number({
    default: 10,
    doc: 'The distance Shift with an arrow key moves.',
  }),
  wheelZoom: /* @__PURE__ */ opt.enum(['ctrl', 'always', 'never'] as const, {
    default: 'ctrl',
    doc: 'When the wheel zooms.',
  }),
  pinchZoom: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether two pointers on the viewport zoom the image.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the crop.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  labels: /* @__PURE__ */ opt.value<Partial<ImageCropperLabels>>({ doc: 'The texts.' }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({ doc: 'The locale of the numbers.' }),
  /** The locale the texts are formatted with: `locale`, else a fixed one while hydrating. */
  formatLocale: /* @__PURE__ */ opt.value<Intl.LocalesArgument | undefined>({ internal: true }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: ImageCropperActions | null }>({
    doc: 'A ref to imperative actions.',
  }),
  id: /* @__PURE__ */ opt.string({ doc: "The Root's id." }),
})

export type ImageCropperOptions = ResolvedOptions<typeof imageCropperOptions>

/** What the parts' attributes read of the instance's controller and its Field. */
export interface ImageCropperBox {
  controller: ImageCropperController | undefined
  /** The latest options and state: the instance's once the api reads them, else the last read. */
  options: () => ImageCropperOptions
  view: () => ImageCropperPartView
  live: boolean
  root: Element | undefined
  /** The Image part: its `src` and `onLoadingStatusChange`. */
  image: { readonly props: Record<string, unknown> } | undefined
  /** The Field and Form the renderer last read (`ImageCropperFieldLink`). */
  field: FieldLike | undefined
  /** The value whose `initial` change the app was told of: its first change clears no errors. */
  initialValueKey: string | null
  labels: [Partial<ImageCropperLabels> | undefined, ImageCropperLabels] | undefined
}

/** The instance's state, as the attributes read it. */
export interface ImageCropperPartView {
  /** The controller's snapshot once the api subscribed; `null` before (the server). */
  readonly snapshot: ImageCropperSnapshot | null
  readonly box: ImageCropperBox
  readonly field: FieldState
  /** The Field label's id, which names the Root and the Area. */
  readonly labelId: string | undefined
  /** The Field's description and error ids, which describe the Area. */
  readonly describedBy: string | undefined
  /** Whether the Area has keyboard focus. */
  readonly focusVisible: boolean
}

type View = ImageCropperPartView

const labelsOf = (box: ImageCropperBox, labels: Partial<ImageCropperLabels> | undefined) => {
  if (!box.labels || box.labels[0] !== labels) box.labels = [labels, getImageCropperLabels(labels)]
  return box.labels[1]
}

const isCropperDisabled = (state: View, options: ImageCropperOptions) =>
  Boolean(state.field.disabled || options.disabled)

function paramsOf(box: ImageCropperBox): ImageCropperControllerParams {
  const options = box.options()
  const state = box.view()
  const image = () =>
    box.image?.props as
      | { src?: string | Blob; onLoadingStatusChange?: (status: ImageLoadingStatus) => void }
      | undefined
  return {
    value: options.value,
    defaultValue: options.defaultValue,
    zoom: options.zoom,
    defaultZoom: options.defaultZoom,
    rotation: options.rotation,
    defaultRotation: options.defaultRotation,
    flip: options.flip,
    defaultFlip: options.defaultFlip,
    get src() {
      return image()?.src
    },
    fixedArea: options.fixedArea,
    aspectRatio: options.aspectRatio,
    shape: options.shape,
    minWidth: options.minWidth,
    minHeight: options.minHeight,
    maxWidth: options.maxWidth,
    maxHeight: options.maxHeight,
    restrictToImage: options.restrictToImage,
    initialCoverage: options.initialCoverage,
    minZoom: options.minZoom,
    maxZoom: options.maxZoom,
    zoomStep: options.zoomStep,
    step: options.step,
    largeStep: options.largeStep,
    wheelZoom: options.wheelZoom,
    pinchZoom: options.pinchZoom,
    disabled: isCropperDisabled(state, options),
    readOnly: options.readOnly,
    labels: labelsOf(box, options.labels),
    locale: options.formatLocale,
    onValueChange(next, details) {
      box.initialValueKey = details.reason === 'initial' && next ? JSON.stringify(next) : null
      box.options().onValueChange?.(next, details)
    },
    onValueCommitted(next, details) {
      box.options().onValueCommitted?.(next, details)
      box.field?.validation.change(next)
    },
    onZoomChange: (next, details) => box.options().onZoomChange?.(next, details),
    onRotationChange: (next, details) => box.options().onRotationChange?.(next, details),
    onFlipChange: (next, details) => box.options().onFlipChange?.(next, details),
    onLoadingStatusChange: (status) => image()?.onLoadingStatusChange?.(status),
  }
}

/** The instance's controller, made with its state so the server renders its first model too. */
function controllerOf(state: View, options: ImageCropperOptions) {
  const { box } = state
  if (!box.live) {
    box.options = () => options
    box.view = () => state
  }
  box.controller ??= new ImageCropperController(() => paramsOf(box))
  return box.controller
}

const snapshotOf = (state: View, options: ImageCropperOptions) =>
  state.snapshot ?? controllerOf(state, options).getSnapshot()

/** The model the parts render: the controller's, once committed. */
export const getImageCropperPartModel = (state: View, options: ImageCropperOptions) =>
  snapshotOf(state, options).model

/** The crop as a string, `''` while there is none: what a renderer compares across commits. */
export const getImageCropperValueKey = (state: View, options: ImageCropperOptions) => {
  const { value } = getImageCropperPartModel(state, options)
  return value ? JSON.stringify(value) : ''
}

/** The Area's visually hidden instructions, its last child. */
export const getImageCropperInstructionsText = (state: View, options: ImageCropperOptions) => {
  const model = getImageCropperPartModel(state, options)
  return getImageCropperInstructionsProps(model, labelsOf(state.box, options.labels), undefined)
    .children as string
}

export interface ImageCropperApi {
  readonly controller: ImageCropperController
  /** The Field's state, label and description ids, written by the renderer in render. */
  setField(field: FieldState, labelId: string | undefined, describedBy: string | undefined): void
  /** Connects the controller to the Root's element and assigns `actionsRef`; returns the undo. */
  attachRoot(element: Element): () => void
  /** Focus entered (`true`) or left the Root. */
  focusChanged(focused: boolean, event?: Event): void
  /** Whether the Area has keyboard focus (`data-focus-visible`). */
  setFocusVisible(visible: boolean): void
}

/** Core's props of a part as attributes: the values React would write, and none for `undefined`. */
const toAttrs = (props: Props): Record<string, string | undefined> => {
  const out: Record<string, string | undefined> = {}
  for (const [key, value] of Object.entries(props)) {
    if (key === 'children' || key === 'id' || value == null) continue
    const name = key === 'tabIndex' ? 'tabindex' : key
    if (key === 'style') {
      out.style = styleToString(value as Record<string, unknown>)
    } else {
      out[name] = String(value)
    }
  }
  return out
}

const flag = (value: unknown) => (value ? '' : undefined)

const fieldAttrs = {
  'data-touched': (state: View) => flag(state.field.touched),
  'data-dirty': (state: View) => flag(state.field.dirty),
  'data-filled': (state: View) => flag(state.field.filled),
  'data-focused': (state: View) => flag(state.field.focused),
  'data-valid': (state: View) => flag(state.field.valid === true),
  'data-invalid': (state: View) => flag(state.field.valid === false),
}

const modelOf = getImageCropperPartModel
const dragging = (state: ImageCropperState) =>
  state.gesture === 'move' || state.gesture === 'resize'
const panning = (state: ImageCropperState) => state.gesture === 'pan' || state.gesture === 'pinch'

/** The Area's `aria-describedby`: its instructions, then the Field's description and error. */
const areaDescribedBy = {
  '~names': ['aria-describedby'],
  // The part it names, so the renderers give it an id (rule 13).
  '~ref': 'instructions',
  '~refs': ['instructions'],
  // The id registry a `ref` entry brings, which this escape reads.
  '~ids': /* @__PURE__ */ (ref('instructions') as unknown as { '~ids': unknown })['~ids'],
  compute: () => ({}),
  '~eval': (
    out: Record<string, string | undefined>,
    name: string,
    _entry: object,
    owner: {
      ids?: { resolve(target: string, key: unknown, tracker: unknown): string | undefined }
    },
    state: View,
    _options: unknown,
    _props: unknown,
    tracker: unknown,
  ) => {
    const ids = [owner.ids?.resolve('instructions', undefined, tracker), state.describedBy].filter(
      Boolean,
    )
    out[name] = ids.length ? ids.join(' ') : undefined
  },
} as unknown as AttrNames<View, ImageCropperOptions, object>

const AREA_NAMES = [
  'role',
  'tabindex',
  'aria-roledescription',
  'aria-labelledby',
  'aria-label',
  'aria-valuemin',
  'aria-valuemax',
  'aria-valuenow',
  'aria-valuetext',
  'aria-keyshortcuts',
  'aria-disabled',
  'aria-readonly',
  'style',
]

interface HandleProps {
  position: ImageCropperHandlePosition
}

/** A `keydown` or `keyup` as the controller reads it: the part's element is its target's owner. */
const keyEvent = (event: KeyboardEvent, el: Element): ImageCropperKeyboardEvent => ({
  key: event.key,
  shiftKey: event.shiftKey,
  altKey: event.altKey,
  ctrlKey: event.ctrlKey,
  metaKey: event.metaKey,
  target: getTarget(event),
  currentTarget: el,
  nativeEvent: event,
  preventDefault: () => event.preventDefault(),
})

const STATUS_PROPS = /* @__PURE__ */ toAttrs({
  ...getLiveRegionProps('polite'),
  style: visuallyHidden,
}) as Record<string, string>

const setActions = (
  target: ImageCropperOptions['actionsRef'],
  actions: ImageCropperActions | null,
) => {
  if (target) target.current = actions
}

function createApi(context: Context<any, any>): ImageCropperApi {
  const state = context.state as View
  const { box } = state
  box.options = () => context.options as ImageCropperOptions
  box.view = () => context.state as View
  box.live = true
  const controller = controllerOf(state, context.options as ImageCropperOptions)
  return {
    controller,
    attachRoot(element) {
      box.root = element
      const stop = controller.subscribe(() => context.set('snapshot', controller.getSnapshot()))
      controller.connect()
      context.set('snapshot', controller.getSnapshot())
      let actions = (context.options as ImageCropperOptions).actionsRef
      setActions(actions, controller.actions)
      const stopRef = context.instance.watch((tracker) => {
        const next = context.instance.view(tracker).options.actionsRef as typeof actions
        if (next === actions) return
        setActions(actions, null)
        actions = next
        setActions(actions, controller.actions)
      })
      return () => {
        stopRef()
        stop()
        controller.dispose()
        setActions(actions, null)
        if (box.root === element) box.root = undefined
      }
    },
    setField(field, labelId, describedBy) {
      const current = (context.state as View).field as unknown as Record<string, unknown>
      for (const key in field) {
        if (!Object.is(current[key], field[key as keyof FieldState])) {
          context.set('field', field)
          break
        }
      }
      context.set('labelId', labelId)
      context.set('describedBy', describedBy)
    },
    setFocusVisible: (visible) => context.set('focusVisible', visible),
    focusChanged(focused, event) {
      const link = links.get(context.instance)
      if (focused) {
        link?.focused(true)
        return
      }
      const root = box.root
      const next = (event as FocusEvent | undefined)?.relatedTarget as Element | null | undefined
      if (root && next && contains(root, next)) return
      const field = box.field
      field?.setTouched(true)
      link?.focused(false)
      if (field?.validationMode === 'onBlur') {
        field.validation.commit(
          modelOf(context.state as View, context.options as ImageCropperOptions).value,
        )
      }
    },
  }
}

const apiOf = (part: { api: unknown }) => part.api as ImageCropperApi

const links = new WeakMap<AnyInstance, ImageCropperFieldLink>()

/** What the Root read in its render: a group's input, with the labelable scope's own message ids. */
export interface ImageCropperFieldInput extends Omit<GroupFieldInput, 'labelable'> {
  readonly labelable: GroupFieldInput['labelable'] & { readonly messageIds: readonly string[] }
}

/**
 * An Image Cropper's side of its Field: the Root registers the crop with the Area (or the Root)
 * as the control, sets the Field filled while there is a crop and dirty once it differs from the
 * first crop, clears the Form's errors on a change that is not the automatic first crop, and
 * validates on each commit (`onValueCommitted`) and on blur in the `onBlur` mode. The renderer
 * calls `write(input)` in the Root's render under `holdWrites` and `sync(input)` on each commit,
 * with `input` as for a group (`ImageCropperFieldInput`, `id` the Root's id in its Field); `sync` also
 * applies the options to the controller (`controller.update()`).
 */
export class ImageCropperFieldLink {
  private input: ImageCropperFieldInput | undefined
  private key: string | undefined
  private first: ImageCropperCrop | null = null
  private registered: unknown[] | undefined
  private track: [unknown, (focused: boolean) => void] | undefined
  private disabled: boolean | undefined
  private readonly source = Symbol()
  private readonly controlRef: { readonly current: HTMLElement | null }

  constructor(private readonly instance: AnyInstance) {
    links.set(instance, this)
    const box = () => (instance.state as unknown as View).box
    this.controlRef = {
      get current() {
        const root = box().root as HTMLElement | undefined
        return root?.querySelector<HTMLElement>('[role="slider"]') ?? root ?? null
      },
    }
  }

  private get view() {
    return [
      this.instance.state as unknown as View,
      this.instance.options as ImageCropperOptions,
    ] as const
  }

  write(input: ImageCropperFieldInput) {
    const [state] = this.view
    state.box.field = input.field
    ;(this.instance.api as unknown as ImageCropperApi).setField(
      fieldStateOf(input.field, input.id, undefined),
      input.labelable.labelId,
      input.labelable.messageIds.join(' ') || undefined,
    )
  }

  /** The Root's focus, as the Field's focused state, owned while the Root holds it. */
  focused(focused: boolean) {
    const field = this.input?.field
    if (!field) return
    if (this.track?.[0] !== field.focusOwnerRef) {
      this.track = [
        field.focusOwnerRef,
        createFieldFocusTracker(
          () => isCropperDisabled(...this.view),
          field.focusOwnerRef as never,
          (next) => this.input?.field.setFocused(next),
        ),
      ]
    }
    this.track[1](focused)
  }

  /** A commit that follows the options a render gave: the instance has them before the link reads them. */
  commit(next: ImageCropperFieldInput, options: Record<string, unknown>) {
    this.instance.update(options as never)
    this.write(next)
    this.sync(next)
  }

  sync(next: ImageCropperFieldInput) {
    const last = this.input
    if (!last) this.instance.own(() => this.dispose())
    this.input = next
    const { field, form } = next
    const [state, options] = this.view
    state.box.field = field
    state.box.controller?.update()
    const { value } = modelOf(state, options)
    const key = value ? JSON.stringify(value) : ''
    const disabled = isCropperDisabled(state, options)
    if (this.first === null && value !== null) this.first = value

    if (last && last.field.registerFieldControl !== field.registerFieldControl) {
      last.field.registerFieldControl(this.source, undefined)
    }
    const registration = [field.registerFieldControl, disabled, next.id, options.name, key]
    if (!this.registered?.every((part, index) => Object.is(part, registration[index]))) {
      this.registered = registration
      field.registerFieldControl(
        this.source,
        disabled
          ? undefined
          : { controlRef: this.controlRef, id: next.id, name: options.name, value },
      )
    }
    if (!last || key !== this.key || last.field.setFilled !== field.setFilled) {
      field.setFilled(value !== null)
    }
    if (last && key !== this.key) {
      if (key !== state.box.initialValueKey) form.clearErrors(field.name ?? options.name)
      state.box.initialValueKey = null
      field.setDirty(this.first !== null && !isSameImageCropperCrop(value, this.first))
    }
    this.key = key
    if (last && disabled !== this.disabled) {
      this.focused(false)
      const root = state.box.root
      if (root && (root.getRootNode() as Document | ShadowRoot).activeElement === root) {
        this.focused(true)
      }
    }
    this.disabled = disabled
  }

  dispose() {
    const { input } = this
    if (!input) return
    this.focused(false)
    input.field.registerFieldControl(this.source, undefined)
    this.registered = undefined
    this.input = undefined
    this.key = undefined
  }
}

/**
 * Image Cropper as a primitive (01 · The primitive): the Root holding the hidden input after it,
 * the Viewport the Image is fitted in, the Area (a slider, with its visually hidden instructions
 * as its last child) that holds the Grid and the Handles, and the Status region.
 * `ImageCropperController` is its runtime, one per instance, made with the state so the server
 * renders its first model: the image and its object URL, the measuring, the gestures, the keys,
 * the commits, the announcements, the form reset and the actions. It is connected while the Root
 * is bound; its snapshot is the `snapshot` state key once the api subscribed. The Root is its
 * Field's control through `ImageCropperFieldLink`.
 */
export const imageCropperPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'image-cropper',
  options: imageCropperOptions,
  state: () => ({
    snapshot: null as ImageCropperSnapshot | null,
    box: {
      controller: undefined,
      options: () => ({}) as ImageCropperOptions,
      view: () => ({}) as View,
      live: false,
      root: undefined,
      image: undefined,
      field: undefined,
      initialValueKey: null,
      labels: undefined,
    } as ImageCropperBox,
    field: FIELD_STATE,
    labelId: undefined as string | undefined,
    describedBy: undefined as string | undefined,
    focusVisible: false,
  }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      props: {
        /** The author's `aria-labelledby`: the Root then takes no `labels.root`. */
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'group',
        id: (_, options) => options.id,
        'aria-labelledby': (state, _, props) => state.labelId ?? props['aria-labelledby'],
        'aria-label': (state, options, props) =>
          (state.labelId ?? props['aria-labelledby'])
            ? undefined
            : labelsOf(state.box, options.labels).root,
        'data-disabled': (state, options) => flag(isCropperDisabled(state, options)),
        'data-readonly': (state, options) => flag(modelOf(state, options).options.readOnly),
        'data-ready': (state, options) => flag(modelOf(state, options).ready),
        'data-dragging': (state, options) => flag(dragging(modelOf(state, options).state)),
        'data-panning': (state, options) => flag(panning(modelOf(state, options).state)),
        'data-fixed': (state, options) => flag(modelOf(state, options).options.fixedArea),
        'data-shape': (state, options) => modelOf(state, options).options.shape,
        'data-loading': (state, options) =>
          flag(modelOf(state, options).state.loadingStatus === 'loading'),
        'data-error': (state, options) =>
          flag(modelOf(state, options).state.loadingStatus === 'error'),
        ...fieldAttrs,
      },
      on: {
        focusin: (event, part) => apiOf(part).focusChanged(true, event),
        focusout: (event, part) => apiOf(part).focusChanged(false, event),
      },
      bind: (el, part) => apiOf(part).attachRoot(el),
      state: (state, options) => {
        const model = modelOf(state, options)
        return {
          ...getImageCropperRootState(model),
          disabled: isCropperDisabled(state, options),
          touched: state.field.touched,
          dirty: state.field.dirty,
          valid: state.field.valid,
          filled: state.field.filled,
          focused: state.field.focused,
        }
      },
    }),
    hiddenInput: slot({
      attrs: {
        type: 'hidden',
        name: (state, options) => state.field.name ?? options.name,
        value: (state, options) => {
          const model = modelOf(state, options)
          return getImageCropperFormValue(model.value, {
            rotation: model.state.rotation,
            flip: model.state.flip,
            zoom: model.state.zoom,
          })
        },
        disabled: (state, options) => flag(isCropperDisabled(state, options)),
      },
      bind: (el, part) => {
        const { controller } = apiOf(part)
        controller.setInputElement(el as HTMLInputElement)
        return () => controller.setInputElement(null)
      },
    }),
    viewport: slot({
      attrs: {
        style: (state, options) =>
          styleToString(
            getImageCropperViewportProps(modelOf(state, options)).style as Record<string, unknown>,
          ),
        'data-ready': (state, options) => flag(modelOf(state, options).ready),
        'data-dragging': (state, options) => flag(dragging(modelOf(state, options).state)),
        'data-panning': (state, options) => flag(panning(modelOf(state, options).state)),
        'data-zoomed': (state, options) => flag(modelOf(state, options).state.zoom > 1),
      },
      bind: (el, part) => {
        const { controller } = apiOf(part)
        controller.setViewportElement(el as HTMLElement)
        return () => controller.setViewportElement(null)
      },
      state: (state, options) => getImageCropperViewportState(modelOf(state, options)),
    }),
    image: slot({
      props: {
        src: /* @__PURE__ */ opt.value<string | Blob>({
          doc: 'The image: a URL, or a `Blob` or `File` shown through an object URL.',
        }),
        onLoadingStatusChange: /* @__PURE__ */ opt.callback<(status: ImageLoadingStatus) => void>({
          doc: 'Callback fired when the loading status changes.',
        }),
      },
      attrs: {
        draggable: 'false',
        style: (state, options) =>
          styleToString(
            getImageCropperImageProps(modelOf(state, options)).style as Record<string, unknown>,
          ),
        // After the author's `crossOrigin`: a browser that starts the request when `src` lands
        // would otherwise fetch without CORS.
        src: (state, options, props) =>
          typeof props.src === 'string' ? props.src : snapshotOf(state, options).src,
        'data-loading': (state, options) =>
          flag(modelOf(state, options).state.loadingStatus === 'loading'),
        'data-error': (state, options) =>
          flag(modelOf(state, options).state.loadingStatus === 'error'),
        'data-flip-horizontal': (state, options) =>
          flag(getImageCropperImageState(modelOf(state, options)).flipHorizontal),
        'data-flip-vertical': (state, options) =>
          flag(getImageCropperImageState(modelOf(state, options)).flipVertical),
      },
      bind: (el, part) => {
        const { controller } = apiOf(part)
        const { box } = part.state as View
        box.image = part
        // The source first: an image bound after the Root is checked against it.
        controller.update()
        controller.setImageElement(el as HTMLImageElement)
        const stop = part.watchProps?.(() => controller.update())
        return () => {
          stop?.()
          if (box.image === part) box.image = undefined
          controller.setImageElement(null)
        }
      },
      state: (state, options) => getImageCropperImageState(modelOf(state, options)),
    }),
    area: slot({
      attrs: {
        aria: /* @__PURE__ */ declaredNames(
          AREA_NAMES,
          (state: View, options: ImageCropperOptions) =>
            toAttrs(
              getImageCropperAreaProps(modelOf(state, options), {
                labels: labelsOf(state.box, options.labels),
                locale: options.formatLocale,
                labelledBy: state.labelId,
                describedBy: undefined,
              }),
            ),
        ),
        'aria-describedby': areaDescribedBy,
        'data-dragging': (state, options) => flag(dragging(modelOf(state, options).state)),
        'data-resizing': (state, options) =>
          flag(modelOf(state, options).state.gesture === 'resize'),
        'data-disabled': (state, options) => flag(modelOf(state, options).options.disabled),
        'data-readonly': (state, options) => flag(modelOf(state, options).options.readOnly),
        'data-shape': (state, options) => modelOf(state, options).options.shape,
        'data-fixed': (state, options) => flag(modelOf(state, options).options.fixedArea),
        'data-focus-visible': (state) => flag(state.focusVisible),
      },
      present: (state, options) => {
        const model = modelOf(state, options)
        return model.ready && model.value !== null
      },
      instant: true,
      on: {
        focus(event, { el, api }) {
          if (getTarget(event) !== el) return
          const { controller } = api as ImageCropperApi
          ;(api as ImageCropperApi).setFocusVisible(
            !controller.focusingOnPress && matchesFocusVisible(el),
          )
        },
        blur(event, { el, api }) {
          if (getTarget(event) === el) (api as ImageCropperApi).setFocusVisible(false)
        },
        keydown(event, { el, api }) {
          if (getTarget(event) === el) (api as ImageCropperApi).setFocusVisible(true)
          ;(api as ImageCropperApi).controller.handleKeyDown(keyEvent(event, el), 'area')
        },
        keyup(event, { el, api }) {
          ;(api as ImageCropperApi).controller.handleKeyUp(keyEvent(event, el))
        },
      },
      bind: (el, part) => {
        const { controller } = apiOf(part)
        controller.setAreaElement(el as HTMLElement)
        return () => {
          controller.setAreaElement(null)
          apiOf(part).setFocusVisible(false)
        }
      },
      state: (state, options) =>
        getImageCropperAreaState(modelOf(state, options), state.focusVisible),
    }),
    instructions: slot({
      attrs: {
        style: /* @__PURE__ */ styleToString(visuallyHiddenInput as Record<string, unknown>),
      },
    }),
    handle: slot({
      props: {
        position: /* @__PURE__ */ opt.value<ImageCropperHandlePosition>({
          required: true,
          doc: 'The edge or corner the handle resizes from, physical.',
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        style: (_, __, props) =>
          styleToString(
            getImageCropperHandleProps((props as HandleProps).position).style as Record<
              string,
              unknown
            >,
          ),
        'data-position': (_, __, props) => (props as HandleProps).position,
        'data-dragging': (state, options, props) =>
          flag(
            getImageCropperHandleState(modelOf(state, options), (props as HandleProps).position)
              .dragging,
          ),
        'data-disabled': (state, options) => flag(modelOf(state, options).options.disabled),
        'data-edge': (_, __, props) => flag(isImageCropperEdge((props as HandleProps).position)),
        'data-corner': (_, __, props) => flag(!isImageCropperEdge((props as HandleProps).position)),
      },
      present: (state, options) => !modelOf(state, options).options.fixedArea,
      instant: true,
      bind: (el, part) => {
        const { controller } = apiOf(part)
        let position = (part.props as HandleProps).position
        controller.setHandleElement(position, el as HTMLElement)
        const stop = part.watchProps?.(() => {
          const next = (part.props as HandleProps).position
          if (next === position) return
          controller.removeHandleElement(position, el as HTMLElement)
          position = next
          controller.setHandleElement(position, el as HTMLElement)
        })
        return () => {
          stop?.()
          controller.removeHandleElement(position, el as HTMLElement)
        }
      },
      state: (state, options, props) =>
        getImageCropperHandleState(modelOf(state, options), (props as HandleProps).position),
    }),
    grid: slot({
      props: {
        rows: /* @__PURE__ */ opt.number({
          default: 3,
          doc: 'The number of rows, written to `--grid-rows`.',
        }),
        columns: /* @__PURE__ */ opt.number({
          default: 3,
          doc: 'The number of columns, written to `--grid-columns`.',
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        style: (_, __, props) =>
          styleToString(
            getImageCropperGridProps(props.rows, props.columns).style as Record<string, unknown>,
          ),
        'data-rows': (_, __, props) => (props.rows ? String(props.rows) : undefined),
        'data-columns': (_, __, props) => (props.columns ? String(props.columns) : undefined),
        'data-dragging': (state, options) => flag(dragging(modelOf(state, options).state)),
        'data-resizing': (state, options) =>
          flag(modelOf(state, options).state.gesture === 'resize'),
      },
      state: (state, options, props) =>
        getImageCropperGridState(modelOf(state, options), props.rows, props.columns),
    }),
    status: slot({
      attrs: STATUS_PROPS,
      bind: (el, part) => {
        const { controller } = apiOf(part)
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const imageCropperTags = {
  root: 'div',
  hiddenInput: 'input',
  viewport: 'div',
  image: 'img',
  area: 'div',
  instructions: 'span',
  handle: 'div',
  grid: 'div',
  status: 'div',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const imageCropperSamples = {
  defaultFlip: [undefined, 'horizontal'],
  name: [undefined, 'avatar'],
}

export const imageCropperTree: PartTree = {
  component: 'ImageCropper',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Avatar'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: { value: 'value' },
        handlers: { onValueChange: 'value?' },
        children: [
          {
            part: 'Viewport',
            children: [
              { part: 'Image', props: { src: 'photo.png', alt: '' } },
              {
                part: 'Area',
                children: [
                  { part: 'Grid' },
                  { part: 'Handle', props: { position: 'top' } },
                  { part: 'Handle', props: { position: 'right' } },
                  { part: 'Handle', props: { position: 'bottom' } },
                  { part: 'Handle', props: { position: 'left' } },
                  { part: 'Handle', props: { position: 'top-left' } },
                  { part: 'Handle', props: { position: 'bottom-right' } },
                ],
              },
            ],
          },
          { part: 'Status' },
        ],
      },
      { part: 'Field.Description', children: ['Drag to crop'] },
    ],
  },
}
