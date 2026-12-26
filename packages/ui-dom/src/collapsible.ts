import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { AnimationFrame } from '@hamur/ui-utils/useAnimationFrame'
import { Timeout } from '@hamur/ui-utils/useTimeout'
import { ownerWindow } from '@hamur/ui-utils/owner'
import { warn } from '@hamur/ui-utils/warn'
import {
  COLLAPSIBLE_PANEL_HEIGHT_VAR,
  COLLAPSIBLE_PANEL_WIDTH_VAR,
  createChangeEventDetails,
  EMPTY_PANEL_DIMENSIONS,
  getCollapsiblePanelRenderState,
  REASONS,
} from '@hamur/ui-core'
import type {
  CollapsibleAnimationType,
  CollapsibleChangeEventDetails,
  CollapsiblePanelRenderState,
  CollapsibleTransitionStatus,
  PanelDimensions,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Behavior,
  Context,
  PartContext,
  ResolvedOptions,
  StateView,
} from '@hamur/ui-core/primitive/index'
import { createAnimationsFinished } from './popups/animations'
import type { PartTree } from '@hamur/ui-core/primitive/index'

const STARTING_STYLE = 'data-starting-style'

function getDimensions(element: HTMLElement) {
  return { height: element.scrollHeight, width: element.scrollWidth }
}

function hasNonZeroDuration(value: string) {
  return value
    .split(',')
    .map((part) => part.trim())
    .some((part) => part !== '' && Number.parseFloat(part) > 0)
}

/** Whether the panel's computed style animates with a CSS transition, a CSS animation or neither. */
export function getPanelAnimationType(
  element: HTMLElement,
  hasSuppressedMountAnimation: boolean,
): CollapsibleAnimationType {
  const panelStyles = ownerWindow(element).getComputedStyle(element)
  const hasAnimation =
    (panelStyles.animationName
      .split(',')
      .map((name) => name.trim())
      .some((name) => name !== '' && name !== 'none') ||
      hasSuppressedMountAnimation) &&
    hasNonZeroDuration(panelStyles.animationDuration)
  const hasTransition = hasNonZeroDuration(panelStyles.transitionDuration)

  if (hasAnimation && hasTransition) {
    /* istanbul ignore else -- `process.env.NODE_ENV` is a build-time constant under test */
    if (process.env.NODE_ENV !== 'production') {
      warn(
        'CSS transitions and CSS animations both detected on Collapsible or Accordion panel.',
        'Only one of either animation type should be used.',
      )
    }
    return 'css-transition'
  }
  if (hasTransition) {
    return 'css-transition'
  }
  if (hasAnimation) {
    return 'css-animation'
  }
  return 'none'
}

/**
 * Temporarily overrides an inline style property. Returns a cleanup that restores the previous
 * inline value and priority.
 */
function setTemporaryStyle(element: HTMLElement, property: string, value: string): () => void {
  const previousValue = element.style.getPropertyValue(property)
  const previousPriority = element.style.getPropertyPriority(property)

  element.style.setProperty(property, value)

  return () => {
    if (previousValue === '') {
      element.style.removeProperty(property)
      return
    }
    element.style.setProperty(property, previousValue, previousPriority)
  }
}

/**
 * Temporarily resets inline alignment styles that can distort scroll-based size measurements,
 * then restores them on the next animation frame. The returned cleanup cancels the scheduled
 * restore and reapplies the original styles immediately.
 */
function resetLayoutStyles(element: HTMLElement): () => void {
  const originalLayoutStyles = {
    'justify-content': element.style.justifyContent,
    'align-items': element.style.alignItems,
    'align-content': element.style.alignContent,
    'justify-items': element.style.justifyItems,
  }

  Object.keys(originalLayoutStyles).forEach((key) => {
    element.style.setProperty(key, 'initial', 'important')
  })

  function restoreLayoutStyles() {
    Object.entries(originalLayoutStyles).forEach(([key, value]) => {
      if (value === '') {
        element.style.removeProperty(key)
        return
      }
      element.style.setProperty(key, value)
    })
  }

  const frame = AnimationFrame.request(restoreLayoutStyles)

  return () => {
    AnimationFrame.cancel(frame)
    restoreLayoutStyles()
  }
}

/** The adapter's committed state, read when a method runs. */
export interface CollapsiblePanelSnapshot {
  open: boolean
  mounted: boolean
  /** The root's transition status. */
  transitionStatus: CollapsibleTransitionStatus
  /** The panel's own transition status (the root's, or `idle` while forced). */
  panelTransitionStatus: CollapsibleTransitionStatus
  shouldPreventOpenAnimation: boolean
}

export interface CollapsiblePanelParams {
  /** The latest committed `open`, which can be newer than a snapshot an async callback closed over. */
  getLatestOpen(): boolean
  setDimensions(dimensions: PanelDimensions): void
  setMounted(mounted: boolean): void
  setOpen(open: boolean): void
  setForcePanelIdle(forced: boolean): void
  onOpenChange(open: boolean, details: CollapsibleChangeEventDetails): void
  /**
   * The find-in-page open in place of `onOpenChange` and `setOpen`: runs `onOpenChange`, then,
   * unless canceled, `beforeWrite` and the write; whether it was not canceled.
   */
  change?: ((open: boolean, event: Event, beforeWrite: () => void) => boolean) | undefined
  /** Waits for the panel's close animations (an adapter may flush its commit synchronously). */
  runOnceCloseAnimationsFinish(callback: () => void, signal: AbortSignal): void
}

/**
 * The panel's measurement and motion logic: animation type detection, the pixel size the CSS
 * variables expose, temporary style overrides for skipped motion, and `hidden="until-found"`.
 * The adapter holds the dimensions and the forced-idle flag as state and passes them in.
 */
export class CollapsiblePanelController {
  animationType: CollapsibleAnimationType | null = null
  lastMeasuredDimensions: PanelDimensions = EMPTY_PANEL_DIMENSIONS
  /**
   * Keyframe mount animations on initially open panels cause a layout shift during the
   * server-rendered first paint, so the first open lifecycle is suppressed until a first close.
   */
  preventMountAnimation: boolean
  /** React.Activity tears down effects but keeps state; the revealed panel must not replay. */
  preventActivityResumeAnimation = false
  /** `beforematch` reveals immediately: the next open skips author-defined motion once. */
  private shouldSkipNextOpen = false
  private pendingTemporaryStyleRestore: (() => void) | null = null

  constructor(
    initialOpen: boolean,
    private getParams: () => CollapsiblePanelParams,
  ) {
    this.preventMountAnimation = initialOpen
  }

  /** Passing `false` clears the current dimensions without caching a measurement. */
  setDimensions(next: PanelDimensions, shouldCacheMeasurement = true) {
    if (shouldCacheMeasurement) {
      this.lastMeasuredDimensions = next
    }
    this.getParams().setDimensions(next)
  }

  restorePendingTemporaryStyle() {
    this.pendingTemporaryStyleRestore?.()
    this.pendingTemporaryStyleRestore = null
  }

  private setPendingTemporaryStyleRestore(restore: () => void) {
    this.restorePendingTemporaryStyle()
    this.pendingTemporaryStyleRestore = () => {
      this.pendingTemporaryStyleRestore = null
      restore()
    }
  }

  /** Teardown that keeps state (React.Activity) must not replay the open keyframes on reveal. */
  markActivityResumeAnimationSuppressed(
    snapshot: Pick<CollapsiblePanelSnapshot, 'open' | 'mounted'>,
  ) {
    if (snapshot.open && snapshot.mounted && this.animationType === 'css-animation') {
      this.preventActivityResumeAnimation = true
    }
  }

  /** Cleanup of the mount effect. */
  dispose(snapshot: Pick<CollapsiblePanelSnapshot, 'open' | 'mounted'>) {
    this.markActivityResumeAnimationSuppressed(snapshot)
    this.restorePendingTemporaryStyle()
  }

  /**
   * The layout pass: measures the panel and decides, per transition status, whether to neutralize
   * author-defined motion. Returns the effect cleanup.
   */
  syncLayout(
    panel: HTMLElement | null,
    snapshot: CollapsiblePanelSnapshot,
  ): (() => void) | undefined {
    const { open, mounted, transitionStatus, shouldPreventOpenAnimation } = snapshot
    const params = this.getParams()

    // A render function can remove the panel on close. Clear one-shot suppression even without
    // an element, so the next open animates normally.
    if (!open) {
      this.preventMountAnimation = false
      this.preventActivityResumeAnimation = false
    }

    if (!panel) {
      return undefined
    }

    // `beforematch` can force a `0s` duration. Restore the authored one before detecting the
    // next close animation type, or that first close reads as "no motion".
    if (!open && this.pendingTemporaryStyleRestore) {
      this.restorePendingTemporaryStyle()
    }

    const animationType = getPanelAnimationType(panel, shouldPreventOpenAnimation)
    this.animationType = animationType

    // Initially open keyframe panels skip their first paint animation, but the expanded size is
    // cached so the first close animation starts from pixels instead of `auto`.
    if (
      open &&
      transitionStatus === 'idle' &&
      this.preventMountAnimation &&
      animationType === 'css-animation'
    ) {
      this.lastMeasuredDimensions = getDimensions(panel)
      return undefined
    }

    // Opening: measure the expanded size and, when necessary, neutralize motion.
    if (open && transitionStatus === 'starting') {
      const skipNextOpen = this.shouldSkipNextOpen
      this.shouldSkipNextOpen = false

      if (animationType === 'none') {
        this.setDimensions(getDimensions(panel))
        params.setForcePanelIdle(true)
        return undefined
      }

      if (animationType === 'css-transition') {
        const restoreLayoutStyles = resetLayoutStyles(panel)
        this.setDimensions(getDimensions(panel))

        if (!skipNextOpen) {
          return restoreLayoutStyles
        }

        const restoreTransitionDuration = setTemporaryStyle(panel, 'transition-duration', '0s')
        this.setPendingTemporaryStyleRestore(restoreTransitionDuration)
        params.setForcePanelIdle(true)
        return restoreLayoutStyles
      }

      this.setDimensions(getDimensions(panel))

      const restoreAnimationName = setTemporaryStyle(panel, 'animation-name', 'none')
      if (!skipNextOpen) {
        restoreAnimationName()
        return undefined
      }

      const restoreAnimationDuration = setTemporaryStyle(panel, 'animation-duration', '0s')

      restoreAnimationName()
      this.setPendingTemporaryStyleRestore(restoreAnimationDuration)
      params.setForcePanelIdle(true)

      return undefined
    }

    // Close requested: capture the current size before the deferred ending phase applies the
    // closed styles, so close transitions start from a measured pixel value.
    if (!open && mounted && (transitionStatus === 'idle' || transitionStatus === 'starting')) {
      if (animationType === 'none') {
        this.setDimensions(EMPTY_PANEL_DIMENSIONS, false)
        params.setMounted(false)
        return undefined
      }

      this.setDimensions(getDimensions(panel))
      return undefined
    }

    if (transitionStatus !== 'ending') {
      return undefined
    }

    // `transitionStatus` flipped to `ending` before this pass ran, so the close branch was
    // skipped. Without motion there is nothing to wait for.
    if (animationType === 'none') {
      params.setMounted(false)
      return undefined
    }

    const nextDimensions = getDimensions(panel)
    const hasMeasuredSize = nextDimensions.height > 0 || nextDimensions.width > 0

    if (!hasMeasuredSize) {
      params.setMounted(false)
      return undefined
    }

    this.setDimensions(nextDimensions)

    if (animationType === 'css-animation') {
      const restoreAnimationName = setTemporaryStyle(panel, 'animation-name', 'none')
      restoreAnimationName()
    }

    return undefined
  }

  /** Called when `open` completes its transition: the measured size is no longer needed. */
  handleOpenComplete(open: boolean) {
    // The completion callback can run after a render that closed the panel but before the
    // cleanup of the effect that started it; clearing then would start the close from `0`.
    if (!open) {
      return
    }
    this.setDimensions(EMPTY_PANEL_DIMENSIONS, false)
  }

  /**
   * The close pass, run after the `ending` render committed (so `[data-ending-style]` is
   * present). Returns the effect cleanup.
   */
  syncClosing(
    panel: HTMLElement | null,
    snapshot: CollapsiblePanelSnapshot,
  ): (() => void) | undefined {
    if (snapshot.open || !snapshot.mounted || snapshot.panelTransitionStatus !== 'ending') {
      return undefined
    }

    const params = this.getParams()

    if (!panel) {
      // A render function dropped the panel while it closes: nothing left to animate.
      params.setMounted(false)
      this.setDimensions(EMPTY_PANEL_DIMENSIONS, false)
      return undefined
    }

    const abortController = new AbortController()

    const handleComplete = () => {
      // `open` is always `false` in this pass's closure, so read the latest value: unmounting a
      // panel that has already reopened would drop it from the DOM.
      if (params.getLatestOpen()) {
        return
      }
      params.setMounted(false)
      this.setDimensions(EMPTY_PANEL_DIMENSIONS, false)
    }

    // Chrome can register the exit transition one frame late when an Accordion closes one item
    // while opening another, so wait one frame before watching animations.
    // See https://github.com/mui/base-ui/issues/3099
    const endingStyleFrame = AnimationFrame.request(() => {
      params.runOnceCloseAnimationsFinish(handleComplete, abortController.signal)
    })

    return () => {
      AnimationFrame.cancel(endingStyleFrame)
      abortController.abort()
    }
  }

  /**
   * Forces `hidden="until-found"` back into the DOM: React only supports a boolean `hidden`
   * (https://github.com/react/react/issues/24740).
   */
  syncHiddenUntilFound(panel: HTMLElement | null, hiddenUntilFound: boolean, hidden: boolean) {
    if (!panel || !hiddenUntilFound || !hidden) {
      return
    }
    panel.setAttribute('hidden', 'until-found')
  }

  /** Listens for the browser's find-in-page reveal. Returns the cleanup. */
  registerBeforeMatch(panel: HTMLElement | null): (() => void) | undefined {
    if (!panel) {
      return undefined
    }

    const params = this.getParams()
    const revealDecisionTimeout = Timeout.create()
    let revertRevealFrame = -1

    // Whether the open arrived is decided in a task, not a frame: `setOpen` has already
    // scheduled the adapter's own task by the time the timeout is queued, so the decision drains
    // after the commit. When the consumer ignores the open, no commit is scheduled and the
    // decision holds. The DOM revert then runs in a frame to stay atomic with respect to paint.
    const scheduleRevealRevert = (revertSkippedMotion: boolean, restoreStartingStyle: boolean) => {
      revealDecisionTimeout.start(0, () => {
        if (params.getLatestOpen()) {
          return
        }

        revertRevealFrame = AnimationFrame.request(() => {
          if (params.getLatestOpen()) {
            return
          }

          if (revertSkippedMotion) {
            // The open never happened, so the next one keeps its author-defined motion.
            this.shouldSkipNextOpen = false
          }

          if (restoreStartingStyle) {
            panel.setAttribute(STARTING_STYLE, '')
          }

          panel.setAttribute('hidden', 'until-found')
        })
      })
    }

    const change =
      params.change ??
      ((open: boolean, event: Event, beforeWrite: () => void) => {
        const eventDetails = createChangeEventDetails(REASONS.none, event)
        params.onOpenChange(open, eventDetails)
        if (eventDetails.isCanceled) {
          return false
        }
        beforeWrite()
        params.setOpen(open)
        return true
      })

    const handleBeforeMatch = (event: Event) => {
      if (event.target !== panel || params.getLatestOpen()) return
      let hadStartingStyle = false
      const opened = change(true, event, () => {
        this.shouldSkipNextOpen = true

        // The browser measures the match in the task that dispatches this event, while the state
        // update lands later. Panels kept collapsed by persisted starting styles would still be
        // zero-sized, so drop those styles synchronously here.
        hadStartingStyle = panel.hasAttribute(STARTING_STYLE)
        panel.removeAttribute(STARTING_STYLE)
      })

      // Canceled, the panel must stay hidden: undo the browser's removal of `hidden`. A controlled
      // panel whose `onOpenChange` is ignored never receives the open state, so return it to the
      // fully closed state once the browser has measured.
      scheduleRevealRevert(opened, opened && hadStartingStyle)
    }

    const cleanupBeforeMatchListener = addEventListener(panel, 'beforematch', handleBeforeMatch)

    return () => {
      revealDecisionTimeout.clear()
      AnimationFrame.cancel(revertRevealFrame)
      cleanupBeforeMatchListener()
    }
  }
}

/** What the renderer gives the root. */
export interface CollapsibleRenderer {
  /** Commits the renderer's pending updates synchronously, so the end of a close is not painted. */
  flushSync?: ((fn: () => void) => void) | undefined
}

const collapsibleOptions = /* @__PURE__ */ defineOptions({
  open: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: false,
    reasons: [REASONS.triggerPress, REASONS.none],
    doc: 'Whether the collapsible panel is currently open.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  renderer: /* @__PURE__ */ opt.value<CollapsibleRenderer | undefined>(),
})

const triggerProps = /* @__PURE__ */ defineOptions({
  disabled: /* @__PURE__ */ opt.boolean({
    doc: 'Whether the component should ignore user interaction.',
  }),
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
  }),
})

const panelProps = /* @__PURE__ */ defineOptions({
  hiddenUntilFound: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: "Allows the browser's built-in page search to find and expand the panel contents.",
  }),
  keepMounted: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether to keep the element in the DOM while the panel is hidden.',
  }),
})

type CollapsibleOptions = ResolvedOptions<typeof collapsibleOptions>

/** The state a panel runtime keeps, from whether the panel starts open. */
export const collapsiblePanelState = (open: boolean) => ({
  mounted: open,
  transitionStatus: (open ? 'idle' : undefined) as CollapsibleTransitionStatus,
  dimensions: EMPTY_PANEL_DIMENSIONS,
  forcePanelIdle: false,
  // The panel controller's motion fields, as state so the panel renders them.
  animationType: null as CollapsibleAnimationType | null,
  lastMeasured: EMPTY_PANEL_DIMENSIONS,
  preventMountAnimation: open,
  preventActivityResumeAnimation: false,
})

type PanelStateView = StateView<ReturnType<typeof collapsiblePanelState>>
export interface CollapsiblePanelFlags {
  hiddenUntilFound?: boolean | undefined
  keepMounted?: boolean | undefined
}

/**
 * What a primitive with a collapsible panel (Collapsible, an Accordion item) tells the panel
 * runtime: where its `open` comes from, the panel's flags, and how a press or a find-in-page
 * reveal changes it.
 */
export interface CollapsibleKind {
  open(state: any, options: any): boolean
  flags(state: any, options: any, props: any): CollapsiblePanelFlags
  /** Whether an open writes the state itself, so a press may mount the panel with its write. */
  uncontrolled(context: any): boolean
  /**
   * Runs the change's callbacks, then, unless one canceled it, `beforeWrite` and the write;
   * whether it was not canceled.
   */
  change(
    context: any,
    open: boolean,
    reason: typeof REASONS.triggerPress | typeof REASONS.none,
    event: Event | undefined,
    beforeWrite: (() => void) | undefined,
  ): boolean
  /** The development warning about the panel's flags, once its element is attached. */
  warn?(state: any, options: any, props: any): void
}

/** What the panel renders from the instance's state and its flags. */
export function getPanelRender(
  open: boolean,
  state: PanelStateView,
  flags: CollapsiblePanelFlags,
): CollapsiblePanelRenderState {
  return getCollapsiblePanelRenderState({
    open,
    mounted: state.mounted,
    hiddenUntilFound: Boolean(flags.hiddenUntilFound),
    keepMounted: Boolean(flags.keepMounted),
    transitionStatus: state.transitionStatus,
    forcePanelIdle: state.forcePanelIdle,
    dimensions: state.dimensions,
    lastMeasuredDimensions: state.lastMeasured,
    animationType: state.animationType,
    preventMountAnimation: state.preventMountAnimation,
    preventActivityResumeAnimation: state.preventActivityResumeAnimation,
  })
}

/** The panel's render state for a kind. */
export const panelRenderOf = (kind: CollapsibleKind, state: any, options: any, props: any) =>
  getPanelRender(kind.open(state, options), state, kind.flags(state, options, props))

export interface CollapsibleApi {
  /** The trigger press: the change's callbacks, then the write unless canceled. */
  toggle(event?: Event): boolean
  /** Writes the panel's mounted state (an Accordion item's or a wrapper's own panel). */
  setMounted(mounted: boolean): void
  /** Opens or closes the panel like a press without an event. */
  setOpen(open: boolean): void
  /** The root's element (its `bind`); returns the detach. */
  attachRoot(element: Element, part: PartContext): () => void
  /** The panel's element (its `bind`); returns the detach. */
  attachPanel(element: HTMLElement, part: PartContext): () => void
}

interface CollapsibleRuntime {
  readonly api: CollapsibleApi
  destroy(): void
}

const NOOP = () => {}

/**
 * The open and close of the panel (upstream's `useTransitionStatus` with the idle state and a
 * deferred ending, and `useCollapsiblePanel`): the root's transition status in frames of its own,
 * and the panel controller's passes after each commit of the panel, as React's effects ran them.
 * Its measured size, its forced idle and its motion flags are state, so every part renders them.
 */
function createCollapsibleRuntime(
  context: Context<any, ReturnType<typeof collapsiblePanelState>>,
  kind: CollapsibleKind,
): CollapsibleRuntime {
  const { instance } = context
  const state = context.state as unknown as PanelStateView
  const isOpen = () => kind.open(context.state, context.options)
  const set = context.set as (key: string, value: unknown) => void
  // On the shared scheduler as upstream's `useTransitionStatus`: the close pass's frame, requested
  // after the `ending` commit, then always runs a frame later, never in the frame of `ending`.
  const frame = AnimationFrame.create()
  let panel: HTMLElement | null = null
  const flush = (fn: () => void) => {
    const flushSync = (context.options as { renderer?: CollapsibleRenderer }).renderer?.flushSync
    if (flushSync) flushSync(fn)
    else fn()
  }
  const closeWait = createAnimationsFinished({ getElement: () => panel, flush })
  const openWait = createAnimationsFinished({
    getElement: () => panel,
    waitForStartingStyleRemoved: true,
    flush,
  })
  const params: CollapsiblePanelParams = {
    getLatestOpen: isOpen,
    setDimensions: (dimensions) => set('dimensions', dimensions),
    setMounted: (mounted) => set('mounted', mounted),
    setOpen: NOOP,
    setForcePanelIdle: (forced) => set('forcePanelIdle', forced),
    onOpenChange: NOOP,
    change: (open, event, beforeWrite) =>
      kind.change(context, open, REASONS.none, event, beforeWrite),
    runOnceCloseAnimationsFinish: (callback, signal) => closeWait.run(callback, signal),
  }
  const controller = new CollapsiblePanelController(state.preventMountAnimation, () => params)
  // A runtime built again after a destroy (`<Activity>`) starts from the motion it rendered.
  controller.animationType = state.animationType
  controller.lastMeasuredDimensions = state.lastMeasured
  controller.preventActivityResumeAnimation = state.preventActivityResumeAnimation
  const run = <T>(fn: () => T): T =>
    instance.batch(() => {
      const result = fn()
      set('animationType', controller.animationType)
      set('lastMeasured', controller.lastMeasuredDimensions)
      set('preventMountAnimation', controller.preventMountAnimation)
      set('preventActivityResumeAnimation', controller.preventActivityResumeAnimation)
      return result
    })

  // The root's transition status: `starting` on open, `idle` a frame later; `ending` a frame
  // after a close, `undefined` once the panel unmounted. A close drops the one-shot motion flags.
  const stopStatus = instance.watch((tracker) => {
    const view = instance.view(tracker)
    const { mounted, transitionStatus } = view.state as unknown as PanelStateView
    const open = kind.open(view.state, view.options)
    frame.cancel()
    if (open && !mounted) {
      instance.batch(() => {
        set('mounted', true)
        set('transitionStatus', 'starting')
      })
    } else if (!open && !mounted && transitionStatus === 'ending') {
      set('transitionStatus', undefined)
    } else if (!open && mounted && transitionStatus !== 'ending') {
      frame.request(() => set('transitionStatus', 'ending'))
    } else if (open && transitionStatus !== 'idle') {
      set('transitionStatus', 'starting')
      frame.request(() => set('transitionStatus', 'idle'))
    }
    if (!open) {
      run(() => {
        controller.preventMountAnimation = false
        controller.preventActivityResumeAnimation = false
      })
    }
  })

  let layoutKey: string | undefined
  let layoutCleanup: (() => void) | undefined
  let hiddenKey: string | undefined
  let sizeKey: string | undefined
  let opening: AbortController | undefined
  let closingKey: string | undefined
  let closingCleanup: (() => void) | undefined

  const reset = () => {
    layoutCleanup?.()
    closingCleanup?.()
    opening?.abort()
    layoutKey = hiddenKey = sizeKey = closingKey = undefined
    layoutCleanup = closingCleanup = undefined
    opening = undefined
  }

  // The panel's layout and passive passes, in the order and with the dependencies of upstream's.
  const commit = () => {
    const el = panel
    if (!el) return
    const props = instance.part('panel' as never).props ?? {}
    const flags = kind.flags(context.state, context.options, props)
    const open = isOpen()
    const { mounted, transitionStatus, forcePanelIdle } = state
    const render = getPanelRender(open, state, flags)
    const snapshot: CollapsiblePanelSnapshot = {
      open,
      mounted,
      transitionStatus,
      panelTransitionStatus: render.transitionStatus as CollapsibleTransitionStatus,
      shouldPreventOpenAnimation: render.shouldPreventOpenAnimation,
    }
    if (forcePanelIdle && transitionStatus !== 'starting') set('forcePanelIdle', false)
    const nextLayout = `${mounted} ${open} ${render.shouldPreventOpenAnimation} ${transitionStatus}`
    if (nextLayout !== layoutKey) {
      layoutKey = nextLayout
      layoutCleanup?.()
      layoutCleanup = run(() => controller.syncLayout(el, snapshot))
    }
    // A renderer that commits the measured size after this pass: the close transition starts from it.
    const nextSize = `${render.dimensions.height} ${render.dimensions.width}`
    if (nextSize !== sizeKey) {
      sizeKey = nextSize
      if (!open && mounted && transitionStatus !== 'ending') void el.getBoundingClientRect()
    }
    const nextHidden = `${render.hidden} ${flags.hiddenUntilFound}`
    if (nextHidden !== hiddenKey) {
      hiddenKey = nextHidden
      controller.syncHiddenUntilFound(el, Boolean(flags.hiddenUntilFound), render.hidden)
    }
    const completes = open && mounted && snapshot.panelTransitionStatus === 'idle'
    if (completes && !opening) {
      const abort = (opening = new AbortController())
      openWait.run(() => {
        if (isOpen()) run(() => controller.handleOpenComplete(true))
      }, abort.signal)
    } else if (!completes && opening) {
      opening.abort()
      opening = undefined
    }
    const nextClosing = `${open} ${mounted} ${snapshot.panelTransitionStatus}`
    if (nextClosing !== closingKey) {
      closingKey = nextClosing
      closingCleanup?.()
      closingCleanup = controller.syncClosing(el, snapshot)
    }
  }

  // A close whose panel has no element (a `render` that dropped it) ends once the root rendered
  // its `ending`, after the parts below it committed.
  const rootCommit = () => {
    if (!panel && !isOpen() && state.mounted && state.transitionStatus === 'ending') {
      run(() => {
        params.setMounted(false)
        controller.setDimensions(EMPTY_PANEL_DIMENSIONS, false)
      })
    }
  }

  const api: CollapsibleApi = {
    toggle: (event) =>
      instance.batch(() => {
        const next = !isOpen()
        // An uncontrolled open mounts with its write, so the parts render it once.
        const beforeWrite =
          next && !state.mounted && kind.uncontrolled(context)
            ? () => {
                set('mounted', true)
                set('transitionStatus', 'starting')
              }
            : undefined
        return kind.change(context, next, REASONS.triggerPress, event, beforeWrite)
      }),
    setMounted: (mounted) => set('mounted', mounted),
    setOpen(open) {
      if (open !== isOpen()) api.toggle()
    },
    attachRoot: (_, part) => part.watchProps?.(rootCommit) ?? NOOP,
    attachPanel(el, part) {
      panel = el
      if (process.env.NODE_ENV !== 'production') {
        kind.warn?.(context.state, context.options, part.props)
      }
      const stopBeforeMatch = controller.registerBeforeMatch(el)
      const stopProps = part.watchProps?.(commit)
      commit()
      return () => {
        stopProps?.()
        stopBeforeMatch?.()
        if (panel === el) {
          // Torn down with its instance (`<Activity>`, StrictMode): no replayed open keyframes.
          if (instance.destroyed) {
            run(() => controller.dispose({ open: isOpen(), mounted: state.mounted }))
          } else {
            controller.restorePendingTemporaryStyle()
          }
          reset()
          panel = null
        }
      }
    },
  }
  return {
    api,
    destroy() {
      stopStatus()
      frame.cancel()
      reset()
      closeWait.cancel()
      openWait.cancel()
    },
  }
}

// An instance destroyed and kept again in the same task (React's StrictMode) keeps its runtime:
// the parts' effects run again before the root keeps it, on the destroyed instance.
const runtimes = new WeakMap<AnyInstance, CollapsibleRuntime>()
function release(instance: AnyInstance, runtime: CollapsibleRuntime) {
  queueMicrotask(() => {
    if (runtimes.get(instance) !== runtime) return
    if (instance.destroyed) {
      runtimes.delete(instance)
      runtime.destroy()
    } else {
      instance.own(() => release(instance, runtime))
    }
  })
}

/** The panel runtime's api of a primitive with a collapsible panel (its `api`). */
export const collapsibleApi =
  (kind: CollapsibleKind) =>
  (context: Context<any, any>): CollapsibleApi => {
    const { instance } = context
    let runtime = runtimes.get(instance)
    if (!runtime) runtimes.set(instance, (runtime = createCollapsibleRuntime(context, kind)))
    const kept = runtime
    context.own(() => release(instance, kept))
    return runtime.api
  }

/**
 * The panel's `animation-name: none` while an open must not replay its keyframes (an initially
 * open panel, one revealed by `<Activity>`): a renderer writes it after the author's style.
 */
export function getPanelAnimationOverride(kind: CollapsibleKind, instance: AnyInstance) {
  const props = instance.part('panel' as never).props ?? {}
  return panelRenderOf(kind, instance.state, instance.options, props).shouldPreventOpenAnimation
    ? ({ animationName: 'none' } as const)
    : undefined
}

const COLLAPSIBLE: CollapsibleKind = {
  open: (state) => Boolean(state.open),
  flags: (_, __, props) => props,
  uncontrolled: (context) => context.options.open === undefined,
  change: (context, open, reason, event, beforeWrite) =>
    context.change('open', open, { reason, event, beforeWrite }),
  warn(_, __, props) {
    if (process.env.NODE_ENV === 'production') return
    if (props.hiddenUntilFound && props.keepMounted === false) {
      warn(
        'The `keepMounted={false}` prop on `Collapsible.Panel` is ignored when `hiddenUntilFound` is enabled, since the panel must remain mounted while closed.',
      )
    }
  },
}

type CollapsibleView = PanelStateView & { readonly open: boolean }
const panelOf = (state: CollapsibleView, props: CollapsiblePanelFlags) =>
  getPanelRender(state.open, state, props)

const collapsibleCapability: Behavior = {
  name: 'collapsible',
  capability: { name: 'collapsible', slots: ['panel'] },
}
const on = (flag: unknown) => (flag ? '' : undefined)
const isTriggerDisabled = (
  _: unknown,
  options: CollapsibleOptions,
  props: { disabled?: boolean | undefined },
) => Boolean(props.disabled) || options.disabled
export const panelSizeOf = (value: number | undefined) =>
  value === undefined ? 'auto' : `${value}px`

/**
 * Collapsible as a primitive (01 · The primitive): a root, a pressable trigger with
 * `aria-expanded` and `aria-controls`, and a panel that stays through its close animation and
 * exposes its measured size as `--collapsible-panel-height` and `--collapsible-panel-width`. The
 * panel is the `collapsible` capability's slot: its runtime writes the enter and exit as state,
 * not the binding runtime's presence. A renderer gives the panel `animation-name: none` after the
 * author's style while `getCollapsiblePanelAnimationOverride` returns it.
 */
export const collapsiblePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'collapsible',
  options: collapsibleOptions,
  uses: [
    collapsibleCapability,
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: isTriggerDisabled,
      native: (_: unknown, props: { nativeButton?: boolean | undefined }) =>
        props.nativeButton ?? true,
    }),
  ],
  state: (options: CollapsibleOptions & { defaultOpen?: boolean | undefined }) =>
    collapsiblePanelState(Boolean(options.open ?? options.defaultOpen)),
  api: collapsibleApi(COLLAPSIBLE),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-open': (state) => on(state.open),
        'data-closed': (state) => on(!state.open),
        'data-disabled': (_, options) => on(options.disabled),
        'data-starting-style': (state) => on(state.transitionStatus === 'starting'),
        'data-ending-style': (state) => on(state.transitionStatus === 'ending'),
      },
      bind: (el, part) => part.api.attachRoot(el, part),
      state: (state, options) => ({
        open: state.open,
        disabled: options.disabled,
        transitionStatus: state.transitionStatus,
      }),
    }),
    trigger: slot({
      props: triggerProps,
      attrs: {
        'data-panel-open': (state) => on(state.open),
        'data-disabled': (state, options, props) => on(isTriggerDisabled(state, options, props)),
        'data-starting-style': (state) => on(state.transitionStatus === 'starting'),
        'data-ending-style': (state) => on(state.transitionStatus === 'ending'),
        'aria-controls': ref('panel', undefined, (state) => state.open),
        'aria-expanded': (state) => String(state.open),
      },
      press: ({ api, state, options, props }, event) => {
        if (!isTriggerDisabled(state, options, props)) api.toggle(event)
      },
      state: (state, options, props) => ({
        open: state.open,
        disabled: isTriggerDisabled(state, options, props),
        transitionStatus: state.transitionStatus,
      }),
    }),
    panel: slot({
      props: panelProps,
      attrs: {
        'data-open': (state) => on(state.open),
        'data-closed': (state) => on(!state.open),
        'data-disabled': (_, options) => on(options.disabled),
        'data-starting-style': (state, _, props) => {
          const render = panelOf(state, props)
          return on(
            render.transitionStatus === 'starting' || render.shouldPersistHiddenTransitionStyles,
          )
        },
        'data-ending-style': (state, _, props) =>
          on(panelOf(state, props).transitionStatus === 'ending'),
        hidden: (state, _, props) => on(panelOf(state, props).hidden),
        style: (state, _, props) => {
          const { dimensions } = panelOf(state, props)
          return (
            `${COLLAPSIBLE_PANEL_HEIGHT_VAR}:${panelSizeOf(dimensions.height)};` +
            `${COLLAPSIBLE_PANEL_WIDTH_VAR}:${panelSizeOf(dimensions.width)}`
          )
        },
      },
      present: (state, _, props) => panelOf(state, props).shouldRender,
      bind: (el, part) => part.api.attachPanel(el as HTMLElement, part),
      state: (state, options, props) => ({
        open: state.open,
        disabled: options.disabled,
        transitionStatus: panelOf(state, props).transitionStatus,
      }),
    }),
  }),
})

/** Collapsible's `getPanelAnimationOverride`. */
export const getCollapsiblePanelAnimationOverride = (instance: AnyInstance) =>
  getPanelAnimationOverride(COLLAPSIBLE, instance)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const collapsibleTags = { root: 'div', trigger: 'button', panel: 'div' } as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const collapsibleDocs = {
  component: 'Collapsible',
  source: 'packages/ui-dom/src/collapsible.ts',
  parts: {
    Panel: {
      slot: 'panel',
      export: 'CollapsiblePanel',
      description: 'A panel with the collapsible contents.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present when the collapsible panel is open.',
        'data-closed': 'Present when the collapsible panel is closed.',
        'data-starting-style': 'Present when the panel begins animating in.',
        'data-ending-style': 'Present when the panel is animating out.',
      },
      cssVariables: {
        '--collapsible-panel-height': {
          description: "The collapsible panel's height.",
          type: 'number',
        },
        '--collapsible-panel-width': {
          description: "The collapsible panel's width.",
          type: 'number',
        },
      },
      internal: ['data-disabled'],
      accepted: ['id'],
      props: {
        hiddenUntilFound: {
          description:
            'Allows the browser\'s built-in page search to find and expand the panel contents.\n\nOverrides the `keepMounted` prop and uses `hidden="until-found"`\nto hide the element without removing it from the DOM.',
        },
        keepMounted: {
          description:
            'Whether to keep the element in the DOM while the panel is hidden.\nThis prop is ignored when `hiddenUntilFound` is used.',
        },
      },
    },
    Root: {
      slot: 'root',
      export: 'CollapsibleRoot',
      description: 'Groups all parts of the collapsible.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        'data-open': 'Present when the collapsible is open.',
        'data-closed': 'Present when the collapsible is closed.',
        'data-starting-style': 'Present when the collapsible begins animating in.',
        'data-ending-style': 'Present when the collapsible is animating out.',
      },
      internal: ['data-disabled'],
      props: {
        defaultOpen: {
          description:
            'Whether the collapsible panel is initially open.\n\nTo render a controlled collapsible, use the `open` prop instead.',
        },
        open: {
          description:
            'Whether the collapsible panel is currently open.\n\nTo render an uncontrolled collapsible, use the `defaultOpen` prop instead.',
        },
        onOpenChange: {
          type: '((open: boolean, eventDetails: CollapsibleRootChangeEventDetails) => void)',
          description: 'Event handler called when the panel is opened or closed.',
        },
      },
    },
    Trigger: {
      slot: 'trigger',
      export: 'CollapsibleTrigger',
      description:
        'A button that opens and closes the collapsible panel.\nRenders a `<button>` element.',
      attributes: {
        'data-panel-open': 'Present when the collapsible panel is open.',
        'data-disabled': 'Present when the trigger or the collapsible is disabled.',
      },
      internal: ['data-starting-style', 'data-ending-style'],
      accepted: ['disabled'],
      props: {
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
      },
      omit: ['disabled'],
    },
  },
}

export const collapsibleTree: PartTree = {
  component: 'Collapsible',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Trigger', bind: { disabled: 'triggerDisabled' }, children: ['Details'] },
      {
        part: 'Panel',
        bind: {
          keepMounted: { when: 'keepMounted', value: true },
          hiddenUntilFound: 'hiddenUntilFound',
        },
        children: ['Contents'],
      },
    ],
  },
}
