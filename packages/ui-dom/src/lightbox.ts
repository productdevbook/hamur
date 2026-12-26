import { composingKey } from './popups/event'
import {
  BASE_UI_SWIPE_IGNORE_SELECTOR,
  DEFAULT_SWIPE_IGNORE_SELECTOR,
  LIGHTBOX_DEFAULTS,
  LIGHTBOX_MISSING_ALT_WARNING,
  LIGHTBOX_VALUE_REASONS,
  LIGHTBOX_ZOOM_REASONS,
  REASONS,
  clampLightboxValue,
  clampLightboxZoom,
  clampPan,
  createChangeEventDetails,
  getFittedBox,
  getLightboxControlState,
  getLightboxDirection,
  getLightboxDismissProgress,
  getLightboxDoubleTapZoom,
  getLightboxKeyAction,
  getLightboxLabels,
  getLightboxOrigin,
  getLightboxPositionText,
  getLightboxSizes,
  getLightboxSlideOffset,
  getLightboxStatusText,
  getLightboxSwipeRelease,
  getLightboxWindow,
  getLightboxZoomText,
  getSwipeReleaseVelocity,
  hasLightboxMissingAlt,
  recordDragSample,
  shouldLightboxSwipeClose,
} from '@hamur/ui-core'
import type {
  ImageLoadingStatus,
  LightboxDirection,
  LightboxGesture,
  LightboxItem,
  LightboxLabels,
  LightboxWheelZoom,
  PanZoomPoint,
  SwipeDragSample,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type { Context, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { createLogOnce } from '@hamur/ui-utils/createLogOnce'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { createMediaQuerySource } from './media-query'
import { DialogHandle, dialogPrimitive, dialogSlots, dialogState } from './dialog'
import type { DialogRuntime } from './dialog'
import { LiveStatus } from './live-status'
import { afterAnimations } from './popups/animations'
import { on } from './popups/popupSlots'
import type { PopupPart } from './popups/popupRuntime'
import { Timeout } from './popups/timeout'

export type {
  LightboxChangeEventDetails,
  LightboxItem,
  LightboxLabels,
  LightboxOrientation,
  LightboxPlayingChangeEventDetails,
  LightboxWheelZoom,
  LightboxZoomChangeEventDetails,
} from '@hamur/ui-core'

type Props = Record<string, any>
type Cleanup = (() => void) | void | undefined

const warnOnce = createLogOnce('warn')
const dialog = dialogPrimitive.definition
const value = <T>() => /* @__PURE__ */ opt.value<T>()

/** What `actionsRef` holds while the Root is mounted. */
export interface LightboxRootActions {
  /** Opens the viewer, at `index` when given. */
  open(index?: number): void
  close(): void
  goTo(index: number): void
  next(): void
  previous(): void
  /** Zooms the current image, about `point` (Viewport px from its top left) when given. */
  zoomTo(zoom: number, point?: PanZoomPoint): void
  play(): void
  stop(): void
  /** Ends the closing phase after an externally controlled closing animation. */
  unmount(): void
}

const lightboxOptions = /* @__PURE__ */ defineOptions({
  open: value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: value<{ current: LightboxRootActions | null } | undefined>(),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  handle: value<LightboxHandle | undefined>(),
  disablePointerDismissal: /* @__PURE__ */ opt.boolean({ default: false }),
  items: /* @__PURE__ */ opt.value<readonly LightboxItem[]>({ default: [] }),
  value: /* @__PURE__ */ opt.number({
    controlled: true,
    default: LIGHTBOX_DEFAULTS.value,
    reasons: LIGHTBOX_VALUE_REASONS,
    doc: 'The index of the item shown, 0-based. Use when controlled.',
  }),
  onValueChangeComplete: /* @__PURE__ */ opt.callback<(value: number) => void>(),
  loop: /* @__PURE__ */ opt.boolean({ default: LIGHTBOX_DEFAULTS.loop }),
  preload: /* @__PURE__ */ opt.number({ default: LIGHTBOX_DEFAULTS.preload }),
  zoom: /* @__PURE__ */ opt.number({
    controlled: true,
    default: LIGHTBOX_DEFAULTS.zoom,
    reasons: LIGHTBOX_ZOOM_REASONS,
    doc: 'The zoom of the current image, 1 being fitted. Use when controlled.',
  }),
  minZoom: /* @__PURE__ */ opt.number({ default: LIGHTBOX_DEFAULTS.minZoom }),
  maxZoom: /* @__PURE__ */ opt.number({ default: LIGHTBOX_DEFAULTS.maxZoom }),
  zoomStep: /* @__PURE__ */ opt.number({ default: LIGHTBOX_DEFAULTS.zoomStep }),
  wheelZoom: /* @__PURE__ */ opt.enum(['ctrl', 'always', 'never'] as const, {
    default: LIGHTBOX_DEFAULTS.wheelZoom,
  }),
  pinchZoom: /* @__PURE__ */ opt.boolean({ default: LIGHTBOX_DEFAULTS.pinchZoom }),
  doubleTapZoom: /* @__PURE__ */ opt.boolean({ default: LIGHTBOX_DEFAULTS.doubleTapZoom }),
  swipe: /* @__PURE__ */ opt.boolean({ default: LIGHTBOX_DEFAULTS.swipe }),
  swipeToClose: /* @__PURE__ */ opt.boolean({ default: LIGHTBOX_DEFAULTS.swipeToClose }),
  autoplayInterval: /* @__PURE__ */ opt.number({ default: LIGHTBOX_DEFAULTS.autoplayInterval }),
  playing: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: LIGHTBOX_DEFAULTS.playing,
    reasons: [
      REASONS.autoplayPress,
      REASONS.autoplay,
      REASONS.imperativeAction,
      REASONS.reducedMotion,
      REASONS.none,
      ...LIGHTBOX_VALUE_REASONS,
      ...LIGHTBOX_ZOOM_REASONS,
    ],
    doc: 'Whether the slideshow runs. Use when controlled.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
    default: LIGHTBOX_DEFAULTS.orientation,
  }),
  labels: value<Partial<LightboxLabels> | undefined>(),
  /** What the renderer gives the popup layer (`flushSync`, the enclosing dialog). */
  renderer: /* @__PURE__ */ opt.value<Props | undefined>({ internal: true }),
})

type Options = ResolvedOptions<typeof lightboxOptions>

export const lightboxState = (options: Options) => ({
  ...dialogState(options as never),
  hydrated: false,
  rtl: false,
  fullscreenEnabled: false,
  fullscreen: false,
  gesture: 'none' as LightboxGesture,
  direction: null as LightboxDirection | null,
  statuses: {} as Readonly<Record<number, ImageLoadingStatus>>,
  largest: {} as Readonly<Record<number, number>>,
  viewport: { width: 0, height: 0 },
  titled: 0,
  focusedThumbnail: null as number | null,
})

interface View {
  readonly rtl: boolean
  readonly open: boolean
  readonly mounted: boolean
  readonly transitionStatus: string | undefined
  readonly value: number
  readonly zoom: number
  readonly playing: boolean
  readonly fullscreen: boolean
  readonly fullscreenEnabled: boolean
  readonly gesture: LightboxGesture
  readonly direction: LightboxDirection | null
  readonly statuses: Readonly<Record<number, ImageLoadingStatus>>
  readonly largest: Readonly<Record<number, number>>
  readonly viewport: { width: number; height: number }
  readonly titled: number
  readonly focusedThumbnail: number | null
}

const count = (options: Options) => options.items.length
const current = (state: View, options: Options) => clampLightboxValue(state.value, count(options))
const zoomOf = (state: View, options: Options) =>
  clampLightboxZoom(state.zoom, options.minZoom, options.maxZoom)
const zoomed = (state: View, options: Options) => zoomOf(state, options) > 1
const labelsOf = /* @__PURE__ */ (() => {
  let last: Partial<LightboxLabels> | undefined
  let made = getLightboxLabels(undefined)
  return (options: Options) => {
    if (options.labels !== last) {
      last = options.labels
      made = getLightboxLabels(last)
    }
    return made
  }
})()
const statusOf = (state: View, index: number) => state.statuses[index] ?? 'loading'
const isImage = (item: LightboxItem | undefined) =>
  item != null && (item.type ?? 'image') === 'image'
const currentIsLoadedImage = (state: View, options: Options) => {
  const index = current(state, options)
  return isImage(options.items[index]) && statusOf(state, index) === 'loaded'
}

type ControlName =
  | 'previous'
  | 'next'
  | 'zoomIn'
  | 'zoomOut'
  | 'autoplayControl'
  | 'fullscreenButton'
type ButtonProps = { disabled?: boolean; nativeButton?: boolean; focusableWhenDisabled?: boolean }

const controlDisabled: Record<ControlName, (state: View, options: Options) => boolean> = {
  previous: (state, options) =>
    getLightboxControlState('previous', state.value, count(options), options.loop).disabled,
  next: (state, options) =>
    getLightboxControlState('next', state.value, count(options), options.loop).disabled,
  zoomIn: (state, options) =>
    !currentIsLoadedImage(state, options) || zoomOf(state, options) >= options.maxZoom,
  zoomOut: (state, options) =>
    !currentIsLoadedImage(state, options) || zoomOf(state, options) <= options.minZoom,
  autoplayControl: (_, options) => count(options) < 2,
  fullscreenButton: (state) => !state.fullscreenEnabled,
}

const isControlDisabled =
  (control: ControlName) => (state: View, options: Options, props: ButtonProps) =>
    Boolean(props.disabled) || controlDisabled[control](state, options)

const controlProps = () => ({
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  focusableWhenDisabled: /* @__PURE__ */ opt.boolean({ default: true }),
  nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
})

const controlPressable = (control: ControlName) =>
  /* @__PURE__ */ pressable({
    slot: control,
    disabled: (state: View, options: Options, props: ButtonProps) =>
      isControlDisabled(control)(state, options, props),
    native: (_: unknown, props: ButtonProps) => props.nativeButton ?? true,
    focusableWhenDisabled: (_: unknown, props: ButtonProps) => props.focusableWhenDisabled ?? true,
  })

const controlName: Record<ControlName, (state: View, options: Options) => string> = {
  previous: (_, options) => labelsOf(options).previous,
  next: (_, options) => labelsOf(options).next,
  zoomIn: (_, options) => labelsOf(options).zoomIn,
  zoomOut: (_, options) => labelsOf(options).zoomOut,
  autoplayControl: (state, options) =>
    state.playing ? labelsOf(options).autoplayStop : labelsOf(options).autoplayStart,
  fullscreenButton: (state, options) =>
    state.fullscreen ? labelsOf(options).fullscreenExit : labelsOf(options).fullscreenEnter,
}

const controlSlot = (control: ControlName, extra: Props = {}) => ({
  props: controlProps(),
  attrs: {
    'aria-label': (state: View, options: Options) => controlName[control](state, options),
    'data-disabled': (state: View, options: Options, props: ButtonProps) =>
      on(isControlDisabled(control)(state, options, props)),
    ...extra,
  },
  press: ({ api, state, options, props }: Props, event: Event) => {
    if (!isControlDisabled(control)(state, options, props)) lightboxOf(api).press(control, event)
  },
  state: (state: View, options: Options, props: ButtonProps) => ({
    disabled: isControlDisabled(control)(state, options, props),
  }),
})

const indexProp = () => /* @__PURE__ */ opt.number({ required: true })
type IndexProps = { index: number }

const slideStyle = (state: View, options: Options, index: number) => {
  const offset = getLightboxSlideOffset(
    index,
    current(state, options),
    count(options),
    options.loop,
  )
  const isCurrent = offset === 0
  const swipe = 'var(--lightbox-swipe-offset, 0px)'
  const vertical = options.orientation === 'vertical'
  if (isCurrent && state.gesture === 'dismiss') {
    return `transform: translate3d(0px, ${swipe}, 0px);`
  }
  const position = !vertical && state.rtl ? -offset : offset
  const along = `calc(${position * 100}% + ${state.gesture === 'swipe' ? swipe : '0px'})`
  return vertical
    ? `transform: translate3d(0px, ${along}, 0px);`
    : `transform: translate3d(${along}, 0px, 0px);`
}

/**
 * The Image's `sizes`: computed from the item's size and the Viewport once measured, only upward;
 * the item's own before that.
 */
const sizesOf = (state: View, options: Options, index: number) => {
  const item = options.items[index]
  if (!item) return undefined
  const zoom = index === current(state, options) ? zoomOf(state, options) : 1
  return getLightboxSizes(item, state.viewport, zoom, state.largest[index] ?? 0).sizes
}

const lightboxSlots = (slot: any) => {
  const base = dialogSlots('dialog')(slot)
  const { 'aria-describedby': _described, ...popupOwnAttrs } = base.popup.attrs
  return {
    trigger: slot({
      ...base.trigger,
      props: {
        key: base.trigger.props.key,
        disabled: base.trigger.props.disabled,
        nativeButton: base.trigger.props.nativeButton,
        handle: base.trigger.props.handle,
        index: /* @__PURE__ */ opt.number({ default: 0 }),
      },
      attrs: {
        ...base.trigger.attrs,
        'data-index': (_: View, __: Options, props: IndexProps) => String(props.index ?? 0),
        'data-current': (state: View, options: Options, props: IndexProps) =>
          on(state.open && current(state, options) === (props.index ?? 0)),
      },
      press: (part: any, event: Event) =>
        lightboxOf(part.api).triggerPress(event, part.el, part.props),
      bind: (el: Element, part: any) => lightboxOf(part.api).bindLightboxTrigger(el, part),
    }),
    portal: base.portal,
    backdrop: base.backdrop,
    popup: slot({
      ...base.popup,
      attrs: {
        ...popupOwnAttrs,
        'aria-modal': 'true',
        'aria-labelledby': /* @__PURE__ */ ref(
          'title',
          undefined,
          (state: View) => state.titled > 0,
        ),
        'aria-label': (state: View, options: Options) =>
          state.titled > 0 ? undefined : labelsOf(options).dialog,
        'data-zoomed': (state: View, options: Options) => on(zoomed(state, options)),
        'data-swiping': (state: View) => on(state.gesture === 'swipe'),
        'data-dismissing': (state: View) => on(state.gesture === 'dismiss'),
        'data-playing': (state: View) => on(state.playing),
        'data-fullscreen': (state: View) => on(state.fullscreen),
      },
      on: {
        ...base.popup.on,
        keydown: (event: Event, part: any) => {
          lightboxOf(part.api).popupEvent('keydown', event)
          lightboxOf(part.api).keydown(event as KeyboardEvent)
        },
      },
      bind: (el: Element, part: any) =>
        lightboxOf(part.api).bindLightboxPopup(el as HTMLElement, part),
      state: (state: View, options: Options) => ({
        open: state.open,
        transitionStatus: state.transitionStatus,
        nested: (state as Props).nested,
        nestedDialogOpen: (state as Props).nestedDialogs > 0,
        zoomed: zoomed(state, options),
        swiping: state.gesture === 'swipe',
        dismissing: state.gesture === 'dismiss',
        playing: state.playing,
        fullscreen: state.fullscreen,
      }),
    }),
    title: slot({
      ...base.title,
      bind: (_: Element, part: any) => lightboxOf(part.api).countTitle(),
    }),
    close: slot({
      ...base.close,
      bind: (el: Element, part: any) => lightboxOf(part.api).nameControl(el, 'close'),
    }),
    previous: slot(controlSlot('previous', { 'aria-controls': /* @__PURE__ */ ref('viewport') })),
    next: slot(controlSlot('next', { 'aria-controls': /* @__PURE__ */ ref('viewport') })),
    zoomIn: slot(controlSlot('zoomIn')),
    zoomOut: slot(controlSlot('zoomOut')),
    autoplayControl: slot(
      controlSlot('autoplayControl', {
        'data-playing': (state: View) => on(state.playing),
      }),
    ),
    fullscreenButton: slot(
      controlSlot('fullscreenButton', {
        'data-fullscreen': (state: View) => on(state.fullscreen),
      }),
    ),
    value: slot({
      bind: (el: Element, part: any) => lightboxOf(part.api).bindValue(el as HTMLElement),
      state: (state: View, options: Options) => ({
        value: current(state, options),
        count: count(options),
      }),
    }),
    viewport: slot({
      attrs: {
        'data-zoomed': (state: View, options: Options) => on(zoomed(state, options)),
        'data-swiping': (state: View) => on(state.gesture === 'swipe'),
        'data-orientation': (_: View, options: Options) => options.orientation,
      },
      bind: (el: Element, part: any) => lightboxOf(part.api).bindViewport(el as HTMLElement),
      state: (state: View, options: Options) => ({
        zoomed: zoomed(state, options),
        swiping: state.gesture === 'swipe',
        orientation: options.orientation,
      }),
    }),
    slide: slot({
      props: { index: indexProp() },
      attrs: {
        role: 'group',
        'aria-roledescription': (_: View, options: Options) => labelsOf(options).slide,
        'aria-label': (_: View, options: Options, props: IndexProps) =>
          getLightboxPositionText(labelsOf(options).slideName, props.index, count(options)),
        inert: (state: View, options: Options, props: IndexProps) =>
          on(current(state, options) !== props.index),
        style: (state: View, options: Options, props: IndexProps) =>
          slideStyle(state, options, props.index),
        'data-index': (_: View, __: Options, props: IndexProps) => String(props.index),
        'data-current': (state: View, options: Options, props: IndexProps) =>
          on(current(state, options) === props.index),
        'data-direction': (state: View) => state.direction ?? undefined,
        'data-status': (state: View, _: Options, props: IndexProps) => statusOf(state, props.index),
      },
      bind: (el: Element, part: any) =>
        lightboxOf(part.api).bindSlide(el as HTMLElement, () => (part.props as IndexProps).index),
      state: (state: View, options: Options, props: IndexProps) => ({
        index: props.index,
        current: current(state, options) === props.index,
        direction: state.direction,
        status: statusOf(state, props.index),
      }),
    }),
    image: slot({
      props: { index: indexProp() },
      attrs: {
        src: (_: View, options: Options, props: IndexProps) => options.items[props.index]?.src,
        srcset: (_: View, options: Options, props: IndexProps) =>
          options.items[props.index]?.srcSet,
        sizes: (state: View, options: Options, props: IndexProps) =>
          sizesOf(state, options, props.index),
        alt: (_: View, options: Options, props: IndexProps) =>
          options.items[props.index]?.alt ?? '',
        width: (_: View, options: Options, props: IndexProps) => {
          const width = options.items[props.index]?.width
          return width ? String(width) : undefined
        },
        height: (_: View, options: Options, props: IndexProps) => {
          const height = options.items[props.index]?.height
          return height ? String(height) : undefined
        },
        decoding: 'async',
        loading: 'eager',
        fetchpriority: (state: View, options: Options, props: IndexProps) =>
          current(state, options) === props.index ? 'high' : 'low',
        draggable: 'false',
        'data-status': (state: View, _: Options, props: IndexProps) => statusOf(state, props.index),
        'data-zoomed': (state: View, options: Options, props: IndexProps) =>
          on(current(state, options) === props.index && zoomed(state, options)),
      },
      bind: (el: Element, part: any) =>
        lightboxOf(part.api).bindImage(
          el as HTMLImageElement,
          () => (part.props as IndexProps).index,
        ),
      state: (state: View, options: Options, props: IndexProps) => ({
        index: props.index,
        status: statusOf(state, props.index),
        zoomed: current(state, options) === props.index && zoomed(state, options),
      }),
    }),
    caption: slot({
      props: { index: indexProp() },
      bind: (el: Element, part: any) =>
        lightboxOf(part.api).bindCaption(el as HTMLElement, () => (part.props as IndexProps).index),
      state: (_: View, __: Options, props: IndexProps) => ({ index: props.index }),
    }),
    thumbnails: slot({
      attrs: {
        role: 'toolbar',
        'aria-label': (_: View, options: Options) => labelsOf(options).thumbnails,
        'aria-orientation': (_: View, options: Options) =>
          options.orientation === 'vertical' ? 'vertical' : undefined,
        'data-orientation': (_: View, options: Options) => options.orientation,
      },
      on: {
        keydown: (event: Event, part: any) =>
          lightboxOf(part.api).thumbnailsKeydown(event as KeyboardEvent, part.el),
        focusout: (event: Event, part: any) => {
          const next = (event as FocusEvent).relatedTarget as Element | null
          if (!contains(part.el, next)) lightboxOf(part.api).focusThumbnail(null)
        },
      },
      bind: (el: Element, part: any) => lightboxOf(part.api).bindThumbnails(el as HTMLElement),
      state: (_: View, options: Options) => ({ orientation: options.orientation }),
    }),
    thumbnail: slot({
      props: {
        index: indexProp(),
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
      },
      attrs: {
        type: (_: View, __: Options, props: Props) => (props.nativeButton ? 'button' : undefined),
        role: (_: View, __: Options, props: Props) => (props.nativeButton ? undefined : 'button'),
        tabindex: (state: View, options: Options, props: IndexProps) => {
          const stop =
            state.focusedThumbnail == null
              ? current(state, options) === props.index
              : state.focusedThumbnail === props.index
          return stop ? '0' : '-1'
        },
        'aria-current': (state: View, options: Options, props: IndexProps) =>
          current(state, options) === props.index ? 'true' : undefined,
        'data-current': (state: View, options: Options, props: IndexProps) =>
          on(current(state, options) === props.index),
        'data-index': (_: View, __: Options, props: IndexProps) => String(props.index),
      },
      on: {
        focus: (_: Event, part: any) =>
          lightboxOf(part.api).focusThumbnail((part.props as IndexProps).index),
      },
      press: (part: any, event: Event) =>
        lightboxOf(part.api).goTo((part.props as IndexProps).index, REASONS.itemPress, event),
      bind: (el: Element, part: any) =>
        lightboxOf(part.api).bindThumbnail(
          el as HTMLElement,
          () => (part.props as IndexProps).index,
        ),
      state: (state: View, options: Options, props: IndexProps) => ({
        index: props.index,
        current: current(state, options) === props.index,
      }),
    }),
  }
}

// ---------------------------------------------------------------------------------------------
// The runtime
// ---------------------------------------------------------------------------------------------

const IGNORED_KEY_TARGETS =
  'input:not([type="button"],[type="checkbox"],[type="submit"],[type="reset"]),textarea,select,[contenteditable]:not([contenteditable="false"]),[role="slider"],[role="textbox"],video,audio,[data-base-ui-swipe-ignore]'
const IGNORED_GESTURE_TARGETS = `${DEFAULT_SWIPE_IGNORE_SELECTOR},${BASE_UI_SWIPE_IGNORE_SELECTOR},video,audio,[contenteditable]:not([contenteditable="false"])`
const DOUBLE_TAP_MS = 300
const DOUBLE_TAP_DISTANCE = 30
const MOVE_SLOP = 8
const WHEEL_IDLE_MS = 200
const NOOP = () => {}

interface Pointer {
  x: number
  y: number
}

interface Gesture {
  kind: 'pending' | 'swipe' | 'dismiss' | 'pan' | 'pinch'
  pointerId: number
  pointerType: string
  start: Pointer
  startPan: PanZoomPoint
  startTime: number
  moved: boolean
  sample: { lastSample: SwipeDragSample | null; hasStationarySample: boolean; velocity: Pointer }
  pinch?: { distance: number; zoom: number; midpoint: Pointer; pan: PanZoomPoint }
}

const made = new WeakMap<DialogRuntime, LightboxRuntime>()
/** The Values whose text is the position this module wrote, kept when an element binds again. */
const positioned = new WeakSet<Element>()

function createLightboxRuntime(runtime: DialogRuntime, context: Context<any, any>) {
  const { store } = runtime
  const options = () => context.options as Options
  const state = () => context.state as unknown as View
  const set = (key: string, next: unknown) => context.set(key as never, next as never)
  const items = () => options().items
  const index = () => clampLightboxValue(state().value, items().length)
  const zoom = () => clampLightboxZoom(state().zoom, options().minZoom, options().maxZoom)
  const isOpen = () => store.select('open') as boolean
  const labels = () => labelsOf(options())

  const triggers = new Map<Element, () => number>()
  const slides = new Map<HTMLElement, () => number>()
  const images = new Map<HTMLImageElement, () => number>()
  const thumbnails = new Map<HTMLElement, () => number>()
  const natural = new Map<number, { width: number; height: number }>()
  const liveStatus = new LiveStatus()
  let popup: HTMLElement | null = null
  let viewport: HTMLElement | null = null
  let describer: HTMLElement | null = null
  let pan: PanZoomPoint = { x: 0, y: 0 }
  let gesture: Gesture | null = null
  const pointers = new Map<number, Pointer>()
  let lastTap: { time: number; x: number; y: number } | null = null
  let wheelLocked = false
  let cancelWheel: (() => void) | undefined
  const autoplay = new Timeout()
  let suppressClick = false

  const rtl = () => {
    const element = popup ?? viewport
    return element ? ownerWindow(element).getComputedStyle(element).direction === 'rtl' : false
  }

  // -------------------------------------------------------------------------------------------
  // Changes
  // -------------------------------------------------------------------------------------------

  function changeValue(next: number, reason: string, event?: Event, trigger?: Element) {
    const total = items().length
    if (total === 0) return false
    const target = clampLightboxValue(next, total)
    if (target === index() && reason !== REASONS.triggerPress) return false
    return context.change('value' as never, target as never, { reason, event, trigger } as never)
  }

  function changeZoom(next: number, reason: string, event?: Event, point?: PanZoomPoint) {
    const target = clampLightboxZoom(next, options().minZoom, options().maxZoom)
    const before = zoom()
    if (target === before) return false
    const geometry = measure()
    if (geometry) {
      const at = point ?? { x: geometry.box.width / 2, y: geometry.box.height / 2 }
      pan = zoomedPan(geometry, before, target, at)
    }
    const changed = context.change('zoom' as never, target as never, { reason, event } as never)
    if (!changed) return false
    if (zoom() <= 1) pan = { x: 0, y: 0 }
    applyTransform()
    if (reason !== REASONS.wheel && reason !== REASONS.pinch) {
      stopPlaying(reason as never, event)
    }
    return true
  }

  function changePlaying(next: boolean, reason: string, event?: Event) {
    if (state().playing === next) return
    context.change('playing' as never, next as never, { reason, event } as never)
  }

  function stopPlaying(reason: string, event?: Event) {
    if (state().playing) changePlaying(false, reason, event)
  }

  function goTo(next: number, reason: string, event?: Event, trigger?: Element) {
    if (!changeValue(next, reason, event, trigger)) return
    if (reason !== REASONS.autoplay) stopPlaying(reason, event)
  }

  function step(control: 'previous' | 'next', reason: string, event?: Event, trigger?: Element) {
    const target = getLightboxControlState(control, state().value, items().length, options().loop)
    if (!target.disabled) goTo(target.value, reason, event, trigger)
  }

  function requestZoom(next: number, reason: string, event?: Event) {
    const before = zoom()
    const slide = index()
    if (!changeZoom(next, reason, event)) return
    context.timeout(() => {
      if (isOpen() && index() === slide && zoom() !== before) {
        liveStatus.announce(getLightboxZoomText(labels(), zoom()))
      }
    }, 0)
  }

  function zoomStep(direction: 1 | -1, reason: string, event?: Event) {
    requestZoom(zoom() + direction * options().zoomStep, reason, event)
  }

  // -------------------------------------------------------------------------------------------
  // The geometry of the current image
  // -------------------------------------------------------------------------------------------

  function currentImage() {
    for (const [element, of] of images) if (of() === index() && element.isConnected) return element
    return null
  }

  function currentSlide() {
    for (const [element, of] of slides) if (of() === index() && element.isConnected) return element
    return null
  }

  function sizeOf(at: number, image?: HTMLImageElement | null) {
    const item = items()[at]
    if (item?.width && item.height) return { width: item.width, height: item.height }
    const known = natural.get(at)
    if (known) return known
    if (image && image.naturalWidth > 0) {
      return { width: image.naturalWidth, height: image.naturalHeight }
    }
    return null
  }

  /** The current Image's box (untransformed, in Viewport px) and its image size. */
  function measure() {
    const image = currentImage()
    if (!image || !viewport) return null
    const size = sizeOf(index(), image)
    if (!size) return null
    const box = { width: image.offsetWidth, height: image.offsetHeight, left: 0, top: 0 }
    if (!(box.width > 0) || !(box.height > 0)) return null
    const imageRect = image.getBoundingClientRect()
    const viewportRect = viewport.getBoundingClientRect()
    // The untransformed box's top left in Viewport px: the transformed box minus the transform.
    const centre = {
      x: imageRect.left - viewportRect.left + imageRect.width / 2 - pan.x,
      y: imageRect.top - viewportRect.top + imageRect.height / 2 - pan.y,
    }
    const offset = { x: centre.x - box.width / 2, y: centre.y - box.height / 2 }
    return { image, size, box, offset }
  }

  function zoomedPan(
    geometry: NonNullable<ReturnType<typeof measure>>,
    from: number,
    to: number,
    point: PanZoomPoint,
    target?: PanZoomPoint,
  ) {
    const { box, size, offset } = geometry
    const fitted = getFittedBox(box, size)
    const local = { x: point.x - offset.x, y: point.y - offset.y }
    const localTarget = target ? { x: target.x - offset.x, y: target.y - offset.y } : local
    // The image point under `local` now, about the box's centre.
    const centre = { x: box.width / 2 + pan.x, y: box.height / 2 + pan.y }
    const imageX = (local.x - centre.x) / (fitted.scale * from)
    const imageY = (local.y - centre.y) / (fitted.scale * from)
    const next = {
      x: localTarget.x - box.width / 2 - imageX * fitted.scale * to,
      y: localTarget.y - box.height / 2 - imageY * fitted.scale * to,
    }
    return clampPan(next, box, size, to, true)
  }

  function clampCurrentPan(next: PanZoomPoint) {
    const image = currentImage()
    const size = sizeOf(index(), image)
    if (!image || !size) return { x: 0, y: 0 }
    return clampPan(
      next,
      { width: image.offsetWidth, height: image.offsetHeight },
      size,
      zoom(),
      true,
    )
  }

  function applyTransform() {
    for (const [element, of] of images) {
      const own = of() === index()
      const scale = own ? zoom() : 1
      const offset = own && scale > 1 ? pan : { x: 0, y: 0 }
      element.style.setProperty('--lightbox-zoom', String(scale))
      element.style.setProperty('--lightbox-pan-x', `${offset.x}px`)
      element.style.setProperty('--lightbox-pan-y', `${offset.y}px`)
    }
  }

  function setSwipe(offset: number | null, progress = 0) {
    if (viewport) {
      if (offset == null) viewport.style.removeProperty('--lightbox-swipe-offset')
      else viewport.style.setProperty('--lightbox-swipe-offset', `${offset}px`)
    }
    popup?.style.setProperty('--lightbox-swipe-progress', String(progress))
  }

  // -------------------------------------------------------------------------------------------
  // The open animation's origin (5.3, option A)
  // -------------------------------------------------------------------------------------------

  function triggerOf(at: number) {
    for (const [element, of] of triggers) if (of() === at && element.isConnected) return element
    return null
  }

  function writeOrigin(image: HTMLImageElement) {
    const transition = state().transitionStatus
    const own = images.get(image)?.() === index()
    if (!own || (transition !== 'starting' && transition !== 'ending')) {
      image.style.removeProperty('--lightbox-origin-transform')
      image.style.removeProperty('--lightbox-origin-clip')
      return
    }
    const trigger = triggerOf(index())
    const view = trigger ? ownerDocument(trigger).defaultView : null
    const thumb = (trigger?.querySelector('img') ?? trigger) as HTMLElement | null
    const size = sizeOf(index(), image)
    const rect = thumb?.getBoundingClientRect()
    const inView =
      rect != null &&
      view != null &&
      rect.width > 0 &&
      rect.bottom > 0 &&
      rect.right > 0 &&
      rect.top < view.innerHeight &&
      rect.left < view.innerWidth
    if (!thumb || !size || !inView) {
      image.setAttribute('data-origin', 'none')
      return
    }
    const box = image.getBoundingClientRect()
    const fitted = getFittedBox({ width: box.width, height: box.height, left: 0, top: 0 }, size)
    const origin = getLightboxOrigin(
      { x: rect.left, y: rect.top, width: rect.width, height: rect.height },
      { x: box.left, y: box.top, width: box.width, height: box.height },
      fitted,
      view!.getComputedStyle(thumb).objectFit || 'fill',
    )
    if (!origin) {
      image.setAttribute('data-origin', 'none')
      return
    }
    image.setAttribute('data-origin', 'thumbnail')
    image.style.setProperty('--lightbox-origin-transform', origin.transform)
    image.style.setProperty('--lightbox-origin-clip', origin.clip)
  }

  // -------------------------------------------------------------------------------------------
  // Reactions to the state
  // -------------------------------------------------------------------------------------------

  let lastValue = index()
  let lastOpen = isOpen()
  let slideCompletion: AbortController | undefined
  let lastZoom = zoom()
  let lastTransition = state().transitionStatus

  function pauseMedia(except: number | null) {
    for (const [element, of] of slides) {
      if (of() === except) continue
      for (const media of element.querySelectorAll('video,audio')) {
        const player = media as HTMLMediaElement
        if (!player.paused) player.pause()
      }
    }
  }

  function describe() {
    if (!describer) return
    const total = items().length
    describer.textContent = getLightboxStatusText(labels(), index(), total, items()[index()])
  }

  function scrollThumbnail() {
    for (const [element, of] of thumbnails) {
      if (of() !== index()) continue
      element.scrollIntoView?.({ block: 'nearest', inline: 'nearest' })
    }
  }

  function onValue(previous: number, next: number) {
    set('direction', getLightboxDirection(previous, next, items().length, options().loop))
    pan = { x: 0, y: 0 }
    if (zoom() !== 1) context.change('zoom' as never, 1 as never, { reason: REASONS.none } as never)
    applyTransform()
    describe()
    pauseMedia(next)
    if (isOpen()) {
      liveStatus.announce(getLightboxStatusText(labels(), next, items().length, items()[next]))
      queueMicrotask(scrollThumbnail)
    }
    armTimer()
  }

  function onOpen(open: boolean) {
    if (open) {
      describe()
      startOnReducedMotion()
    } else {
      checkedMotion = false
      pan = { x: 0, y: 0 }
      if (zoom() !== 1)
        context.change('zoom' as never, 1 as never, { reason: REASONS.none } as never)
      stopPlaying(REASONS.none)
      pauseMedia(null)
      liveStatus.clear()
      set('focusedThumbnail', null)
    }
    armTimer()
  }

  const stopWatch = context.instance.watch((tracker) => {
    const view = context.instance.view(tracker)
    const total = (view.options as Options).items.length
    const next = clampLightboxValue((view.state as View).value, total)
    const open = (view.state as View).open
    const transition = (view.state as View).transitionStatus
    void (view.state as View).playing
    const nextZoom = zoomOf(view.state as View, view.options as Options)
    void (view.options as Options).autoplayInterval
    queueMicrotask(() => {
      if (context.instance.destroyed) return
      if (next !== lastValue) {
        const previous = lastValue
        lastValue = next
        slideCompletion?.abort()
        onValue(previous, next)
        if (open && lastOpen && !transition && !lastTransition && options().onValueChangeComplete) {
          const slide = currentSlide()
          const complete = () => {
            if (isOpen() && index() === next) options().onValueChangeComplete?.(next)
          }
          if (slide) {
            slideCompletion = new AbortController()
            afterAnimations(slide, false, complete, slideCompletion.signal)
          } else {
            complete()
          }
        }
      }
      if (nextZoom !== lastZoom) {
        lastZoom = nextZoom
        pan = nextZoom <= 1 ? { x: 0, y: 0 } : clampCurrentPan(pan)
        applyTransform()
      }
      if (open !== lastOpen) {
        if (!open) slideCompletion?.abort()
        lastOpen = open
        onOpen(open)
      }
      if (transition !== lastTransition) {
        lastTransition = transition
        for (const image of images.keys()) writeOrigin(image)
        if (!transition && open) {
          options().onValueChangeComplete?.(index())
        }
      }
      // Items removed past the value: the last one becomes current (reason `missing`).
      const raw = state().value
      if (total > 0 && raw > total - 1) {
        context.change('value' as never, (total - 1) as never, { reason: REASONS.missing } as never)
      }
      armTimer()
    })
  })

  // -------------------------------------------------------------------------------------------
  // The slideshow
  // -------------------------------------------------------------------------------------------

  let hidden = false
  let checkedMotion = false
  let reducedMotion: ReturnType<typeof createMediaQuerySource> | undefined

  function startOnReducedMotion() {
    if (!popup || !isOpen() || checkedMotion) return
    checkedMotion = true
    if (state().playing && reducedMotion?.getSnapshot()) {
      changePlaying(false, REASONS.reducedMotion)
    }
  }

  function armTimer() {
    autoplay.clear()
    if (!state().playing || !isOpen() || hidden || items().length < 2) return
    autoplay.start(Math.max(0, options().autoplayInterval), () => {
      const target = getLightboxControlState('next', state().value, items().length, options().loop)
      if (target.disabled) {
        changePlaying(false, REASONS.autoplay)
        return
      }
      changeValue(target.value, REASONS.autoplay)
      // The app may refuse the change, which changes nothing the watch would see.
      armTimer()
    })
  }

  // -------------------------------------------------------------------------------------------
  // Keys
  // -------------------------------------------------------------------------------------------

  function keydown(event: KeyboardEvent) {
    if (composingKey(event)) return
    if (event.defaultPrevented || !isOpen()) return
    const target = getTarget(event) as Element | null
    const action = getLightboxKeyAction({
      key: event.key,
      shiftKey: event.shiftKey,
      altKey: event.altKey,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      zoomed: zoom() > 1,
      orientation: options().orientation,
      rtl: rtl(),
      ignored: Boolean(closest(target, IGNORED_KEY_TARGETS)),
    })
    switch (action.type) {
      case 'navigate': {
        event.preventDefault()
        if (action.to === 'previous') step('previous', REASONS.keyboard, event)
        else if (action.to === 'next') step('next', REASONS.keyboard, event)
        else goTo(action.to === 'first' ? 0 : items().length - 1, REASONS.keyboard, event)
        break
      }
      case 'zoom': {
        event.preventDefault()
        if (action.to === 'fit') {
          requestZoom(1, REASONS.keyboard, event)
        } else if (currentIsLoadedImage(state(), options())) {
          zoomStep(action.to === 'in' ? 1 : -1, REASONS.keyboard, event)
        }
        break
      }
      case 'pan': {
        event.preventDefault()
        const box = viewport?.getBoundingClientRect()
        if (!box) break
        pan = clampCurrentPan({ x: pan.x + action.x * box.width, y: pan.y + action.y * box.height })
        applyTransform()
        break
      }
      case 'pan-edge': {
        event.preventDefault()
        pan = clampCurrentPan({ x: action.edge === 'left' ? Infinity : -Infinity, y: pan.y })
        applyTransform()
        break
      }
      default:
        break
    }
  }

  function thumbnailsKeydown(event: KeyboardEvent, toolbar: Element) {
    if (composingKey(event)) return
    if (event.defaultPrevented) return
    const vertical = options().orientation === 'vertical'
    const back = vertical ? 'ArrowUp' : rtl() ? 'ArrowRight' : 'ArrowLeft'
    const forward = vertical ? 'ArrowDown' : rtl() ? 'ArrowLeft' : 'ArrowRight'
    const buttons = Array.from(thumbnails.keys()).filter(
      (element) => element.isConnected && contains(toolbar, element),
    )
    buttons.sort((a, b) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    if (buttons.length === 0) return
    const focused = activeElement(ownerDocument(toolbar))
    const at = buttons.findIndex((element) => element === focused)
    let next = -1
    if (event.key === back) next = at <= 0 ? 0 : at - 1
    else if (event.key === forward) next = at < 0 ? 0 : Math.min(buttons.length - 1, at + 1)
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = buttons.length - 1
    else return
    event.preventDefault()
    buttons[next].focus()
  }

  // -------------------------------------------------------------------------------------------
  // Pointer gestures on the Viewport (6.6)
  // -------------------------------------------------------------------------------------------

  const local = (event: { clientX: number; clientY: number }) => {
    const rect = viewport!.getBoundingClientRect()
    return { x: event.clientX - rect.left, y: event.clientY - rect.top }
  }

  function midpoint() {
    const [a, b] = Array.from(pointers.values())
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
  }

  function distance() {
    const [a, b] = Array.from(pointers.values())
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  function setGesture(kind: LightboxGesture) {
    if (kind === 'swipe') set('rtl', rtl())
    if (state().gesture !== kind) set('gesture', kind)
  }

  function pointerdown(event: PointerEvent) {
    if (!isOpen() || !viewport) return
    if (event.pointerType === 'mouse' && event.button !== 0) return
    if (closest(getTarget(event) as Element | null, IGNORED_GESTURE_TARGETS)) return
    pointers.set(event.pointerId, local(event))
    if (pointers.size === 2 && options().pinchZoom && currentIsLoadedImage(state(), options())) {
      const geometry = measure()
      if (!geometry) return
      resetSwipe()
      gesture = {
        kind: 'pinch',
        pointerId: event.pointerId,
        pointerType: event.pointerType,
        start: midpoint(),
        startPan: pan,
        startTime: event.timeStamp,
        moved: true,
        sample: { lastSample: null, hasStationarySample: false, velocity: { x: 0, y: 0 } },
        pinch: { distance: distance(), zoom: zoom(), midpoint: midpoint(), pan },
      }
      setGesture('pinch')
      return
    }
    if (pointers.size > 1) return
    gesture = {
      kind: 'pending',
      pointerId: event.pointerId,
      pointerType: event.pointerType,
      start: local(event),
      startPan: pan,
      startTime: event.timeStamp,
      moved: false,
      sample: { lastSample: null, hasStationarySample: false, velocity: { x: 0, y: 0 } },
    }
    try {
      viewport.setPointerCapture?.(event.pointerId)
    } catch {
      // A synthetic pointer has no capture.
    }
  }

  function pointermove(event: PointerEvent) {
    if (!pointers.has(event.pointerId) || !gesture) return
    const point = local(event)
    pointers.set(event.pointerId, point)
    if (gesture.kind === 'pinch' && gesture.pinch && pointers.size >= 2) {
      const geometry = measure()
      if (!geometry) return
      const ratio = distance() / (gesture.pinch.distance || 1)
      const target = clampLightboxZoom(
        gesture.pinch.zoom * ratio,
        options().minZoom,
        options().maxZoom,
      )
      const before = zoom()
      pan = zoomedPan(geometry, before, target, gesture.start, midpoint())
      gesture.start = midpoint()
      if (target !== before) {
        context.change('zoom' as never, target as never, { reason: REASONS.pinch, event } as never)
      }
      applyTransform()
      return
    }
    if (event.pointerId !== gesture.pointerId) return
    const dx = point.x - gesture.start.x
    const dy = point.y - gesture.start.y
    recordDragSample(gesture.sample, { x: dx, y: dy }, event.timeStamp)
    if (!gesture.moved && Math.hypot(dx, dy) < MOVE_SLOP) return
    gesture.moved = true
    if (gesture.kind === 'pending') {
      const vertical = options().orientation === 'vertical'
      if (zoom() > 1) gesture.kind = 'pan'
      else if (gesture.pointerType === 'mouse') {
        gesture.kind = 'pending'
        return
      } else {
        const along = vertical ? Math.abs(dy) : Math.abs(dx)
        const across = vertical ? Math.abs(dx) : Math.abs(dy)
        if (along >= across && options().swipe && items().length > 1) gesture.kind = 'swipe'
        else if (!vertical && dy > 0 && options().swipeToClose) gesture.kind = 'dismiss'
        else {
          gesture = null
          return
        }
      }
      setGesture(gesture.kind as LightboxGesture)
    }
    event.preventDefault?.()
    if (gesture.kind === 'pan') {
      pan = clampCurrentPan({ x: gesture.startPan.x + dx, y: gesture.startPan.y + dy })
      applyTransform()
    } else if (gesture.kind === 'swipe') {
      const vertical = options().orientation === 'vertical'
      let offset = vertical ? dy : dx
      const forward = vertical ? offset < 0 : rtl() ? offset > 0 : offset < 0
      const blocked = getLightboxControlState(
        forward ? 'next' : 'previous',
        state().value,
        items().length,
        options().loop,
      ).disabled
      if (blocked) offset *= 0.3
      setSwipe(offset)
    } else if (gesture.kind === 'dismiss') {
      const height = viewport?.getBoundingClientRect().height ?? 0
      setSwipe(Math.max(0, dy), getLightboxDismissProgress(dy, height))
    }
  }

  function resetSwipe() {
    setSwipe(null, 0)
    setGesture('none')
  }

  function pointerup(event: PointerEvent) {
    if (!pointers.has(event.pointerId)) return
    pointers.delete(event.pointerId)
    const current = gesture
    if (!current) return
    if (current.kind === 'pinch') {
      if (pointers.size < 2) {
        gesture = null
        if (zoom() <= 1) pan = { x: 0, y: 0 }
        applyTransform()
        setGesture('none')
        suppressClick = true
      }
      return
    }
    if (event.pointerId !== current.pointerId) return
    gesture = null
    const point = local(event)
    const dx = point.x - current.start.x
    const dy = point.y - current.start.y
    if (current.moved) suppressClick = true
    const velocity = getSwipeReleaseVelocity({
      startTime: current.startTime,
      endTime: event.timeStamp,
      deltaX: dx,
      deltaY: dy,
      dragOffset: { x: dx, y: dy },
      lastSample: current.sample.lastSample,
      lastVelocity: current.sample.velocity,
    })
    if (current.kind === 'swipe') {
      const vertical = options().orientation === 'vertical'
      const raw = vertical ? dy : dx
      const speed = vertical ? velocity.releaseVelocityY : velocity.releaseVelocityX
      const sign = !vertical && rtl() ? -1 : 1
      const release = getLightboxSwipeRelease(raw * sign, speed * sign)
      resetSwipe()
      if (release !== 0) step(release > 0 ? 'next' : 'previous', REASONS.swipe, event)
      return
    }
    if (current.kind === 'dismiss') {
      resetSwipe()
      if (shouldLightboxSwipeClose(dy, velocity.releaseVelocityY)) {
        store.setOpen(false, createChangeEventDetails(REASONS.swipe, event))
      }
      return
    }
    if (current.kind === 'pan') {
      setGesture('none')
      return
    }
    if (!current.moved && event.pointerType !== 'mouse') tap(event, point)
  }

  function pointercancel(event: PointerEvent) {
    pointers.delete(event.pointerId)
    if (gesture && (gesture.pointerId === event.pointerId || gesture.kind === 'pinch')) {
      gesture = null
      resetSwipe()
    }
  }

  function toggleZoomAt(point: PanZoomPoint, event: Event) {
    if (!options().doubleTapZoom || !currentIsLoadedImage(state(), options())) return
    if (zoom() > 1) {
      changeZoom(1, REASONS.pointer, event)
      return
    }
    const geometry = measure()
    if (!geometry) return
    const fitted = getFittedBox(geometry.box, geometry.size)
    const own = geometry.image.naturalWidth || geometry.size.width
    changeZoom(
      getLightboxDoubleTapZoom(own, fitted.width, options().maxZoom),
      REASONS.pointer,
      event,
      point,
    )
  }

  function tap(event: PointerEvent, point: PanZoomPoint) {
    const now = event.timeStamp
    if (
      lastTap &&
      now - lastTap.time < DOUBLE_TAP_MS &&
      Math.hypot(point.x - lastTap.x, point.y - lastTap.y) < DOUBLE_TAP_DISTANCE
    ) {
      lastTap = null
      suppressClick = true
      toggleZoomAt(point, event)
      return
    }
    lastTap = { time: now, x: point.x, y: point.y }
  }

  function dblclick(event: MouseEvent) {
    if (closest(getTarget(event) as Element | null, IGNORED_GESTURE_TARGETS)) return
    toggleZoomAt(local(event), event)
  }

  /** A click on the Viewport outside the image closes (`outside-press`). */
  function click(event: MouseEvent) {
    if (suppressClick) {
      suppressClick = false
      return
    }
    if (options().disablePointerDismissal || !isOpen() || event.detail > 1) return
    const target = getTarget(event) as Element | null
    if (closest(target, IGNORED_GESTURE_TARGETS)) return
    const slide = currentSlide()
    if (slide && target && contains(slide, target) && !isImageTarget(target)) {
      if (target !== slide && !(target instanceof ownerWindow(slide).HTMLImageElement)) return
    }
    const geometry = measure()
    if (geometry) {
      const point = local(event)
      const fitted = getFittedBox(geometry.box, geometry.size)
      const scale = zoom()
      const centre = {
        x: geometry.offset.x + geometry.box.width / 2 + (scale > 1 ? pan.x : 0),
        y: geometry.offset.y + geometry.box.height / 2 + (scale > 1 ? pan.y : 0),
      }
      const halfWidth = (fitted.width * scale) / 2
      const halfHeight = (fitted.height * scale) / 2
      if (Math.abs(point.x - centre.x) <= halfWidth && Math.abs(point.y - centre.y) <= halfHeight) {
        return
      }
    } else if (target && isImageTarget(target)) {
      return
    }
    store.setOpen(false, createChangeEventDetails(REASONS.outsidePress, event))
  }

  function isImageTarget(target: Element) {
    for (const image of images.keys()) if (image === target) return true
    return false
  }

  function wheel(event: WheelEvent) {
    if (!isOpen()) return
    const mode = options().wheelZoom as LightboxWheelZoom
    const zooming = mode === 'always' || (mode === 'ctrl' && (event.ctrlKey || event.metaKey))
    if (zooming && currentIsLoadedImage(state(), options())) {
      event.preventDefault()
      const factor = Math.exp(-event.deltaY * (event.deltaMode === 1 ? 0.05 : 0.002))
      changeZoom(zoom() * factor, REASONS.wheel, event, local(event))
      return
    }
    if (zoom() > 1) {
      event.preventDefault()
      pan = clampCurrentPan({ x: pan.x - event.deltaX, y: pan.y - event.deltaY })
      applyTransform()
      return
    }
    const vertical = options().orientation === 'vertical'
    const along = vertical ? event.deltaY : event.deltaX
    const across = vertical ? event.deltaX : event.deltaY
    if (Math.abs(along) <= Math.abs(across) || Math.abs(along) < 4) return
    event.preventDefault()
    cancelWheel?.()
    cancelWheel = context.timeout(() => {
      wheelLocked = false
    }, WHEEL_IDLE_MS)
    if (wheelLocked) return
    wheelLocked = true
    const forward = vertical || !rtl() ? along > 0 : along < 0
    step(forward ? 'next' : 'previous', REASONS.wheel, event)
  }

  type GestureEvent = Event & { scale: number; clientX: number; clientY: number }
  let safari: { zoom: number } | null = null

  function gesturestart(event: Event) {
    if (!options().pinchZoom || !currentIsLoadedImage(state(), options())) return
    event.preventDefault()
    safari = { zoom: zoom() }
  }

  function gesturechange(event: Event) {
    if (!safari) return
    event.preventDefault()
    const own = event as GestureEvent
    changeZoom(safari.zoom * own.scale, REASONS.pinch, event, local(own))
  }

  function gestureend(event: Event) {
    if (!safari) return
    event.preventDefault()
    safari = null
  }

  // -------------------------------------------------------------------------------------------
  // Bindings
  // -------------------------------------------------------------------------------------------

  function bindViewport(element: HTMLElement): Cleanup {
    viewport = element
    element.style.setProperty('touch-action', 'none')
    element.style.setProperty('overscroll-behavior', 'contain')
    const listeners = new AbortController()
    const { signal } = listeners
    element.addEventListener('pointerdown', pointerdown, { signal })
    element.addEventListener('pointermove', pointermove, { signal })
    element.addEventListener('pointerup', pointerup, { signal })
    element.addEventListener('pointercancel', pointercancel, { signal })
    element.addEventListener('click', click, { signal })
    element.addEventListener('dblclick', dblclick, { signal })
    element.addEventListener('wheel', wheel, { signal, passive: false })
    element.addEventListener('gesturestart', gesturestart, { signal })
    element.addEventListener('gesturechange', gesturechange, { signal })
    element.addEventListener('gestureend', gestureend, { signal })
    const win = ownerWindow(element)
    const measureViewport = () => {
      const next = { width: element.clientWidth, height: element.clientHeight }
      const last = state().viewport
      if (next.width !== last.width || next.height !== last.height) set('viewport', next)
      if (zoom() > 1) {
        pan = clampCurrentPan(pan)
        applyTransform()
      }
    }
    measureViewport()
    const observer =
      typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(measureViewport) : null
    observer?.observe(element)
    return () => {
      observer?.disconnect()
      listeners.abort()
      pointers.clear()
      gesture = null
      if (viewport === element) viewport = null
    }
  }

  function bindSlide(element: HTMLElement, of: () => number): Cleanup {
    slides.set(element, of)
    let error: HTMLElement | null = null
    const stop = context.instance.watch((tracker) => {
      const view = context.instance.view(tracker)
      const failed = statusOf(view.state as View, of()) === 'error'
      const text = labelsOf(view.options as Options).loadError
      queueMicrotask(() => {
        if (failed && !error && element.isConnected) {
          error = ownerDocument(element).createElement('div')
          error.setAttribute('data-lightbox-error', '')
          element.append(error)
        }
        if (error) {
          if (failed) error.textContent = text
          else {
            error.remove()
            error = null
          }
        }
      })
    })
    return () => {
      stop()
      error?.remove()
      slides.delete(element)
    }
  }

  function setStatus(at: number, status: ImageLoadingStatus) {
    if (state().statuses[at] === status) return
    set('statuses', { ...state().statuses, [at]: status })
  }

  function bindImage(element: HTMLImageElement, of: () => number): Cleanup {
    images.set(element, of)
    element.style.setProperty(
      'transform',
      'var(--lightbox-origin-transform, translate(var(--lightbox-pan-x, 0px), var(--lightbox-pan-y, 0px)) scale(var(--lightbox-zoom, 1)))',
    )
    element.style.setProperty('clip-path', 'var(--lightbox-origin-clip, inset(0px 0px))')
    const placeholder = () => {
      const thumb = items()[of()]?.thumbnail
      if (thumb && statusOf(state(), of()) !== 'loaded') {
        element.style.setProperty('background-image', `url("${thumb.replace(/"/g, '\\"')}")`)
        element.style.setProperty('background-size', 'contain')
        element.style.setProperty('background-position', 'center')
        element.style.setProperty('background-repeat', 'no-repeat')
      } else {
        element.style.removeProperty('background-image')
      }
    }
    const report = (status: ImageLoadingStatus) => {
      if (status === 'loaded' && element.naturalWidth > 0) {
        natural.set(of(), { width: element.naturalWidth, height: element.naturalHeight })
      }
      setStatus(of(), status)
      placeholder()
      if (of() === index()) writeOrigin(element)
    }
    const onLoad = () => report('loaded')
    const onError = () => report('error')
    element.addEventListener('load', onLoad)
    element.addEventListener('error', onError)
    if (element.complete && element.getAttribute('src')) {
      report(element.naturalWidth > 0 ? 'loaded' : 'error')
    } else {
      placeholder()
    }
    applyTransform()
    writeOrigin(element)
    const stopSizes = context.instance.watch((tracker) => {
      const view = context.instance.view(tracker)
      const at = of()
      const viewState = view.state as View
      const viewOptions = view.options as Options
      const item = viewOptions.items[at]
      if (!item) return
      const own = at === clampLightboxValue(viewState.value, viewOptions.items.length)
      const scale = own
        ? clampLightboxZoom(viewState.zoom, viewOptions.minZoom, viewOptions.maxZoom)
        : 1
      const largest = viewState.largest[at] ?? 0
      const sizes = getLightboxSizes(item, viewState.viewport, scale, largest)
      if (sizes.width > largest) {
        queueMicrotask(() => {
          if ((state().largest[at] ?? 0) < sizes.width) {
            set('largest', { ...state().largest, [at]: sizes.width })
          }
        })
      }
    })
    return () => {
      stopSizes()
      element.removeEventListener('load', onLoad)
      element.removeEventListener('error', onError)
      images.delete(element)
    }
  }

  function bindCaption(element: HTMLElement, of: () => number): Cleanup {
    if (!element.id) element.id = `${popup?.id || 'lightbox'}-caption-${of()}`
    const link = () => {
      for (const [image, at] of images) {
        if (at() !== of()) continue
        const ids = (image.getAttribute('aria-describedby') ?? '').split(/\s+/).filter(Boolean)
        if (!ids.includes(element.id)) {
          image.setAttribute('aria-describedby', [...ids, element.id].join(' '))
        }
      }
    }
    link()
    queueMicrotask(link)
    return () => {
      for (const image of images.keys()) {
        const ids = (image.getAttribute('aria-describedby') ?? '')
          .split(/\s+/)
          .filter((id) => id && id !== element.id)
        if (ids.length) image.setAttribute('aria-describedby', ids.join(' '))
        else image.removeAttribute('aria-describedby')
      }
    }
  }

  /** A Value with no content of its own (a renderer with no text of its own) gets the position. */
  function bindValue(element: HTMLElement): Cleanup {
    if (element.firstChild && !positioned.has(element)) return undefined
    positioned.add(element)
    return context.instance.watch((tracker) => {
      const view = context.instance.view(tracker)
      const text = getLightboxValueText(view.state as View, view.options as Options)
      if (element.textContent !== text) element.textContent = text
    })
  }

  function bindThumbnails(_: HTMLElement): Cleanup {
    queueMicrotask(scrollThumbnail)
  }

  function bindThumbnail(element: HTMLElement, of: () => number): Cleanup {
    thumbnails.set(element, of)
    const name = () => {
      const text = element.textContent?.trim()
      const alt = Array.from(element.querySelectorAll('img')).some((image) => image.alt.trim())
      if (!text && !alt && !element.hasAttribute('aria-labelledby')) {
        if (!element.hasAttribute('aria-label') || element.hasAttribute('data-lightbox-named')) {
          element.setAttribute('data-lightbox-named', '')
          element.setAttribute(
            'aria-label',
            getLightboxPositionText(labels().thumbnail, of(), items().length),
          )
        }
      }
    }
    name()
    return () => {
      thumbnails.delete(element)
    }
  }

  /** Close's name when it has no text. */
  function nameControl(element: Element, control: 'close'): Cleanup {
    if (
      !element.textContent?.trim() &&
      !element.hasAttribute('aria-label') &&
      !element.hasAttribute('aria-labelledby')
    ) {
      element.setAttribute('aria-label', labels()[control])
    }
  }

  function bindLightboxTrigger(element: Element, part: PopupPart): Cleanup {
    triggers.set(element, () => Number((part.props as Props).index ?? 0))
    const release = runtime.bindTrigger(element as HTMLElement, part)
    return () => {
      triggers.delete(element)
      ;(release as (() => void) | undefined)?.()
    }
  }

  function triggerPress(event: Event, element: Element, props: Props) {
    if (props.disabled) {
      event.preventDefault()
      return
    }
    if (!isOpen()) {
      changeValue(Number(props.index ?? 0), REASONS.triggerPress, event, element)
    }
    runtime.triggerEvent('click', event, element, props)
  }

  function initialFocusOf(value: unknown) {
    if (value !== undefined && value !== true) return value
    return () => store.context.popupRef.current
  }

  function finalFocusOf(value: unknown) {
    if (value !== undefined) return value
    return () => triggerOf(index()) ?? true
  }

  function bindLightboxPopup(element: HTMLElement, part: PopupPart): Cleanup {
    popup = element
    set('rtl', rtl())
    const doc = ownerDocument(element)
    const status = doc.createElement('div')
    const props = liveStatus.getStatusProps()
    status.setAttribute('role', String(props.role))
    status.setAttribute('aria-live', String(props['aria-live']))
    status.setAttribute('aria-atomic', String(props['aria-atomic']))
    status.setAttribute('data-lightbox-status', '')
    Object.assign(status.style, visuallyHidden)
    const twin = doc.createElement('div')
    twin.id = `${element.id || 'lightbox'}-position`
    twin.setAttribute('data-lightbox-description', '')
    Object.assign(twin.style, visuallyHidden)
    element.append(twin, status)
    describer = twin
    const stopDescription = context.instance.watch((tracker) => {
      const tracked = context.instance.view(tracker).options as Options
      void [tracked.items, tracked.labels]
      describe()
    })
    element.setAttribute('aria-describedby', twin.id)
    liveStatus.setStatusElement(status)
    const release = runtime.bindPopup(element, {
      get props() {
        const own = part.props
        // A renderer's props may be non-enumerable getters (Solid): a spread would drop them.
        return Object.create(own, {
          initialFocus: { value: initialFocusOf(own.initialFocus) },
          finalFocus: { value: finalFocusOf(own.finalFocus) },
        })
      },
      watchProps: part.watchProps && ((fn) => part.watchProps!(fn)),
    } as PopupPart)
    const listeners = new AbortController()
    doc.addEventListener(
      'fullscreenchange',
      () => set('fullscreen', doc.fullscreenElement != null && doc.fullscreenElement === popup),
      { signal: listeners.signal },
    )
    const syncVisibility = () => {
      hidden = doc.visibilityState === 'hidden'
      armTimer()
    }
    syncVisibility()
    doc.addEventListener('visibilitychange', syncVisibility, { signal: listeners.signal })
    const stopWatcher = watchClose(element)
    const win = ownerWindow(element)
    const motion = createMediaQuerySource('(prefers-reduced-motion: reduce)', {
      matchMedia: win.matchMedia?.bind(win),
    })
    reducedMotion = motion
    const stopMotion = motion.subscribe(() => {
      if (isOpen() && motion.getSnapshot()) stopPlaying(REASONS.reducedMotion)
    })
    startOnReducedMotion()
    if (process.env.NODE_ENV !== 'production' && hasLightboxMissingAlt(items())) {
      warnOnce(LIGHTBOX_MISSING_ALT_WARNING)
    }
    return () => {
      stopWatcher()
      stopDescription()
      stopMotion()
      if (reducedMotion === motion) reducedMotion = undefined
      listeners.abort()
      liveStatus.setStatusElement(null)
      release?.()
      twin.remove()
      status.remove()
      if (element.getAttribute('aria-describedby') === twin.id) {
        element.removeAttribute('aria-describedby')
      }
      if (describer === twin) describer = null
      if (popup === element) popup = null
    }
  }

  /** Android's back gesture closes the viewer (Chromium's `CloseWatcher`), as Drawer's. */
  function watchClose(element: HTMLElement) {
    let watcher: (EventTarget & { destroy(): void }) | null = null
    const cancel = (event: Event) => {
      if (!isOpen()) return
      const details = createChangeEventDetails(REASONS.closeWatcher, event)
      if (!event.cancelable) details.cancel = NOOP
      store.setOpen(false, details)
      if (details.isCanceled) event.preventDefault()
    }
    const sync = () => {
      const win = ownerWindow(element) as Window & {
        CloseWatcher?: new () => EventTarget & { destroy(): void }
      }
      const wanted =
        isOpen() &&
        platform.os.android &&
        win.CloseWatcher != null &&
        store.state.nestedOpenDialogCount === 0
      if (wanted && !watcher) {
        watcher = new win.CloseWatcher!()
        watcher.addEventListener('cancel', cancel)
      } else if (!wanted && watcher) {
        watcher.removeEventListener('cancel', cancel)
        watcher.destroy()
        watcher = null
      }
    }
    sync()
    const stop = store.subscribe(sync)
    return () => {
      stop()
      if (watcher) {
        watcher.removeEventListener('cancel', cancel)
        watcher.destroy()
        watcher = null
      }
    }
  }

  function toggleFullscreen() {
    const element = popup
    if (!element) return
    const doc = ownerDocument(element)
    if (doc.fullscreenElement) void doc.exitFullscreen?.()
    else void element.requestFullscreen?.()
  }

  function press(control: ControlName, event: Event) {
    switch (control) {
      case 'previous':
        step('previous', REASONS.previousPress, event)
        break
      case 'next':
        step('next', REASONS.nextPress, event)
        break
      case 'zoomIn':
        zoomStep(1, REASONS.triggerPress, event)
        break
      case 'zoomOut':
        zoomStep(-1, REASONS.triggerPress, event)
        break
      case 'autoplayControl':
        changePlaying(!state().playing, REASONS.autoplayPress, event)
        break
      case 'fullscreenButton':
        toggleFullscreen()
        break
      default:
        break
    }
  }

  // `actionsRef`: the viewer's actions, after the popup layer's own effect set its two.
  const actions: LightboxRootActions = {
    open(at?: number) {
      if (typeof at === 'number') changeValue(at, REASONS.imperativeAction)
      store.setOpen(true, createChangeEventDetails(REASONS.imperativeAction))
    },
    close: () => store.setOpen(false, createChangeEventDetails(REASONS.imperativeAction)),
    goTo: (at: number) => goTo(at, REASONS.imperativeAction),
    next: () => step('next', REASONS.imperativeAction),
    previous: () => step('previous', REASONS.imperativeAction),
    zoomTo: (next: number, point?: PanZoomPoint) =>
      void changeZoom(next, REASONS.imperativeAction, undefined, point),
    play: () => changePlaying(true, REASONS.imperativeAction),
    stop: () => changePlaying(false, REASONS.imperativeAction),
    unmount: () => runtime.base.forceUnmount(),
  }
  runtime.base.effects.add(
    () => [options().actionsRef],
    () => {
      const holder = options().actionsRef as { current: unknown } | undefined
      if (!holder) return undefined
      holder.current = actions
      return () => {
        holder.current = null
      }
    },
  )

  // A Handle's `openWithPayload(index)` opens at that item.
  let wasOpen = isOpen()
  const stopStore = store.subscribe(() => {
    const open = isOpen()
    if (open === wasOpen) return
    wasOpen = open
    const payload = store.state.payload as unknown
    if (open && typeof payload === 'number') {
      store.set('payload', undefined as never)
      changeValue(payload, REASONS.imperativeAction)
    }
  })

  // A popup open from the start belongs to the first Trigger to bind; the item shown takes it.
  const stopActive = runtime.base.effects.add(
    () => [
      store.state.activeTriggerElement,
      isOpen(),
      Array.from(triggers.values(), (of) => of()).join(),
    ],
    () => {
      const active = store.state.activeTriggerElement as Element | null
      const of = active ? triggers.get(active) : undefined
      if (!isOpen() || !of || of() === index()) return undefined
      const entries = store.context.triggerElements.entries() as Iterable<[string, Element]>
      for (const [id, element] of entries) {
        if (triggers.get(element)?.() !== index()) continue
        store.update({ activeTriggerId: id, activeTriggerElement: element })
        break
      }
      return undefined
    },
  )

  const stop = () => {
    slideCompletion?.abort()
    stopWatch()
    stopActive()
    stopStore()
    autoplay.clear()
    cancelWheel?.()
  }
  // Destroyed and kept again in the same task (StrictMode), it stays; the destroy cleared its timers.
  const own = () =>
    context.own(() =>
      queueMicrotask(() => {
        if (context.instance.destroyed) return stop()
        own()
        armTimer()
      }),
    )
  own()

  return Object.assign(Object.create(runtime) as DialogRuntime, {
    actions,
    press,
    keydown,
    thumbnailsKeydown,
    goTo: (at: number, reason: string, event?: Event) => goTo(at, reason, event),
    focusThumbnail: (at: number | null) => {
      if (state().focusedThumbnail !== at) set('focusedThumbnail', at)
    },
    countTitle(): Cleanup {
      set('titled', state().titled + 1)
      return () => set('titled', Math.max(0, state().titled - 1))
    },
    nameControl,
    triggerPress,
    bindLightboxTrigger,
    bindLightboxPopup,
    bindViewport,
    bindSlide,
    bindImage,
    bindCaption,
    bindValue,
    bindThumbnails,
    bindThumbnail,
  })
}

type LightboxRuntime = ReturnType<typeof createLightboxRuntime>
const lightboxOf = (api: unknown) => api as LightboxRuntime

/**
 * Lightbox as a primitive on Dialog's popup layer (`docs/design/log/lightbox-research.md`, decision
 * of 2026-12-12): Dialog's runtime, always modal, with the viewer's parts. The Viewport holds a
 * window of Slides moved by transform; the Popup holds the status region and the twin of the
 * current position its `aria-describedby` names, both written on the client. Upstream has no
 * Lightbox.
 */
export const lightboxPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'lightbox',
  options: lightboxOptions,
  uses: [
    ...(dialog.uses as never[]),
    controlPressable('previous'),
    controlPressable('next'),
    controlPressable('zoomIn'),
    controlPressable('zoomOut'),
    controlPressable('autoplayControl'),
    controlPressable('fullscreenButton'),
  ],
  state: lightboxState,
  client: (_, host) => ({
    hydrated: true,
    fullscreenEnabled: Boolean(host.document?.fullscreenEnabled),
  }),
  asleep: (options) => dialog.asleep!(options as never),
  api: (context) => {
    const runtime = dialog.api!(context as never) as unknown as DialogRuntime
    let lightbox = made.get(runtime)
    if (!lightbox) {
      lightbox = createLightboxRuntime(runtime, context as never)
      made.set(runtime, lightbox)
    }
    return lightbox
  },
  slots: lightboxSlots,
})

/** The element each part renders as; the portal's node is the renderer's. */
export const lightboxTags = {
  trigger: 'button',
  portal: 'div',
  backdrop: 'div',
  popup: 'div',
  title: 'h2',
  close: 'button',
  previous: 'button',
  next: 'button',
  value: 'span',
  zoomIn: 'button',
  zoomOut: 'button',
  autoplayControl: 'button',
  fullscreenButton: 'button',
  viewport: 'div',
  slide: 'div',
  image: 'img',
  caption: 'div',
  thumbnails: 'div',
  thumbnail: 'button',
} as const

/**
 * The items the Viewport renders, `preload` around the current one, as a key a selector can compare
 * (`"4,5,6"`); `parseLightboxRenderedItems` reads it back.
 */
export const getLightboxRenderedItems = (state: View, options: Options) =>
  getLightboxWindow(state.value, options.items.length, options.preload, options.loop).join(',')

export const parseLightboxRenderedItems = (key: string) =>
  key === '' ? [] : key.split(',').map(Number)

/** The Value's text, "3 of 12". */
export const getLightboxValueText = (state: View, options: Options) =>
  getLightboxPositionText(labelsOf(options).value, current(state, options), count(options))

/**
 * Controls a Lightbox imperatively and associates detached `Lightbox.Trigger` components with a
 * `Lightbox.Root`: Dialog's handle, the payload of `openWithPayload` being the index to open at.
 */
export class LightboxHandle extends DialogHandle<number> {
  constructor() {
    super('Lightbox')
  }
}

/** Creates a new handle to connect a Lightbox.Root with detached Lightbox.Trigger components. */
export function createLightboxHandle(): LightboxHandle {
  return new LightboxHandle()
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const lightboxSamples = {
  value: [0, 1],
  zoom: [1, 2],
  preload: [0, 2],
}

export const lightboxTree: PartTree = {
  component: 'Lightbox',
  root: {
    part: 'Root',
    options: true,
    props: {
      items: [
        { src: '/a.jpg', alt: 'A', width: 800, height: 600 },
        { src: '/b.jpg', alt: 'B', width: 600, height: 800 },
        { src: '/c.jpg', alt: 'C', width: 800, height: 800 },
      ],
    },
    children: [
      { part: 'Trigger', props: { index: 0 }, children: ['A'] },
      { part: 'Trigger', props: { index: 1 }, children: ['B'] },
      {
        part: 'Portal',
        when: '!inPlace',
        children: [
          { part: 'Backdrop', keep: true },
          {
            part: 'Popup',
            keep: true,
            children: [
              { part: 'Title', children: ['Photos'] },
              { part: 'Close', children: ['Close'] },
              { part: 'Previous' },
              { part: 'Next' },
              { part: 'Value' },
              { part: 'ZoomIn' },
              { part: 'ZoomOut' },
              {
                part: 'Viewport',
                fn: { args: ['$item', '$index'] },
                children: [
                  {
                    part: 'Slide',
                    bind: { index: '$index' },
                    children: [{ part: 'Image', bind: { index: '$index' } }],
                  },
                ],
              },
              {
                part: 'Thumbnails',
                children: [
                  { part: 'Thumbnail', props: { index: 0 }, children: ['A'] },
                  { part: 'Thumbnail', props: { index: 1 }, children: ['B'] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
