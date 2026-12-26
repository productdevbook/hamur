import {
  isComposingKeyEvent,
  PAN_ZOOM_DIRECTIONS,
  REASONS,
  ZOOMABLE_VIEW_DEFAULTS,
  ZOOMABLE_VIEW_KEY_SHORTCUTS,
  ZOOMABLE_VIEW_PAN_STEP,
  ZOOMABLE_VIEW_ZOOM_REASONS,
  clampFramePan,
  clampPanZoom,
  createGenericEventDetails,
  getFramePanDirections,
  getPanZoomKeyAction,
  getPanZoomSizes,
  getZoomableViewLabels,
  getZoomableViewPanLabel,
  getZoomableViewStepZoom,
  getZoomableViewTouchAction,
  getZoomableViewZoomText,
  visuallyHiddenCssText,
} from '@hamur/ui-core'
import type {
  ZoomableViewDirection,
  ZoomableViewLabels,
  ZoomableViewOffset,
  ZoomableViewPanChangeEventDetails,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { getTarget } from '@hamur/ui-utils/shadowDom'
import { LiveStatus } from './live-status'
import { PanZoomController, readPanZoomFrame } from './pan-zoom'
import type { PanZoomGesture, PanZoomParams, PanZoomZoomReason } from './pan-zoom'
import { getOrCreate } from './root-input'

/** What `actionsRef` holds while the Root is mounted. */
export interface ZoomableViewActions {
  zoomIn(): void
  zoomOut(): void
  /** Zooms about `point`, in px from the Viewport's top left corner; its centre by default. */
  zoomTo(zoom: number, point?: ZoomableViewOffset): void
  /** Moves the content by px: a positive `x` moves it to the right. */
  panBy(x: number, y: number): void
  reset(): void
}

type ActionsRef =
  | ((actions: ZoomableViewActions | null) => void)
  | { current: ZoomableViewActions | null }
  | null
  | undefined

const zoomableViewOptions = /* @__PURE__ */ defineOptions({
  zoom: /* @__PURE__ */ opt.number({
    controlled: true,
    default: ZOOMABLE_VIEW_DEFAULTS.zoom,
    reasons: ZOOMABLE_VIEW_ZOOM_REASONS,
    doc: 'The zoom, `1` being the fitted size.',
  }),
  onPanChange: /* @__PURE__ */ opt.callback<
    (pan: ZoomableViewOffset, eventDetails: ZoomableViewPanChangeEventDetails) => void
  >({
    doc: 'Event handler called when the content moves: its offset in px from where it is fitted.',
  }),
  minZoom: /* @__PURE__ */ opt.number({
    default: ZOOMABLE_VIEW_DEFAULTS.minZoom,
    doc: 'The smallest zoom.',
  }),
  maxZoom: /* @__PURE__ */ opt.number({
    default: ZOOMABLE_VIEW_DEFAULTS.maxZoom,
    doc: 'The largest zoom.',
  }),
  zoomStep: /* @__PURE__ */ opt.number({
    default: ZOOMABLE_VIEW_DEFAULTS.zoomStep,
    doc: 'How much a key or a button changes the zoom. A notch of the wheel changes it by the same\nshare of the zoom.',
  }),
  wheelZoom: /* @__PURE__ */ opt.enum(['ctrl', 'always', 'never'] as const, {
    default: ZOOMABLE_VIEW_DEFAULTS.wheelZoom,
    doc: 'When the wheel zooms: with Ctrl or Cmd held and with a trackpad pinch, always, or never.\nWithout zooming, the wheel pans a zoomed content and scrolls the page at its edge.',
  }),
  pinchZoom: /* @__PURE__ */ opt.boolean({
    default: ZOOMABLE_VIEW_DEFAULTS.pinchZoom,
    doc: 'Whether two fingers zoom the content.',
  }),
  doubleTapZoom: /* @__PURE__ */ opt.boolean({
    default: ZOOMABLE_VIEW_DEFAULTS.doubleTapZoom,
    doc: "Whether a double tap or a double click zooms to the image's own pixels, at least to `2`, and\nback.",
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: ZOOMABLE_VIEW_DEFAULTS.disabled,
    doc: 'Whether the component should ignore user interaction.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<ZoomableViewLabels>>({
    doc: 'The texts, in English by default. `{percent}` is replaced in `value` and `zoomStatus`; an\nempty `zoomStatus` is not announced.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `zoomIn()`, `zoomOut()`, `zoomTo(zoom, point)`, `panBy(x, y)` and\n`reset()`.',
  }),
})

export type ZoomableViewOptions = ResolvedOptions<typeof zoomableViewOptions>

export interface ZoomableViewInstanceState {
  readonly zoom: number
  readonly pan: ZoomableViewOffset
  readonly gesture: PanZoomGesture
  /** The directions a Pan button can still move in, joined by a space; `null` before a layout. */
  readonly directions: string | null
  /** Whether the content is away from where a reset puts it. */
  readonly panned: boolean
  readonly hydrated: boolean
}

type View = ZoomableViewInstanceState
type Options = ZoomableViewOptions

const on = (flag: unknown) => (flag ? '' : undefined)

const setRef = (target: ActionsRef, value: ZoomableViewActions | null) => {
  if (typeof target === 'function') target(value)
  else if (target) target.current = value
}

const zoomOf = (state: View, options: Options) =>
  clampPanZoom(state.zoom, options.minZoom, options.maxZoom)
const fitOf = (options: Options) => clampPanZoom(1, options.minZoom, options.maxZoom)
const isZoomed = (state: View, options: Options) => zoomOf(state, options) > 1
const isReset = (state: View, options: Options) =>
  zoomOf(state, options) === fitOf(options) && !state.panned

/** Before a layout is read, a zoomed content is taken to pan every way. */
const canPan = (state: View, options: Options, direction: ZoomableViewDirection) =>
  state.directions === null
    ? isZoomed(state, options)
    : state.directions.split(' ').includes(direction)

/** The text of Value, "200%". */
export const getZoomableViewValueText = (state: unknown, options: unknown) =>
  getZoomableViewZoomText(
    getZoomableViewLabels((options as Options).labels).value,
    zoomOf(state as View, options as Options),
  )

/** The text of the Viewport's hidden instructions. */
export const getZoomableViewInstructionsText = (_: unknown, options: unknown) =>
  getZoomableViewLabels((options as Options).labels).instructions

export type ZoomableViewControl = 'zoomIn' | 'zoomOut' | 'reset' | 'pan'

export interface ZoomableViewControlProps {
  direction?: ZoomableViewDirection | undefined
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
}

export interface ZoomableViewApi {
  readonly actions: ZoomableViewActions
  attachRoot(watchProps?: (fn: () => void) => () => void): () => void
  attachViewport(element: Element): () => void
  attachContent(element: Element): () => void
  attachStatus(element: Element): () => void
  viewportKeyDown(event: KeyboardEvent, element: Element): void
  press(control: ZoomableViewControl, event: Event, props: ZoomableViewControlProps): void
}

function createApi(context: Context<any, any>): ZoomableViewApi {
  const { instance } = context
  const state = context.state as unknown as View
  const options = context.options as unknown as Options
  const status = new LiveStatus()
  let viewport: HTMLElement | null = null
  let content: Element | null = null
  /** The `sizes` written while zoomed, over the author's. */
  let sized: { own: string | null; largest: number } | null = null
  /** An Escape asked for the fit and the app has not given it: the next one is not kept. */
  let escaping = false

  const set = (key: keyof View, value: unknown) => {
    if (state[key] !== value) context.set(key as never, value as never)
  }
  const zoom = () => zoomOf(state, options)
  const image = () => (content?.tagName === 'IMG' ? (content as HTMLImageElement) : null)
  const getFrame = () => (viewport && content ? readPanZoomFrame(viewport, content) : null)

  const updateDirections = () => {
    const frame = getFrame()
    const { pan } = controller
    const home = frame ? clampFramePan({ x: 0, y: 0 }, frame, zoom()) : pan
    set('panned', pan.x !== home.x || pan.y !== home.y)
    set('directions', frame && getFramePanDirections(pan, frame, zoom()).join(' '))
  }

  const updateSizes = () => {
    const element = image()
    const box = getFrame()?.viewport
    if (!box || !element?.getAttribute('srcset') || zoom() <= 1 || state.gesture === 'pinch') return
    const { width, sizes } = getPanZoomSizes(
      {
        width: Number(element.getAttribute('width')),
        height: Number(element.getAttribute('height')),
      },
      // Not past the box: `sizes` is also the width of an image whose CSS gives it none.
      {
        width: Math.min(element.offsetWidth, box.width),
        height: Math.min(element.offsetHeight, box.height),
      },
      zoom(),
      sized?.largest,
    )
    if (!sizes || width === sized?.largest) return
    sized = { own: sized ? sized.own : element.getAttribute('sizes'), largest: width }
    element.setAttribute('sizes', sizes)
  }

  const restoreSizes = () => {
    if (sized && content?.getAttribute('sizes') === `${sized.largest}px`) {
      if (sized.own === null) content.removeAttribute('sizes')
      else content.setAttribute('sizes', sized.own)
    }
    sized = null
  }

  const params: PanZoomParams = {
    get zoom() {
      return zoom()
    },
    get minZoom() {
      return options.minZoom
    },
    get maxZoom() {
      return options.maxZoom
    },
    get zoomStep() {
      return options.zoomStep
    },
    get wheelZoom() {
      return options.wheelZoom
    },
    get pinchZoom() {
      return options.pinchZoom
    },
    get doubleTapZoom() {
      return options.doubleTapZoom
    },
    get disabled() {
      return options.disabled
    },
    getFrame,
    getNaturalWidth: () => image()?.naturalWidth ?? 0,
    onZoom: (next, reason, event) =>
      context.change('zoom' as never, next as never, { reason, event } as never),
    onPan(pan, reason, event) {
      instance.batch(() => {
        set('pan', pan)
        updateDirections()
      })
      options.onPanChange?.(
        pan,
        createGenericEventDetails(reason, event) as ZoomableViewPanChangeEventDetails,
      )
    },
    onGesture(gesture) {
      set('gesture', gesture)
      updateSizes()
    },
    onZoomApplied(announce) {
      escaping = false
      updateDirections()
      updateSizes()
      if (announce) {
        status.announce(
          getZoomableViewZoomText(getZoomableViewLabels(options.labels).zoomStatus, zoom()),
        )
      }
    },
  }
  const controller = new PanZoomController(() => params)

  const zoomTo = (
    next: number,
    reason: PanZoomZoomReason,
    event?: Event,
    point?: ZoomableViewOffset,
  ) => controller.zoomTo(next, { reason, event, point, announce: true })
  const reset = (reason: PanZoomZoomReason, event?: Event) =>
    controller.reset({ reason, event, announce: true })
  const step = (direction: 1 | -1, reason: PanZoomZoomReason, event?: Event) =>
    zoomTo(getZoomableViewStepZoom(zoom(), direction, options), reason, event)

  const layout = () => {
    controller.sync(REASONS.containerResize)
    updateDirections()
    updateSizes()
  }

  const actions: ZoomableViewActions = {
    zoomIn: () => void step(1, REASONS.imperativeAction),
    zoomOut: () => void step(-1, REASONS.imperativeAction),
    zoomTo: (next, point) => void zoomTo(next, REASONS.imperativeAction, undefined, point),
    panBy: (x, y) => controller.panBy(x, y, REASONS.imperativeAction),
    reset: () => void reset(REASONS.imperativeAction),
  }

  const observeSize = (element: Element) => {
    const Observer = (ownerWindow(element) as typeof globalThis).ResizeObserver
    if (!Observer) return () => {}
    const observer = new Observer(layout)
    observer.observe(element)
    return () => observer.disconnect()
  }

  return {
    actions,
    attachRoot(watchProps) {
      let target: ActionsRef
      const stopRef = instance.watch((tracker) => {
        const next = (instance.view(tracker).options as Options).actionsRef
        if (next === target) return
        setRef(target, null)
        target = next
        setRef(target, actions)
      })
      // After a commit, not in a render: `onPanChange` may set the app's state.
      const stopProps = watchProps?.(() => {
        if (options.disabled) controller.cancel()
        controller.sync()
      })
      return () => {
        stopProps?.()
        stopRef()
        setRef(target, null)
      }
    },
    attachViewport(element) {
      viewport = element as HTMLElement
      const disconnect = controller.connect(viewport)
      const stopSize = observeSize(element)
      layout()
      return () => {
        stopSize()
        disconnect()
        if (viewport === element) viewport = null
      }
    },
    attachContent(element) {
      content = element
      const names = ['src', 'srcset']
      const readSource = () => names.map((name) => element.getAttribute(name))
      let source = readSource()
      const observer = new (ownerWindow(element) as typeof globalThis).MutationObserver(() => {
        const last = source
        source = readSource()
        if (last.every((value, index) => value === null || value === source[index])) return
        controller.cancel()
        restoreSizes()
        controller.reset({ reason: REASONS.imageChange })
      })
      observer.observe(element, { attributes: true, attributeFilter: names })
      const stopSize = observeSize(element)
      element.addEventListener('load', layout)
      layout()
      return () => {
        observer.disconnect()
        stopSize()
        element.removeEventListener('load', layout)
        restoreSizes()
        if (content === element) content = null
      }
    },
    attachStatus(element) {
      status.setStatusElement(element as HTMLElement)
      return () => status.setStatusElement(null)
    },
    viewportKeyDown(event, element) {
      if (
        options.disabled ||
        event.defaultPrevented ||
        isComposingKeyEvent(event) ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        getTarget(event) !== element
      ) {
        return
      }
      if (event.key === 'Escape') {
        if (isReset(state, options) || zoom() < fitOf(options)) return
        const asked = reset(REASONS.keyboard, event)
        if (asked && !escaping) {
          event.preventDefault()
          event.stopPropagation()
        }
        escaping = asked && !isReset(state, options)
        return
      }
      const action = getPanZoomKeyAction({ key: event.key, zoomed: isZoomed(state, options) })
      if (!action) return
      event.preventDefault()
      if (action.type === 'zoom') {
        if (action.to === 'fit') reset(REASONS.keyboard, event)
        else step(action.to === 'in' ? 1 : -1, REASONS.keyboard, event)
      } else if (action.type === 'pan') {
        const x = action.x * element.clientWidth
        const y = action.y * element.clientHeight
        controller.panBy(x, y, REASONS.keyboard, event)
      } else {
        const x = action.edge === 'left' ? Infinity : -Infinity
        controller.panBy(x, 0, REASONS.keyboard, event)
      }
    },
    press(control, event, { direction }) {
      const reason = REASONS.triggerPress
      if (control === 'zoomIn') step(1, reason, event)
      else if (control === 'zoomOut') step(-1, reason, event)
      else if (control === 'reset') reset(reason, event)
      else if (viewport) {
        const width = viewport.clientWidth * ZOOMABLE_VIEW_PAN_STEP
        const height = viewport.clientHeight * ZOOMABLE_VIEW_PAN_STEP
        const x = { up: 0, down: 0, left: width, right: -width }[direction!]
        const y = { up: height, down: -height, left: 0, right: 0 }[direction!]
        controller.panBy(x, y, reason, event)
      }
    },
  }
}

// A renderer that keeps a destroyed instance (StrictMode) builds the api again: the pan stays.
const apis = new WeakMap<AnyInstance, ZoomableViewApi>()
const apiOf = (part: { api: unknown }) => part.api as ZoomableViewApi

const controlDisabled: Record<
  ZoomableViewControl,
  (state: View, options: Options, props: ZoomableViewControlProps) => boolean
> = {
  zoomIn: (state, options) => {
    const zoom = zoomOf(state, options)
    return getZoomableViewStepZoom(zoom, 1, options) <= zoom
  },
  zoomOut: (state, options) => {
    const zoom = zoomOf(state, options)
    return getZoomableViewStepZoom(zoom, -1, options) >= zoom
  },
  reset: isReset,
  pan: (state, options, props) => !canPan(state, options, props.direction!),
}

const isControlDisabled =
  (control: ZoomableViewControl) =>
  (state: View, options: Options, props: ZoomableViewControlProps) =>
    Boolean(options.disabled || props.disabled) || controlDisabled[control](state, options, props)

const controlPressable = (control: ZoomableViewControl) =>
  /* @__PURE__ */ pressable({
    slot: control,
    disabled: isControlDisabled(control),
    native: (_: unknown, props: ZoomableViewControlProps) => props.nativeButton ?? true,
    focusableWhenDisabled: () => true,
  })

const controlProps = () => ({
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the button should ignore user interaction. It stays focusable.',
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
  }),
})

const getControlLabel = (
  control: ZoomableViewControl,
  options: Options,
  props: ZoomableViewControlProps,
) => {
  const labels = getZoomableViewLabels(options.labels)
  return control === 'pan' ? getZoomableViewPanLabel(labels, props.direction!) : labels[control]
}

const controlAttrs = (control: ZoomableViewControl) => ({
  'aria-label': (_: View, options: Options, props: ZoomableViewControlProps) =>
    getControlLabel(control, options, props),
  'aria-controls': /* @__PURE__ */ ref('viewport'),
  'data-disabled': (state: View, options: Options, props: ZoomableViewControlProps) =>
    on(isControlDisabled(control)(state, options, props)),
})

const controlSlot = (control: ZoomableViewControl) => ({
  props: controlProps(),
  attrs: controlAttrs(control),
  press: (part: any, event: Event) => {
    if (!isControlDisabled(control)(part.state, part.options, part.props)) {
      apiOf(part).press(control, event, part.props)
    }
  },
  state: (state: View, options: Options, props: ZoomableViewControlProps) => ({
    disabled: isControlDisabled(control)(state, options, props),
  }),
})

const viewAttrs = {
  'data-zoomed': (state: View, options: Options) => on(isZoomed(state, options)),
  'data-panning': (state: View) => on(state.gesture === 'pan'),
  'data-pinching': (state: View) => on(state.gesture === 'pinch'),
  'data-disabled': (_: View, options: Options) => on(options.disabled),
}

const viewState = (state: View, options: Options) => ({
  zoom: zoomOf(state, options),
  zoomed: isZoomed(state, options),
  panning: state.gesture === 'pan',
  pinching: state.gesture === 'pinch',
  disabled: options.disabled,
})

/**
 * ZoomableView as a primitive: the Viewport is a focusable, named group that clips the Content, and
 * the Content gets the zoom and the pan as CSS variables for the app's `transform`. The gestures
 * are `PanZoomController`'s. Every gesture has a key and a button. Fitted, the page keeps one
 * finger, the plain wheel and the arrow keys. The status region and the instructions are the
 * Root's last children, which a renderer writes.
 */
export const zoomableViewPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'zoomable-view',
  options: zoomableViewOptions,
  uses: [
    controlPressable('zoomIn'),
    controlPressable('zoomOut'),
    controlPressable('reset'),
    controlPressable('pan'),
  ],
  state: () => ({
    pan: { x: 0, y: 0 } as ZoomableViewOffset,
    gesture: null as PanZoomGesture,
    directions: null as string | null,
    panned: false,
    hydrated: false,
  }),
  client: () => ({ hydrated: true }),
  api: (context) => getOrCreate(apis, context.instance, () => createApi(context as never)),
  slots: (slot) => ({
    root: slot({
      attrs: viewAttrs,
      bind: (_, part) => apiOf(part).attachRoot(part.watchProps && ((fn) => part.watchProps!(fn))),
      state: viewState,
    }),
    viewport: slot({
      props: {
        /** The author's `aria-labelledby`: the Viewport then takes no `labels.viewport`. */
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        role: 'group',
        tabindex: (_, options) => (options.disabled ? undefined : '0'),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-label': (_, options, props) =>
          props['aria-labelledby'] ? undefined : getZoomableViewLabels(options.labels).viewport,
        'aria-roledescription': (_, options) =>
          getZoomableViewLabels(options.labels).roleDescription || undefined,
        'aria-describedby': /* @__PURE__ */ ref(
          'instructions',
          undefined,
          (state, options: Options) => getZoomableViewInstructionsText(state, options) !== '',
        ),
        'aria-keyshortcuts': (_, options) =>
          options.disabled ? undefined : ZOOMABLE_VIEW_KEY_SHORTCUTS,
        'aria-disabled': (_, options) => (options.disabled ? 'true' : undefined),
        // Only once the script runs: without it the browser's own pinch works on the box.
        style: (state, options) => {
          const touchAction =
            state.hydrated &&
            getZoomableViewTouchAction({
              zoomed: isZoomed(state, options),
              pinchZoom: options.pinchZoom,
              doubleTapZoom: options.doubleTapZoom,
              disabled: options.disabled,
            })
          return touchAction ? `touch-action: ${touchAction}` : undefined
        },
        ...viewAttrs,
      },
      on: { keydown: (event, part) => apiOf(part).viewportKeyDown(event, part.el) },
      bind: (el, part) => apiOf(part).attachViewport(el),
      state: viewState,
    }),
    content: slot({
      attrs: {
        style: (state, options) =>
          `--zoomable-view-zoom: ${zoomOf(state, options)}; ` +
          `--zoomable-view-pan-x: ${state.pan.x}px; ` +
          `--zoomable-view-pan-y: ${state.pan.y}px`,
      },
      bind: (el, part) => apiOf(part).attachContent(el),
      state: (state, options) => ({
        zoom: zoomOf(state, options),
        zoomed: isZoomed(state, options),
      }),
    }),
    zoomIn: slot(controlSlot('zoomIn')),
    zoomOut: slot(controlSlot('zoomOut')),
    reset: slot(controlSlot('reset')),
    pan: slot({
      ...controlSlot('pan'),
      props: {
        direction: /* @__PURE__ */ opt.enum(PAN_ZOOM_DIRECTIONS, {
          doc: 'The way the view moves over the content.',
        }),
        ...controlProps(),
      },
      state: (state: View, options: Options, props: ZoomableViewControlProps) => ({
        direction: props.direction!,
        disabled: isControlDisabled('pan')(state, options, props),
      }),
    }),
    value: slot({
      state: (state, options) => ({ zoom: zoomOf(state, options) }),
    }),
    instructions: slot({ attrs: { hidden: '' } }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: visuallyHiddenCssText,
      },
      bind: (el, part) => apiOf(part).attachStatus(el),
    }),
  }),
})

/** The element each part renders as; the Root renders `instructions` and `status` as its last children. */
export const zoomableViewTags = {
  root: 'div',
  viewport: 'div',
  content: 'div',
  zoomIn: 'button',
  zoomOut: 'button',
  reset: 'button',
  pan: 'button',
  value: 'span',
  instructions: 'div',
  status: 'div',
} as const

const VIEW_ATTRIBUTES = {
  'data-zoomed': 'Present while the content is zoomed in.',
  'data-panning': 'Present while the content is dragged.',
  'data-pinching': 'Present while two fingers zoom the content.',
  'data-disabled': 'Present when the component is disabled.',
}
const CONTROL_ATTRIBUTES = { 'data-disabled': 'Present when the button does nothing.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const zoomableViewDocs = {
  component: 'ZoomableView',
  source: 'packages/ui-dom/src/zoomable-view.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'ZoomableViewRoot',
      description:
        'Groups the parts and holds the zoom.\nRenders a `<div>` element, with the instructions and the status region as its last children.',
      options: true,
      props: {
        defaultZoom: {
          description: 'The zoom when the component is initially rendered.',
        },
        onZoomChange: {
          type: '((zoom: number, eventDetails: ZoomableViewZoomChangeEventDetails) => void)',
          description: 'Event handler called when the zoom changes.',
        },
        onPanChange: {
          type: '((pan: ZoomableViewOffset, eventDetails: ZoomableViewPanChangeEventDetails) => void)',
        },
        labels: { type: 'Partial<ZoomableViewLabels>' },
        actionsRef: { type: 'React.RefObject<ZoomableViewActions | null>' },
      },
      attributes: VIEW_ATTRIBUTES,
    },
    Viewport: {
      slot: 'viewport',
      export: 'ZoomableViewViewport',
      description:
        'The box the content is seen through: it takes the gestures and, with focus, the keys. Give it a\nsize and clip its overflow. Name it with `labels.viewport` or `aria-labelledby`.\nRenders a `<div>` element.',
      attributes: VIEW_ATTRIBUTES,
    },
    Content: {
      slot: 'content',
      export: 'ZoomableViewContent',
      description:
        'What is zoomed: an image, a drawing or any box, centred and fitted in the Viewport by your CSS,\nwhich also writes its `transform` from the variables. Use `render` for an `<img>`.\nRenders a `<div>` element.',
      cssVariables: {
        '--zoomable-view-zoom': { description: 'The zoom, `1` when fitted.', type: 'number' },
        '--zoomable-view-pan-x': { description: 'The horizontal offset.', type: 'length' },
        '--zoomable-view-pan-y': { description: 'The vertical offset.', type: 'length' },
      },
    },
    ZoomIn: {
      slot: 'zoomIn',
      export: 'ZoomableViewZoomIn',
      description: 'Zooms in by `zoomStep`.\nRenders a `<button>` element.',
      attributes: CONTROL_ATTRIBUTES,
    },
    ZoomOut: {
      slot: 'zoomOut',
      export: 'ZoomableViewZoomOut',
      description: 'Zooms out by `zoomStep`.\nRenders a `<button>` element.',
      attributes: CONTROL_ATTRIBUTES,
    },
    Reset: {
      slot: 'reset',
      export: 'ZoomableViewReset',
      description: 'Fits the content again.\nRenders a `<button>` element.',
      attributes: CONTROL_ATTRIBUTES,
    },
    Pan: {
      slot: 'pan',
      export: 'ZoomableViewPan',
      description:
        'Moves the view over a zoomed content in one direction, for those who cannot drag.\nRenders a `<button>` element.',
      props: { direction: { required: true } },
      attributes: CONTROL_ATTRIBUTES,
    },
    Value: {
      slot: 'value',
      export: 'ZoomableViewValue',
      description:
        'The zoom as text, "200%" by default. A change is not announced from here.\nRenders a `<span>` element.',
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const zoomableViewSamples = { zoom: [1, 2] }

export const zoomableViewTree: PartTree = {
  component: 'ZoomableView',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Viewport', children: [{ part: 'Content', children: ['Map of the valley'] }] },
      { part: 'ZoomIn', children: ['+'] },
      { part: 'ZoomOut', children: ['-'] },
      { part: 'Reset', children: ['Fit'] },
      { part: 'Pan', props: { direction: 'up' }, children: ['Up'] },
      { part: 'Pan', props: { direction: 'down' }, children: ['Down'] },
      { part: 'Pan', props: { direction: 'left' }, children: ['Left'] },
      { part: 'Pan', props: { direction: 'right' }, children: ['Right'] },
      { part: 'Value' },
    ],
  },
}
