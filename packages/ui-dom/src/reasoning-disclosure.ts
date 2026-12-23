import {
  FOLLOW_THRESHOLD,
  LIVE_ANNOUNCER_CLEAR_DELAY,
  LOG_IGNORE_ATTRIBUTE,
  REASONING_DISCLOSURE_DEFAULTS,
  REASONING_DISCLOSURE_KEEP_MOUNTED_WARNING,
  REASONING_DISCLOSURE_PANEL_HEIGHT_VAR,
  REASONING_DISCLOSURE_PANEL_WIDTH_VAR,
  REASONING_DISCLOSURE_STATUSES,
  REASONS,
  createGenericEventDetails,
  createReasoningDisclosurePolicy,
  getFollowDistance,
  getFollowReaderMove,
  getReasoningDisclosureCloseDelay,
  getReasoningDisclosureElapsed,
  getReasoningDisclosureMessage,
  getReasoningDisclosureTickDelay,
  getReasoningDisclosureTime,
  getReasoningDisclosureTimeText,
  getReasoningDisclosureWarnings,
  isKeepMountedIgnored,
  reduceReasoningDisclosure,
  startReasoningDisclosureClock,
  visuallyHiddenCssText,
} from '@hamur/ui-core'
import type {
  FollowReading,
  ReasoningDisclosureClock,
  ReasoningDisclosureDurationChangeEventDetails,
  ReasoningDisclosureEvent,
  ReasoningDisclosureLabels,
  ReasoningDisclosureRunStatus,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Behavior,
  Context,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import {
  collapsibleApi,
  collapsiblePanelState,
  getPanelAnimationOverride,
  panelRenderOf,
  panelSizeOf,
} from './collapsible'
import type { CollapsibleApi, CollapsibleKind, CollapsibleRenderer } from './collapsible'
import { FollowController, scrollToInstantly } from './follow'
import { LiveStatus } from './live-status'
import { Frame, Timeout } from './popups/timeout'
import { getOrCreate } from './root-input'
import { isScrollableX, isScrollableY } from './scrollable'
import { isInTextSelection } from './surface-press'

const reasoningDisclosureOptions = /* @__PURE__ */ defineOptions({
  status: /* @__PURE__ */ opt.enum(REASONING_DISCLOSURE_STATUSES, {
    default: REASONING_DISCLOSURE_DEFAULTS.status,
    doc: 'Where the work stands: `running` while output streams in, then `done` or `error`.',
  }),
  open: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: false,
    reasons: [REASONS.triggerPress, REASONS.none, REASONS.runStart, REASONS.runEnd],
    doc: 'Whether the panel is currently open.',
  }),
  openWhileRunning: /* @__PURE__ */ opt.boolean({
    default: REASONING_DISCLOSURE_DEFAULTS.openWhileRunning,
    doc: 'Whether the panel opens when `status` becomes `running`, unless the reader has opened or\nclosed it before.',
  }),
  closeWhenDone: /* @__PURE__ */ opt.boolean({
    default: REASONING_DISCLOSURE_DEFAULTS.closeWhenDone,
    doc: 'Whether a panel that opened by itself closes when `status` becomes `done`. It stays open on\n`error`, and once the reader has pressed the trigger, focused or selected something in the panel\nor scrolled back in the viewport.',
  }),
  closeDelay: /* @__PURE__ */ opt.number({
    default: REASONING_DISCLOSURE_DEFAULTS.closeDelay,
    doc: 'How long the panel stays open after the work is done, in milliseconds.',
  }),
  duration: /* @__PURE__ */ opt.number({
    doc: 'How long the work took, in milliseconds, when it is known: a stored message shows its time\nthis way. It wins over the measured time.',
  }),
  startedAt: /* @__PURE__ */ opt.number({
    doc: 'When the work started, in milliseconds since the epoch, for a run that began before the\ncomponent was mounted.',
  }),
  onDurationChange: /* @__PURE__ */ opt.callback<
    (duration: number, eventDetails: ReasoningDisclosureDurationChangeEventDetails) => void
  >({
    doc: 'Event handler called once when a run ends, with its measured time in milliseconds.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<ReasoningDisclosureLabels>>({
    doc: 'The texts announced when a run ends, in English by default. `{time}` is replaced; an empty\ntext announces nothing.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({
    doc: 'The locale of the time. Defaults to the runtime locale.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  renderer: /* @__PURE__ */ opt.value<CollapsibleRenderer | undefined>(),
})

export type ReasoningDisclosureOptions = ResolvedOptions<typeof reasoningDisclosureOptions>

export interface ReasoningDisclosureView {
  readonly open: boolean
  /** Whether it was first rendered open for a run, before anything changed `open`. */
  readonly startedOpen: boolean
  /** The time of the current or the last run seen, in ms. */
  readonly measured: number | undefined
  /** Whether the Viewport stays at its end while running. */
  readonly following: boolean
  readonly atStart: boolean
  readonly overflowing: boolean
  /** Set by the `client` stage: the runtime locale applies from here on. */
  readonly hydrated: boolean
}

interface TriggerProps {
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
}

const isOpen = (state: ReasoningDisclosureView, options: ReasoningDisclosureOptions) =>
  state.open || (state.startedOpen && options.open === undefined)

const localeOf = (state: ReasoningDisclosureView, options: ReasoningDisclosureOptions) =>
  options.locale ?? (state.hydrated ? undefined : 'en-US')

/** The Time's text: how long the work has taken, empty when it is not known. */
export const reasoningDisclosureTimeText = (state: unknown, options: unknown) => {
  const view = state as ReasoningDisclosureView
  const given = options as ReasoningDisclosureOptions
  return getReasoningDisclosureTimeText(
    getReasoningDisclosureTime(given.duration, view.measured),
    localeOf(view, given),
  )
}

export interface ReasoningDisclosureApi extends CollapsibleApi {
  /** The Time's element (its `bind`): the time ticks while one is mounted. */
  attachTime(): () => void
  /** The Viewport's element (its `bind`): follows its end while running. */
  attachViewport(element: HTMLElement, part: PartContext): () => void
  /** The Status region (its `bind`), which the end of a run is written into. */
  attachStatus(element: HTMLElement): () => void
}

/** Calls `onChange` when what is inside `element` changes, in content or in size. */
function observeContent(element: HTMLElement, onChange: () => void) {
  const win = ownerWindow(element) as Window & typeof globalThis
  const sizes =
    typeof win.ResizeObserver === 'function' ? new win.ResizeObserver(onChange) : undefined
  let observed = new Set<Element>()
  const observeChildren = () => {
    const children = new Set(Array.from(element.children))
    for (const child of observed) if (!children.has(child)) sizes?.unobserve(child)
    for (const child of children) if (!observed.has(child)) sizes?.observe(child)
    observed = children
  }
  // Text that streams into an inline child or into the element itself resizes no box.
  const changes = new win.MutationObserver(() => {
    observeChildren()
    onChange()
  })
  changes.observe(element, { childList: true, characterData: true, subtree: true })
  observeChildren()
  return () => {
    changes.disconnect()
    sizes?.disconnect()
  }
}

type Runtime = Omit<ReasoningDisclosureApi, keyof CollapsibleApi> & {
  attachRoot(part: PartContext): () => void
  attachPanel(element: HTMLElement): () => void
  /** The reader opened or closed the block; `revealed` by the browser's page search. */
  choose(open: boolean, revealed: boolean): void
}

function createRuntime(context: Context<any, any>): Runtime {
  const state = context.state as unknown as ReasoningDisclosureView
  const options = context.options as unknown as ReasoningDisclosureOptions
  const set = (key: string, value: unknown) => context.set(key as never, value as never)

  let policy = createReasoningDisclosurePolicy(state.startedOpen)
  let wasOpen = isOpen(state, options)
  let revealed = false
  let bound = false
  /** Whether the parts that attach were rendered open, on a server maybe: the reader may have used them. */
  let rendered = wasOpen
  let attached = false

  let panel: HTMLElement | null = null
  let viewport: HTMLElement | null = null
  let viewportProps: () => { endThreshold?: number | undefined } = () => ({})
  let last: FollowReading | null = null
  /** Whether the reader was at the end of what was there: content that grows does not change it. */
  let atEnd = true
  /** Whether a run writes the scroll: from its start until the frame that shows its end. */
  let active = false

  let clock: ReasoningDisclosureClock | null = null
  let times = 0

  const status = new LiveStatus()
  const closeTimeout = new Timeout()
  const tickTimeout = new Timeout()
  const messageTimeout = new Timeout()
  const settleFrame = new Frame()

  const dispatch = (event: ReasoningDisclosureEvent) => {
    const step = reduceReasoningDisclosure(policy, event)
    policy = step.policy
    return step.request
  }

  // -------------------------------------------------------------------------------------------
  // The reader

  let stopSelection: (() => void) | null = null
  const watchSelection = () => {
    const watches = attached && panel !== null && policy.opened && !policy.chosen
    if (watches && !stopSelection) {
      stopSelection = addEventListener(ownerDocument(panel), 'selectionchange', () => {
        if (panel && isInTextSelection(panel)) engage()
      })
    } else if (!watches) {
      stopSelection?.()
      stopSelection = null
    }
  }

  const engage = () => {
    dispatch({ type: 'choice' })
    closeTimeout.clear()
    watchSelection()
  }

  const isInUse = (element: HTMLElement) =>
    contains(element, activeElement(ownerDocument(element))) || isInTextSelection(element)

  // -------------------------------------------------------------------------------------------
  // The Viewport

  const endThreshold = () => viewportProps().endThreshold ?? FOLLOW_THRESHOLD

  const readOverflow = () => {
    if (!viewport) return
    const overflows = isScrollableY(viewport) || isScrollableX(viewport)
    // Without its tab stop a focused Viewport would drop the focus.
    if (overflows || activeElement(ownerDocument(viewport)) !== viewport) {
      set('overflowing', overflows)
    }
  }

  const follow: FollowController = new FollowController(() => ({
    target: 'end',
    threshold: endThreshold(),
    reattach: true,
    isFollowing: () => active && state.following,
    onFollowingChange(following) {
      if (!active) return
      set('following', following)
      if (!following) engage()
    },
    onRead(reading) {
      if (!viewport) return
      set('atStart', viewport.scrollTop < 1)
      readOverflow()
      const moved = last ? getFollowReaderMove(last, reading, 'end') : 0
      const end = Math.min(last?.max ?? reading.max, reading.max)
      const stayed = last !== null && Math.abs(moved) < 0.5
      atEnd = (atEnd && stayed) || end - reading.position <= endThreshold()
      const left = moved <= -0.5 && getFollowDistance(reading) > endThreshold()
      last = reading
      if (left && policy.closing) engage()
    },
  }))

  /** Before the opened block is shown: at its end during a run, unless a page search opened it. */
  const startView = () => {
    last = null
    set('following', !revealed)
  }

  /** Whether the reader scrolled back in the rendered text, or uses it, before the first write. */
  const isReadBack = (element: HTMLElement) =>
    element.scrollHeight - element.clientHeight - element.scrollTop > endThreshold() &&
    (element.scrollTop > 0 || isInUse(element))

  // -------------------------------------------------------------------------------------------
  // The time

  const tick = () => {
    if (!clock || policy.status !== 'running' || times === 0) return
    const elapsed = getReasoningDisclosureElapsed(clock, performance.now())
    set('measured', elapsed)
    tickTimeout.start(getReasoningDisclosureTickDelay(elapsed), tick)
  }

  const startClock = () => {
    clock = startReasoningDisclosureClock({
      now: performance.now(),
      epoch: Date.now(),
      startedAt: options.startedAt,
    })
    tickTimeout.clear()
  }

  // -------------------------------------------------------------------------------------------
  // The run

  const ask = (open: boolean) =>
    context.change(
      'open' as never,
      open as never,
      {
        reason: open ? REASONS.runStart : REASONS.runEnd,
        beforeWrite: () => set('startedOpen', false),
      } as never,
    )

  const closeDue = () => {
    // A scroll moves the position before its event comes.
    follow.read()
    if (panel && isInUse(panel)) engage()
    const request = dispatch({
      type: 'close-due',
      open: isOpen(state, options),
      closeWhenDone: options.closeWhenDone,
    })
    if (request === false) ask(false)
  }

  const startRun = () => {
    messageTimeout.clear()
    status.clear()
    settleFrame.cancel()
    startClock()
    set('measured', undefined)
    if (bound && viewport && wasOpen) {
      // A reader who is up in the finished text is left there.
      follow.read()
      set('following', atEnd)
    }
    active = true
  }

  const endRun = (ended: Exclude<ReasoningDisclosureRunStatus, 'running'>, witnessed: boolean) => {
    const measured =
      clock && witnessed ? getReasoningDisclosureElapsed(clock, performance.now()) : undefined
    clock = null
    tickTimeout.clear()
    set('measured', measured)
    // The last output comes with the end of the run: it is followed too.
    settleFrame.request(() => {
      follow.update()
      active = false
      follow.sync()
    })
    status.announce(
      getReasoningDisclosureMessage({
        status: ended,
        time: getReasoningDisclosureTime(options.duration, measured),
        labels: options.labels,
        locale: localeOf(state, options),
      }),
    )
    messageTimeout.start(LIVE_ANNOUNCER_CLEAR_DELAY, () => status.clear())
    return measured
  }

  const warned = new Set<string>()
  const check = () => {
    const { startedAt, duration } = options
    for (const message of getReasoningDisclosureWarnings({
      startedAt,
      duration,
      epoch: Date.now(),
    })) {
      if (warned.has(message)) continue
      warned.add(message)
      warn(message)
    }
  }

  // Run from the Root's commits, so the app is never asked while a renderer renders. One that is
  // not `witnessed` finds what happened while the Root was detached.
  const sync = (witnessed: boolean) => {
    if (process.env.NODE_ENV !== 'production') check()
    const open = isOpen(state, options)
    if (open !== wasOpen) {
      wasOpen = open
      rendered = false
      dispatch({ type: 'open-change', open })
      if (open) {
        startView()
        if (viewport && !active && !revealed) {
          scrollToInstantly(viewport, 0)
          follow.rest()
        }
      } else {
        closeTimeout.clear()
      }
      revealed = false
    }
    const previous = policy.status
    const next = options.status
    const request = dispatch({
      type: 'status',
      status: next,
      open,
      openWhileRunning: options.openWhileRunning,
      closeWhenDone: options.closeWhenDone,
    })
    let measured: number | undefined
    if (next === 'running') {
      if (previous !== 'running') startRun()
      else if (clock?.startedAt !== options.startedAt) startClock()
      if (!tickTimeout.isStarted()) tick()
    } else if (previous === 'running') {
      measured = endRun(next, witnessed)
    }
    if (!policy.closing) closeTimeout.clear()
    else if (!closeTimeout.isStarted()) {
      const delay = getReasoningDisclosureCloseDelay(options.closeDelay)
      if (delay !== null) closeTimeout.start(delay, closeDue)
    }
    follow.sync()
    watchSelection()
    if (measured !== undefined) {
      options.onDurationChange?.(
        measured,
        createGenericEventDetails(REASONS.runEnd) as ReasoningDisclosureDurationChangeEventDetails,
      )
    }
    if (request && !ask(true)) {
      dispatch({ type: 'open-canceled' })
      watchSelection()
    }
  }

  return {
    choose(open, byReveal) {
      revealed = open && byReveal
      engage()
    },
    attachRoot(part) {
      attached = true
      const stop = part.watchProps?.(() => sync(true))
      sync(!bound)
      bound = true
      return () => {
        stop?.()
        attached = false
        for (const timer of [closeTimeout, tickTimeout, messageTimeout]) timer.clear()
        settleFrame.cancel()
        active = policy.status === 'running'
        status.clear()
        watchSelection()
      }
    },
    attachPanel(element) {
      panel = element
      const stopFocus = addEventListener(element, 'focusin', () => {
        if (policy.opened) engage()
      })
      if (rendered && policy.opened && isInUse(element)) engage()
      watchSelection()
      return () => {
        stopFocus()
        rendered = false
        if (panel === element) panel = null
        watchSelection()
      }
    },
    attachTime() {
      times += 1
      if (!tickTimeout.isStarted()) tick()
      return () => {
        times -= 1
        if (times === 0) tickTimeout.clear()
      }
    },
    attachViewport(element, part) {
      viewport = element
      viewportProps = () => part.props
      last = null
      if (options.status === 'running') active = true
      if (!wasOpen) startView()
      else if (rendered && active && isReadBack(element)) {
        set('following', false)
        engage()
      }
      follow.setViewport(element)
      const stopContent = observeContent(element, () => follow.update())
      const stopFocus = addEventListener(element, 'focusout', readOverflow)
      readOverflow()
      return () => {
        stopContent()
        stopFocus()
        follow.setViewport(null)
        if (viewport === element) viewport = null
      }
    },
    attachStatus(element) {
      status.setStatusElement(element)
      return () => status.setStatusElement(null)
    },
  }
}

// An instance that is destroyed and kept again builds its api again, while parts hold the first.
const runtimes = new WeakMap<AnyInstance, Runtime>()

const KIND: CollapsibleKind = {
  open: isOpen,
  flags: (_, __, props) => props,
  uncontrolled: (context) => context.options.open === undefined,
  change: (context, open, reason, event, beforeWrite) =>
    context.change('open', open, {
      reason,
      event,
      beforeWrite() {
        context.set('startedOpen', false)
        runtimes.get(context.instance)?.choose(open, reason === REASONS.none)
        beforeWrite?.()
      },
    }),
  warn(_, __, props) {
    if (isKeepMountedIgnored(props.hiddenUntilFound, props.keepMounted)) {
      warn(REASONING_DISCLOSURE_KEEP_MOUNTED_WARNING)
    }
  },
}

const panelApi = /* @__PURE__ */ collapsibleApi(KIND)
const panelCapability: Behavior = {
  name: 'collapsible',
  capability: { name: 'collapsible', slots: ['panel'] },
}

const on = (flag: unknown) => (flag ? '' : undefined)

const isTriggerDisabled = (_: unknown, options: ReasoningDisclosureOptions, props: TriggerProps) =>
  Boolean(props.disabled) || options.disabled

const dataStatus = (_: unknown, options: ReasoningDisclosureOptions) => options.status

/**
 * ReasoningDisclosure as a primitive: Collapsible's panel runtime (`collapsibleApi`) under core's
 * policy. A run opens the block and closes it `closeDelay` after it is done, unless the reader has
 * chosen. The Time is the run's, the Status says once that it ended, and the Viewport stays at its
 * end while running (`FollowController`), with a role, a name and a tab stop only while it
 * overflows. The Panel is left out of what a Log around the block announces.
 */
export const reasoningDisclosurePrimitive = /* @__PURE__ */ definePrimitive({
  name: 'reasoning-disclosure',
  options: reasoningDisclosureOptions,
  uses: [
    panelCapability,
    /* @__PURE__ */ pressable({
      slot: 'trigger',
      disabled: isTriggerDisabled,
      native: (_: unknown, props: TriggerProps) => props.nativeButton ?? true,
    }),
  ],
  state: (options: ReasoningDisclosureOptions & { defaultOpen?: boolean | undefined }) => {
    const startedOpen =
      options.open === undefined &&
      !options.defaultOpen &&
      options.status === 'running' &&
      options.openWhileRunning
    return {
      startedOpen,
      measured: undefined as number | undefined,
      following: true,
      atStart: false,
      overflowing: false,
      hydrated: false,
      ...collapsiblePanelState(startedOpen || Boolean(options.open ?? options.defaultOpen)),
    }
  },
  client: () => ({ hydrated: true }),
  api: (context): ReasoningDisclosureApi => {
    const base = panelApi(context)
    const runtime = getOrCreate(runtimes, context.instance, () => createRuntime(context))
    return {
      ...base,
      attachTime: runtime.attachTime,
      attachViewport: runtime.attachViewport,
      attachStatus: runtime.attachStatus,
      attachRoot(element, part) {
        const stopBase = base.attachRoot(element, part)
        const stop = runtime.attachRoot(part)
        return () => {
          stop()
          stopBase()
        }
      },
      attachPanel(element, part) {
        const stopBase = base.attachPanel(element, part)
        const stop = runtime.attachPanel(element)
        return () => {
          stop()
          stopBase()
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-status': dataStatus,
        'data-open': (state, options) => on(isOpen(state, options)),
        'data-closed': (state, options) => on(!isOpen(state, options)),
        'data-disabled': (_, options) => on(options.disabled),
        'data-starting-style': (state) => on(state.transitionStatus === 'starting'),
        'data-ending-style': (state) => on(state.transitionStatus === 'ending'),
      },
      bind: (el, part) => part.api.attachRoot(el, part),
      state: (state, options) => {
        // Read here, so the Root commits a change of them and the clock and the checks follow it.
        void [options.startedAt, options.duration]
        return {
          status: options.status,
          open: isOpen(state, options),
          disabled: options.disabled,
          transitionStatus: state.transitionStatus,
        }
      },
    }),
    trigger: slot({
      props: {
        disabled: /* @__PURE__ */ opt.boolean({
          doc: 'Whether the component should ignore user interaction.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
      },
      attrs: {
        'data-status': dataStatus,
        'data-panel-open': (state, options) => on(isOpen(state, options)),
        'data-disabled': (state, options, props) => on(isTriggerDisabled(state, options, props)),
        'aria-controls': ref('panel', undefined, (state, options) => isOpen(state, options)),
        'aria-expanded': (state, options) => String(isOpen(state, options)),
      },
      press: ({ api, state, options, props }, event) => {
        if (!isTriggerDisabled(state, options, props)) api.toggle(event)
      },
      state: (state, options, props) => ({
        status: options.status,
        open: isOpen(state, options),
        disabled: isTriggerDisabled(state, options, props),
      }),
    }),
    time: slot({
      attrs: {
        'data-status': dataStatus,
        'aria-hidden': (_, options) => (options.status === 'running' ? 'true' : undefined),
      },
      bind: (_, part) => part.api.attachTime(),
      state: (_, options) => ({ status: options.status }),
    }),
    panel: slot({
      props: {
        hiddenUntilFound: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: "Allows the browser's built-in page search to find and expand the panel contents.",
        }),
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the element in the DOM while the panel is hidden.',
        }),
      },
      attrs: {
        [LOG_IGNORE_ATTRIBUTE]: '',
        'data-open': (state, options) => on(isOpen(state, options)),
        'data-closed': (state, options) => on(!isOpen(state, options)),
        'data-starting-style': (state, options, props) => {
          const render = panelRenderOf(KIND, state, options, props)
          return on(
            render.transitionStatus === 'starting' || render.shouldPersistHiddenTransitionStyles,
          )
        },
        'data-ending-style': (state, options, props) =>
          on(panelRenderOf(KIND, state, options, props).transitionStatus === 'ending'),
        hidden: (state, options, props) => on(panelRenderOf(KIND, state, options, props).hidden),
        style: (state, options, props) => {
          const { dimensions } = panelRenderOf(KIND, state, options, props)
          return (
            `${REASONING_DISCLOSURE_PANEL_HEIGHT_VAR}:${panelSizeOf(dimensions.height)};` +
            `${REASONING_DISCLOSURE_PANEL_WIDTH_VAR}:${panelSizeOf(dimensions.width)}`
          )
        },
      },
      present: (state, options, props) => panelRenderOf(KIND, state, options, props).shouldRender,
      bind: (el, part) => part.api.attachPanel(el as HTMLElement, part),
      state: (state, options, props) => ({
        status: options.status,
        open: isOpen(state, options),
        transitionStatus: panelRenderOf(KIND, state, options, props).transitionStatus,
      }),
    }),
    viewport: slot({
      props: {
        endThreshold: /* @__PURE__ */ opt.number({
          default: FOLLOW_THRESHOLD,
          doc: 'How close to the end counts as at the end, in px.',
        }),
      },
      attrs: {
        role: (state) => (state.overflowing ? 'group' : undefined),
        'aria-labelledby': ref('trigger', undefined, (state) => state.overflowing),
        tabindex: (state) => (state.overflowing ? '0' : undefined),
        'data-following': (state, options) => on(options.status === 'running' && state.following),
        'data-at-start': (state) => on(state.atStart),
      },
      bind: (el, part) => part.api.attachViewport(el as HTMLElement, part),
      state: (state, options) => ({
        following: options.status === 'running' && state.following,
        atStart: state.atStart,
      }),
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: visuallyHiddenCssText,
      },
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
    }),
  }),
})

/** The Panel's `animation-name: none`, as Collapsible's: a renderer writes it after the author's style. */
export const getReasoningDisclosurePanelAnimationOverride = (instance: AnyInstance) =>
  getPanelAnimationOverride(KIND, instance)

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const reasoningDisclosureTags = {
  root: 'div',
  trigger: 'button',
  time: 'span',
  panel: 'div',
  viewport: 'div',
  status: 'div',
} as const

const STATUS = { 'data-status': 'Where the work stands: `running`, `done` or `error`.' }

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const reasoningDisclosureDocs = {
  component: 'ReasoningDisclosure',
  source: 'packages/ui-dom/src/reasoning-disclosure.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'ReasoningDisclosureRoot',
      description:
        'Groups the parts of a block that opens while output streams in and closes when it is done.\nRenders a `<div>` element.',
      options: true,
      attributes: {
        ...STATUS,
        'data-open': 'Present when the panel is open.',
        'data-closed': 'Present when the panel is closed.',
        'data-disabled': 'Present when the component is disabled.',
        'data-starting-style': 'Present when the panel begins animating in.',
        'data-ending-style': 'Present when the panel is animating out.',
      },
      props: {
        status: { type: 'ReasoningDisclosureRunStatus' },
        defaultOpen: {
          description:
            'Whether the panel is initially open.\n\nTo render a controlled block, use the `open` prop instead.',
        },
        open: {
          description:
            'Whether the panel is currently open.\n\nTo render an uncontrolled block, use the `defaultOpen` prop instead.',
        },
        onOpenChange: {
          type: '((open: boolean, eventDetails: ReasoningDisclosureRootOpenChangeEventDetails) => void)',
          description:
            'Event handler called when the panel is opened or closed. A run asks with the reasons\n`run-start` and `run-end`.',
        },
        onDurationChange: {
          type: '((duration: number, eventDetails: ReasoningDisclosureRootDurationChangeEventDetails) => void)',
        },
        labels: { type: 'Partial<ReasoningDisclosureLabels>' },
        locale: { type: 'Intl.LocalesArgument' },
      },
    },
    Trigger: {
      slot: 'trigger',
      export: 'ReasoningDisclosureTrigger',
      description:
        'A button that opens and closes the panel. Its label is yours.\nRenders a `<button>` element.',
      attributes: {
        ...STATUS,
        'data-panel-open': 'Present when the panel is open.',
        'data-disabled': 'Present when the trigger or the component is disabled.',
      },
      accepted: ['disabled'],
      props: {
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
      },
      omit: ['disabled'],
    },
    Time: {
      slot: 'time',
      export: 'ReasoningDisclosureTime',
      description:
        'How long the work has taken, in words; empty when it is not known. Place it inside the\ntrigger. Hidden from assistive technology while it changes.\nRenders a `<span>` element.',
      attributes: STATUS,
    },
    Panel: {
      slot: 'panel',
      export: 'ReasoningDisclosurePanel',
      description: 'The panel with the output.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present when the panel is open.',
        'data-closed': 'Present when the panel is closed.',
        'data-starting-style': 'Present when the panel begins animating in.',
        'data-ending-style': 'Present when the panel is animating out.',
      },
      cssVariables: {
        '--reasoning-disclosure-panel-height': {
          description: "The panel's height.",
          type: 'number',
        },
        '--reasoning-disclosure-panel-width': {
          description: "The panel's width.",
          type: 'number',
        },
      },
      internal: [LOG_IGNORE_ATTRIBUTE],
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
    Viewport: {
      slot: 'viewport',
      export: 'ReasoningDisclosureViewport',
      description:
        'A scroll container inside the panel that stays at its end while the work runs, until the\nreader scrolls back. Without it the panel grows.\nRenders a `<div>` element.',
      attributes: {
        'data-following': 'Present while the viewport stays at its end.',
        'data-at-start': 'Present while the viewport is scrolled to its start.',
      },
    },
    Status: {
      slot: 'status',
      export: 'ReasoningDisclosureStatus',
      description:
        'The visually hidden live region that says once that the work has ended. Place it outside the\ntrigger and the panel, and leave it out inside a log.\nRenders a `<div>` element.',
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const reasoningDisclosureSamples = {
  closeDelay: [undefined, 0],
  duration: [undefined, 65000],
  startedAt: [undefined, 0],
  labels: [undefined, { done: 'Searched for {time}' }],
  locale: [undefined, 'de-DE'],
}

export const reasoningDisclosureTree: PartTree = {
  component: 'ReasoningDisclosure',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'Trigger',
        bind: { disabled: 'triggerDisabled' },
        children: ['Thinking', { part: 'Time' }],
      },
      {
        part: 'Panel',
        bind: {
          keepMounted: { when: 'keepMounted', value: true },
          hiddenUntilFound: 'hiddenUntilFound',
        },
        children: [{ part: 'Viewport', children: ['The question asks for a list.'] }],
      },
      { part: 'Status' },
    ],
  },
}
