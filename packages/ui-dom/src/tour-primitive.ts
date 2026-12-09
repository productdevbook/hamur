import {
  TOUR_CENTERED_POSITIONER_STYLE,
  getTourBackdropProps,
  getTourDuplicateStepIds,
  getTourLabels,
  getTourNextText,
  getTourProgressText,
  getTourSpotlightProps,
  getTourStepInfo,
  getTourStepLabel,
} from '@hamur/ui-core'
import type {
  TourHole,
  TourLabels,
  TourMissingTarget,
  TourSpotlightRadius,
  TourStepInfo,
  TourViewport,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { retainedRuntime } from './popups/popupRuntime'
import type { PopupRenderer } from './popups/popupRuntime'
import {
  buttonAttrs,
  buttonProps,
  on,
  openAttrs,
  placedAttrs,
  popupRuntimeState,
  positionerProps,
  starting,
  transitionAttrs,
  popupPrimitiveAsleep,
} from './popups/popupSlots'
import { PrimitiveHandle } from './popups/primitiveHandle'
import { createTourRuntime } from './popups/tourRuntime'
import type { TourRuntime } from './popups/tourRuntime'
import type { DomTourStep } from './tour'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export type { TourRuntime, TourState } from './popups/tourRuntime'
const value = <T>() => /* @__PURE__ */ opt.value<T>()

const tourOptions = /* @__PURE__ */ defineOptions({
  steps: /* @__PURE__ */ opt.value<readonly DomTourStep[]>({ default: [] }),
  open: value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  step: /* @__PURE__ */ opt.value<string | undefined>({ model: true }),
  defaultStep: value<string | undefined>(),
  onStepChange: /* @__PURE__ */ opt.callback<(stepId: string, details: any) => void>(),
  modal: /* @__PURE__ */ opt.value<boolean | 'trap-focus'>({ default: true }),
  disablePointerDismissal: /* @__PURE__ */ opt.boolean({
    default: true,
  }),
  disableTargetInteraction: /* @__PURE__ */ opt.boolean({
    default: false,
  }),
  keyboardNavigation: /* @__PURE__ */ opt.boolean({ default: true }),
  describeTarget: /* @__PURE__ */ opt.boolean({ default: true }),
  spotlightPadding: /* @__PURE__ */ opt.number({ default: 8 }),
  spotlightRadius: /* @__PURE__ */ opt.value<TourSpotlightRadius>({
    default: 'auto',
  }),
  targetTimeout: /* @__PURE__ */ opt.number({ default: 3000 }),
  missingTarget: /* @__PURE__ */ opt.enum(['skip', 'center', 'close'] as const, {
    default: 'skip' as TourMissingTarget,
  }),
  labels: value<Partial<TourLabels> | undefined>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  handle: value<TourHandle | undefined>(),
  /** What the renderer gives the popup layer (`flushSync`, the floating tree, the direction). */
  renderer: /* @__PURE__ */ opt.value<PopupRenderer | undefined>({ internal: true }),
})

export type TourOptions = ResolvedOptions<typeof tourOptions>

export const tourState = (options: TourOptions) => ({
  ...popupRuntimeState(Boolean(options.open ?? options.defaultOpen), {}),
  shownStepId: null as string | null,
  resolving: false,
  centered: false,
  hole: null as TourHole | null,
  viewport: { width: 0, height: 0 } as TourViewport,
  /** The direction of the last step change, `undefined` on open. */
  stepDirection: undefined as 'next' | 'previous' | undefined,
  /** The last move came from scroll, resize or layout, not a step change. */
  moved: false,
  /** The Titles bound: the Popup is named by its step without one. */
  titles: 0,
  /** The renderer committed the Root: targets are looked up in the document from then on. */
  hydrated: false,
})

export type TourView = StateView<ReturnType<typeof tourState>>

const runtimeOf = (api: unknown) => api as TourRuntime
const labelCache = new WeakMap<object, TourLabels>()
const NO_LABELS = {}

/** The labels with the Root's overrides, the same object while `labels` is. */
export function tourLabelsOf(options: { labels?: Partial<TourLabels> | undefined }) {
  const key = options.labels ?? NO_LABELS
  let labels = labelCache.get(key)
  if (!labels) labelCache.set(key, (labels = getTourLabels(options.labels)))
  return labels
}

/** The shown step's position: `-1` and not first or last while no step is shown. */
export const tourStepInfo = (state: { shownStepId: string | null }, options: TourOptions) =>
  getTourStepInfo(options.steps, state.shownStepId)

/** The shown step, kept through the exit transition. */
export const tourShownStep = (state: { shownStepId: string | null }, options: TourOptions) =>
  state.shownStepId == null
    ? undefined
    : options.steps.find((step) => step.id === state.shownStepId)

export interface TourChildArgs extends Omit<TourStepInfo, 'index'> {
  step: DomTourStep | null
  index: number
  open: boolean
}

/** What the Root's function child receives. */
export function tourChildArgs(
  state: { shownStepId: string | null; open: boolean },
  options: TourOptions,
): TourChildArgs {
  const step = tourShownStep(state, options) ?? null
  const info = getTourStepInfo(options.steps, step ? state.shownStepId : null)
  return { step, ...info, open: state.open }
}

export type TourTextSlot = 'progress' | 'previous' | 'next' | 'skip' | 'close'

/** The text a part renders when it has no children. */
export function tourText(
  slot: TourTextSlot,
  state: { shownStepId: string | null },
  options: TourOptions,
) {
  const labels = tourLabelsOf(options)
  const info = tourStepInfo(state, options)
  switch (slot) {
    case 'progress':
      return getTourProgressText(labels, info.index, info.count)
    case 'next':
      return getTourNextText(labels, info.last)
    default:
      return labels[slot]
  }
}

const centeredStyle = /* @__PURE__ */ styleToString(TOUR_CENTERED_POSITIONER_STYLE)
// In place the reset writes the insets as longhands, and React warns when `inset` meets them.
const centeredInPlace = /* @__PURE__ */ styleToString({
  ...TOUR_CENTERED_POSITIONER_STYLE,
  inset: null,
  top: 0,
  right: 0,
  bottom: 0,
  left: 0,
})
const unplaced = (state: TourView) => state.centered
const side = (state: TourView) => (unplaced(state) ? undefined : state.side)
const align = (state: TourView) => (unplaced(state) ? undefined : state.align)
const shown = (state: TourView) => state.shownStepId != null
const never = () => false
const nativeOf = (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true
const stepAttrs = {
  'data-first': (state: TourView, options: TourOptions) => on(tourStepInfo(state, options).first),
  'data-last': (state: TourView, options: TourOptions) => on(tourStepInfo(state, options).last),
}
const { anchor: _anchor, disableAnchorTracking: _tracking, ...placement } = positionerProps()

/**
 * Tour as a primitive on the popup layer (01 · The primitive, Popup layer;
 * `docs/design/log/as-built/536-core.md`): a popover whose popup is anchored to the shown step's
 * target, with the step model, the spotlight and the pointer blocker of `TourController` and
 * `createTourRuntime`. The portal, its container and the detached triggers are the `popup`
 * capability each renderer implements once.
 */
export const tourPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tour',
  options: tourOptions,
  uses: [
    {
      name: 'popup',
      capability: { name: 'popup', slots: ['portal'], portal: 'portal', handle: 'handle' },
    },
    /* @__PURE__ */ pressable({
      slot: 'previous',
      disabled: (state: TourView, options: TourOptions) => tourStepInfo(state, options).first,
      native: nativeOf,
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        props.focusableWhenDisabled ?? true,
    }),
    /* @__PURE__ */ pressable({ slot: 'next', disabled: never, native: nativeOf }),
    /* @__PURE__ */ pressable({ slot: 'skip', disabled: never, native: nativeOf }),
    /* @__PURE__ */ pressable({ slot: 'close', disabled: never, native: nativeOf }),
  ],
  state: tourState,
  // Awake in development with duplicate step ids, so the controller reports them on mount.
  asleep: (options) =>
    popupPrimitiveAsleep(options) &&
    (process.env.NODE_ENV === 'production' || getTourDuplicateStepIds(options.steps).length === 0),
  api: /* @__PURE__ */ retainedRuntime(createTourRuntime),
  client: () => ({ hydrated: true }),
  slots: (slot) => ({
    trigger: slot({
      props: {
        key: /* @__PURE__ */ opt.id(),
        ...buttonProps,
        step: /* @__PURE__ */ opt.string(),
        handle: /* @__PURE__ */ opt.value(),
      },
      attrs: {
        id: (_, __, props) => props.key,
        'data-base-ui-click-trigger': '',
        'aria-haspopup': 'dialog',
        'data-popup-open': (state) => on(state.open),
        'data-disabled': (_, __, props) => on(props.disabled),
        ...buttonAttrs,
      },
      on: {
        pointerdown: (event, part) =>
          runtimeOf(part.api).triggerEvent('pointerdown', event, part.el, part.props),
        mousedown: (event, part) =>
          runtimeOf(part.api).triggerEvent('mousedown', event, part.el, part.props),
        keydown: (event, part) =>
          runtimeOf(part.api).triggerEvent('keydown', event, part.el, part.props),
      },
      press: (part, event) => runtimeOf(part.api).triggerEvent('click', event, part.el, part.props),
      bind: (el, part) => runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
      state: (state, _, props) => ({ open: state.open, disabled: props.disabled }),
    }),
    portal: slot({
      props: {
        keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
        container: /* @__PURE__ */ opt.value(),
      },
      attrs: { 'data-base-ui-portal': '' },
      present: (state, _, props) => (state.mounted && shown(state)) || props.keepMounted,
      bind: (el, part) => runtimeOf(part.api).bindPortal(el as HTMLElement, part),
    }),
    backdrop: slot({
      attrs: {
        role: 'presentation',
        'aria-hidden': 'true',
        hidden: (state) => on(!state.mounted),
        style: (state) =>
          styleToString(
            getTourBackdropProps(state.hole, state.viewport).style as Record<string, unknown>,
          ),
        ...openAttrs,
        ...transitionAttrs,
        'data-centered': (state) => on(state.centered),
      },
      present: (state, options) => tourShownStep(state, options)?.backdrop !== false,
      state: (state) => ({
        open: state.open,
        centered: state.centered,
        transitionStatus: state.transitionStatus,
      }),
    }),
    spotlight: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (state) =>
          state.hole
            ? styleToString(getTourSpotlightProps(state.hole).style as Record<string, unknown>)
            : undefined,
        ...openAttrs,
        ...transitionAttrs,
        'data-instant': (state) => on(state.moved),
      },
      present: (state) => state.hole != null,
      state: (state) => ({
        open: state.open,
        instant: state.moved,
        transitionStatus: state.transitionStatus,
      }),
    }),
    positioner: slot({
      props: placement,
      attrs: {
        role: 'presentation',
        hidden: (state) => on(!state.mounted || !shown(state)),
        style: (state) =>
          `${
            state.centered
              ? state.topLayerBox
                ? state.topLayerBox + centeredInPlace
                : centeredStyle
              : state.positionerStyle
          }${state.open ? '' : 'pointer-events: none;'}${starting(state)}`,
        ...openAttrs,
        'data-anchor-hidden': (state) => on(state.anchorHidden),
        'data-side': side,
        'data-align': align,
        'data-centered': (state) => on(state.centered),
        'data-instant': (state) => on(state.moved),
      },
      bind: (el, part) => runtimeOf(part.api).bindPositioner(el as HTMLElement, part),
      state: (state) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        anchorHidden: state.anchorHidden,
        centered: state.centered,
        instant: state.moved,
      }),
    }),
    popup: slot({
      props: {
        initialFocus: /* @__PURE__ */ opt.value(),
        finalFocus: /* @__PURE__ */ opt.value(),
      },
      attrs: {
        role: 'dialog',
        tabindex: '-1',
        'data-base-ui-focusable': '',
        'aria-labelledby': /* @__PURE__ */ ref('title'),
        'aria-label': (state, options) => {
          if (state.titles > 0) return undefined
          const info = tourStepInfo(state, options)
          return getTourStepLabel(tourLabelsOf(options), info.index, info.count)
        },
        'aria-describedby': /* @__PURE__ */ ref('description'),
        'aria-busy': (state) => (state.resolving ? 'true' : undefined),
        style: starting,
        ...openAttrs,
        ...transitionAttrs,
        'data-side': side,
        'data-align': align,
        'data-instant': (state) => state.instant,
        ...stepAttrs,
        'data-centered': (state) => on(state.centered),
        'data-direction': (state) => state.stepDirection,
        'data-resolving': (state) => on(state.resolving),
      },
      on: {
        keydown: (event, part) => runtimeOf(part.api).popupEvent('keydown', event),
        pointerdown: (event, part) => runtimeOf(part.api).popupEvent('pointerdown', event),
        mousedown: (event, part) => runtimeOf(part.api).popupEvent('mousedown', event),
      },
      bind: (el, part) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
      state: (state, options) => {
        const info = tourStepInfo(state, options)
        return {
          open: state.open,
          side: state.side,
          align: state.align,
          instant: state.instant,
          transitionStatus: state.transitionStatus,
          first: info.first,
          last: info.last,
          centered: state.centered,
          direction: state.stepDirection,
          resolving: state.resolving,
        }
      },
    }),
    arrow: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (state) => state.arrowStyle,
        ...openAttrs,
        ...placedAttrs,
        'data-uncentered': (state) => on(state.arrowUncentered),
      },
      present: (state) => !state.centered,
      bind: (el, part) => runtimeOf(part.api).bindArrow(el, part),
      state: (state) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        uncentered: state.arrowUncentered,
      }),
    }),
    title: slot({
      bind: (_, part) => runtimeOf(part.api).bindTitle(),
    }),
    description: slot({
      bind: (el, part) => runtimeOf(part.api).bindDescription(el),
    }),
    progress: slot({
      attrs: stepAttrs,
      state: (state, options) => {
        const { index, count, first, last } = tourStepInfo(state, options)
        return { index, count, first, last }
      },
    }),
    previous: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
        }),
      },
      attrs: {
        // Enabled, Previous writes no `aria-disabled` (not `"false"`).
        'aria-disabled': (state, options, props) =>
          tourStepInfo(state, options).first && (props.focusableWhenDisabled || !props.nativeButton)
            ? 'true'
            : undefined,
        'data-disabled': (state, options) => on(tourStepInfo(state, options).first),
      },
      press: ({ api, state, options }, event) => {
        if (!tourStepInfo(state, options).first) runtimeOf(api).previous(event)
      },
      state: (state, options) => ({ disabled: tourStepInfo(state, options).first }),
    }),
    next: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
      },
      attrs: { 'data-last': stepAttrs['data-last'] },
      press: ({ api }, event) => runtimeOf(api).next(event),
      state: (state, options) => ({ last: tourStepInfo(state, options).last }),
    }),
    skip: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
      },
      press: ({ api }, event) => runtimeOf(api).skip(event),
    }),
    close: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
      },
      press: ({ api }, event) => runtimeOf(api).closePress(event),
    }),
  }),
})

/** The element each part renders as; the portal's node and the guards are the renderer's. */
export const tourTags = {
  trigger: 'button',
  portal: 'div',
  backdrop: 'div',
  spotlight: 'div',
  positioner: 'div',
  popup: 'div',
  arrow: 'div',
  title: 'h2',
  description: 'p',
  progress: 'span',
  previous: 'button',
  next: 'button',
  skip: 'button',
  close: 'button',
} as const

/**
 * Controls a Tour imperatively and associates detached `Tour.Trigger` components with a
 * `Tour.Root`. Create one with `Tour.createHandle()` and pass it to the `handle` prop of the root
 * and of any triggers rendered outside of it.
 *
 * The imperative methods take effect only while a root using this handle is mounted; calls made
 * before a root attaches (or after it unmounts) are ignored.
 */
export class TourHandle extends PrimitiveHandle {
  constructor() {
    super('Tour')
  }

  /**
   * Opens the tour. With a trigger id, the tour starts at that trigger's `step` and returns focus
   * to it at the end.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   */
  open(triggerId?: string) {
    this.openByTrigger(triggerId)
  }

  /**
   * Closes the tour.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   */
  close() {
    this.closePopup()
  }

  /**
   * Whether the tour is currently open. Returns `false` while no root is attached to the handle.
   */
  get isOpen() {
    return this.attachedStore?.select('open') ?? false
  }
}

/**
 * Creates a new handle to connect a Tour.Root with detached Tour.Trigger components.
 */
export function createTourHandle(): TourHandle {
  return new TourHandle()
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const tourSamples = {
  modal: [true, false, 'trap-focus'],
  defaultStep: [undefined, 'last'],
}

export const tourTree: PartTree = {
  component: 'Tour',
  root: {
    part: 'div',
    children: [
      {
        part: 'button',
        props: { id: 'ssr-tour-first', type: 'button' },
        children: ['First'],
      },
      {
        part: 'Root',
        props: {
          steps: [
            { id: 'first', target: '#ssr-tour-first' },
            { id: 'middle' },
            { id: 'last', target: '#ssr-tour-first', side: 'top' },
          ],
        },
        options: true,
        children: [
          {
            part: 'Trigger',
            bind: { disabled: 'disabled', step: { when: 'triggerStep', value: 'middle' } },
            children: ['Start'],
          },
          {
            part: 'Portal',
            when: '!inPlace',
            bind: { keepMounted: 'keepMounted' },
            children: [
              { part: 'Backdrop' },
              { part: 'Spotlight' },
              {
                part: 'Positioner',
                keep: true,
                children: [
                  {
                    part: 'Popup',
                    children: [
                      { part: 'Arrow' },
                      { part: 'Title', children: ['Title'] },
                      { part: 'Description', children: ['Description'] },
                      { part: 'Progress' },
                      { part: 'Previous' },
                      { part: 'Next' },
                      { part: 'Skip' },
                      { part: 'Close' },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
