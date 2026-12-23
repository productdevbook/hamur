import {
  LIVE_ANNOUNCER_CLEAR_DELAY,
  ROLLING_NUMBER_DEFAULTS,
  finishRollingNumberDigit,
  getFormatter,
  getRangeLocale,
  getRollingNumberDirection,
  getRollingNumberView,
  rollRollingNumber,
  startRollingNumber,
  visuallyHiddenCssText,
} from '@hamur/ui-core'
import type {
  RollingNumberDigit,
  RollingNumberGlyph,
  RollingNumberState,
  RollingNumberText,
  RollingNumberView,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { AnimationFrame } from '@hamur/ui-utils/useAnimationFrame'
import { LiveStatus } from './live-status'
import { createMediaQuerySource } from './media-query'
import { getAnimationsBatched, isFinite as isFiniteAnimation } from './popups/animations'
import { Timeout, flushStyles } from './popups/timeout'

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'
/** How long an animation may stand still, in milliseconds, before a digit no longer waits for it. */
const STILL_LIMIT = 500

const rollingNumberOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.number({
    required: true,
    doc: 'The number to show.',
  }),
  locale: /* @__PURE__ */ opt.value<Intl.LocalesArgument>({
    doc: "The locale used by `Intl.NumberFormat` when formatting the value.\nDefaults to the user's runtime locale, and to `en-US` until the page has hydrated.",
  }),
  format: /* @__PURE__ */ opt.value<Intl.NumberFormatOptions>({
    doc: 'Options to format the value: a currency, a unit, a percentage or the compact form.',
  }),
  trend: /* @__PURE__ */ opt.enum(['auto', 'up', 'down'] as const, {
    default: ROLLING_NUMBER_DEFAULTS.trend,
    doc: 'The direction the digits move in. `auto` is up when the value grows and down when it shrinks.',
  }),
  animated: /* @__PURE__ */ opt.boolean({
    default: ROLLING_NUMBER_DEFAULTS.animated,
    doc: 'Whether the digits that change move. Set it to `false` while the value follows a drag or typing.',
  }),
  announce: /* @__PURE__ */ opt.boolean({
    default: ROLLING_NUMBER_DEFAULTS.announce,
    doc: 'Whether screen readers announce a new value.',
  }),
  announceDelay: /* @__PURE__ */ opt.number({
    default: ROLLING_NUMBER_DEFAULTS.announceDelay,
    doc: 'The milliseconds without another change before a new value is announced, so only the last of\nseveral is.',
  }),
})

export type RollingNumberOptions = ResolvedOptions<typeof rollingNumberOptions>

export interface RollingNumberDrawn {
  readonly value: number
  readonly formatter: Intl.NumberFormat
  readonly view: RollingNumberView
}

export interface RollingNumberStateView {
  readonly drawn: RollingNumberDrawn
  /** Set by the `client` stage: the runtime locale applies from here on. */
  readonly hydrated: boolean
}

export interface RollingNumberApi {
  /** The Root's element (its `bind`): the number rolls while it is attached. */
  attachRoot(element: HTMLElement, watchProps?: (fn: () => void) => () => void): () => void
  attachDigit(key: string, element: HTMLElement): () => void
  attachStatus(element: HTMLElement): () => void
}

type NumberOptions = Pick<RollingNumberOptions, 'value' | 'format'>

const drawAtRest = (
  { value, format }: NumberOptions,
  locale: Intl.LocalesArgument | undefined,
): RollingNumberDrawn => ({
  value,
  formatter: getFormatter(locale, format),
  view: getRollingNumberView(value, locale, format),
})

/** What is drawn of the current options, and whether the digits are still those of another value. */
function read(state: RollingNumberStateView, options: RollingNumberOptions) {
  const { drawn } = state
  const locale = getRangeLocale(options.locale, state.hydrated)
  const isSameFormat = drawn.formatter === getFormatter(locale, options.format)
  if (isSameFormat && Object.is(drawn.value, options.value)) return { drawn, next: drawn }
  const next = drawAtRest(options, locale)
  return { drawn: isSameFormat && options.animated ? drawn : next, next }
}

/** The formatted value, for the `value` slot: always the newest. */
export const getRollingNumberText = (
  state: RollingNumberStateView,
  options: RollingNumberOptions,
) => read(state, options).next.view.text

/** The places to render in the `display` slot: `before`, then `number`, then `after`. */
export const getRollingNumberDisplay = (
  state: RollingNumberStateView,
  options: RollingNumberOptions,
) => read(state, options).drawn.view

const hasBox = (element: HTMLElement) =>
  typeof element.checkVisibility !== 'function' || element.checkVisibility()

/** Passes on what runs on a digit and its glyphs, looked up together with every other digit's. */
function lookUpAnimations(
  digit: HTMLElement | undefined,
  callback: (animations: Animation[]) => void,
) {
  const elements =
    !digit || (globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED
      ? []
      : [digit, ...digit.children].filter((element) => typeof element.getAnimations === 'function')
  const running: Animation[] = []
  let left = elements.length
  if (left === 0) callback(running)
  for (const element of elements) {
    getAnimationsBatched([
      element,
      (animations) => {
        for (const animation of animations) {
          if (animation.playState !== 'finished' && isFiniteAnimation(animation))
            running.push(animation)
        }
        left -= 1
        if (left === 0) callback(running)
      },
    ])
  }
}

const noop = () => {}

function createRollingNumberRuntime(context: {
  state: object
  options: object
  set(key: string, value: unknown): void
}): RollingNumberApi & { stop(): void } {
  const state = context.state as RollingNumberStateView
  const options = context.options as RollingNumberOptions
  let root: HTMLElement | null = null
  let isReduced = false
  let isStarting = false
  const digits = new Map<string, HTMLElement>()
  /** What cancels the wait of each digit for its animations. */
  const waits = new Set<() => void>()
  const frame = new AnimationFrame()
  const speech = new Timeout()
  const silence = new Timeout()
  const status = new LiveStatus()

  const draw = (view: RollingNumberView) => context.set('drawn', { ...state.drawn, view })

  const cancelWaits = () => {
    for (const cancelWait of waits) cancelWait()
    waits.clear()
  }

  const cancel = () => {
    frame.cancel()
    isStarting = false
    cancelWaits()
  }

  const rest = () => {
    cancel()
    context.set('drawn', drawAtRest(options, getRangeLocale(options.locale, state.hydrated)))
  }

  const wait = (key: string) => {
    const poll = new AnimationFrame()
    const still = new Timeout()
    let looks = 0
    let times = new Map<Animation, Animation['currentTime']>()
    const isStill = (animation: Animation) =>
      times.has(animation) && times.get(animation) === animation.currentTime
    const cancelWait = () => {
      looks += 1
      poll.cancel()
      still.clear()
    }
    waits.add(cancelWait)
    const finish = () => {
      waits.delete(cancelWait)
      cancelWait()
      draw(finishRollingNumberDigit(state.drawn.view, key))
    }
    const check = () => {
      cancelWait()
      const digit = digits.get(key)
      // A renderer that patches later has not started the new glyph yet.
      if (digit?.querySelector('[data-starting-style]')) {
        poll.request(check)
        return
      }
      const look = looks
      lookUpAnimations(digit, (animations) => {
        if (look !== looks) return
        // One that stood still since the last look (paused, say) may never finish.
        if (animations.every(isStill)) {
          finish()
          return
        }
        times = new Map(animations.map((animation) => [animation, animation.currentTime]))
        // The time of an animation moves with the frames, so the next look is in one too.
        still.start(STILL_LIMIT, () => poll.request(check))
        Promise.allSettled(animations.map((animation) => animation.finished.then(noop))).then(
          (results) => {
            if (look !== looks) return
            // A canceled animation may have a replacement.
            if (results.some(({ status }) => status === 'rejected')) check()
            else finish()
          },
        )
      })
    }
    // Before the frame is painted: with no animation the old glyph lies over the new one.
    queueMicrotask(() => {
      if (looks === 0) check()
    })
  }

  const start = () => {
    isStarting = false
    const { number } = state.drawn.view
    const changing = number.filter((place) => place.kind === 'digit' && place.changing)
    for (const { key } of changing) flushStyles(digits.get(key)?.lastElementChild)
    draw(startRollingNumber(state.drawn.view))
    for (const { key } of changing) wait(key)
  }

  const roll = (next: RollingNumberDrawn) => {
    const { value, view } = state.drawn
    const direction = getRollingNumberDirection(value, next.value, options.trend)
    const rolled = rollRollingNumber(view, next.view, direction)
    // The start waits for every digit that is still changing.
    cancelWaits()
    context.set('drawn', { ...next, view: rolled })
    // An app that sets a value in every frame would otherwise put the start off for good.
    if (rolled.changing && !isStarting) {
      isStarting = true
      frame.request(start)
    }
  }

  const announce = () => {
    speech.start(options.announceDelay, () => {
      status.announce(getRollingNumberText(state, options))
      silence.start(LIVE_ANNOUNCER_CLEAR_DELAY, () => status.clear())
    })
  }

  const hush = () => {
    speech.clear()
    silence.clear()
  }

  const sync = () => {
    if (!options.announce) hush()
    const { drawn } = state
    const { next } = read(state, options)
    if (next === drawn) {
      if (drawn.view.changing && !options.animated) rest()
      return
    }
    const isChanged = next.view.text !== drawn.view.text
    if (isChanged && options.announce && !Object.is(next.value, drawn.value)) announce()
    if (next.formatter !== drawn.formatter || !options.animated) rest()
    else if (!isChanged) context.set('drawn', { ...next, view: drawn.view })
    else if (
      isReduced ||
      !root ||
      ownerDocument(root).visibilityState === 'hidden' ||
      !hasBox(root)
    )
      rest()
    else roll(next)
  }

  const watchMotion = (win: Window) => {
    const source = createMediaQuerySource(REDUCED_MOTION_QUERY, {
      matchMedia: typeof win.matchMedia === 'function' ? win.matchMedia.bind(win) : undefined,
    })
    const update = () => {
      isReduced = source.getSnapshot()
      if (isReduced && state.drawn.view.changing) rest()
    }
    update()
    return source.subscribe(update)
  }

  const stop = () => {
    cancel()
    hush()
  }

  return {
    stop,
    attachRoot(element, watchProps) {
      root = element
      const stopMotion = watchMotion(ownerWindow(element))
      if (state.drawn.view.changing || read(state, options).next !== state.drawn) rest()
      const stopProps = watchProps?.(sync)
      return () => {
        stopProps?.()
        stopMotion()
        stop()
        if (root === element) root = null
      }
    },
    attachDigit(key, element) {
      digits.set(key, element)
      return () => {
        if (digits.get(key) === element) digits.delete(key)
      }
    },
    attachStatus(element) {
      status.setStatusElement(element)
      return () => {
        hush()
        status.clear()
        status.setStatusElement(null)
      }
    },
  }
}

type RollingNumberRuntime = ReturnType<typeof createRollingNumberRuntime>

// A renderer that keeps a destroyed instance (StrictMode) builds the api again.
const runtimes = new WeakMap<AnyInstance, RollingNumberRuntime>()

const on = (flag: unknown) => (flag ? '' : undefined)

const drawnStyle = /* @__PURE__ */ styleToString({ userSelect: 'none', WebkitUserSelect: 'none' })

// An inline block: Chrome copies a line break after a grid, hidden from selection or not.
const digitStyle = {
  display: 'inline-block',
  position: 'relative',
  clipPath: 'inset(0 -1em)',
}

const glyphStyle = /* @__PURE__ */ styleToString({ display: 'inline-block' })
const overGlyphStyle = /* @__PURE__ */ styleToString({
  position: 'absolute',
  top: 0,
  insetInlineStart: 0,
})

/**
 * RollingNumber as a primitive: the Root holds the formatted number twice, as real text for
 * assistive technology and copying (`value`) and drawn (`display`), where each digit is a box
 * whose old glyph leaves while the new one enters. A renderer renders the places of
 * `getRollingNumberDisplay`, keyed by `key` and each glyph by `id`, the `number` slot around the
 * digit run. `value` changes with the option; the drawn places follow from the Root's commit. The
 * first render, another format, reduced motion, a hidden page and an element without a box swap
 * the glyphs at once.
 */
export const rollingNumberPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'rolling-number',
  options: rollingNumberOptions,
  state: (options) => ({
    drawn: drawAtRest(options, getRangeLocale(options.locale, false)),
    hydrated: false,
  }),
  client: () => ({ hydrated: true }),
  api: (context): RollingNumberApi => {
    let runtime = runtimes.get(context.instance)
    if (!runtime) {
      runtime = createRollingNumberRuntime(context as never)
      runtimes.set(context.instance, runtime)
    }
    context.own(runtime.stop)
    return runtime
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-changing': (state, options) => on(getRollingNumberDisplay(state, options).changing),
        'data-direction': (state, options) => getRollingNumberDisplay(state, options).direction,
      },
      bind: (el, part) =>
        part.api.attachRoot(el as HTMLElement, part.watchProps && ((fn) => part.watchProps!(fn))),
      state: (state, options): RollingNumberState => {
        // Read here, so the Root commits a change of them and the runtime follows it.
        void [options.animated, options.announce]
        const { changing, direction } = getRollingNumberDisplay(state, options)
        return { changing, direction }
      },
    }),
    value: slot({ attrs: { style: visuallyHiddenCssText } }),
    display: slot({
      attrs: {
        'aria-hidden': 'true',
        dir: (state, options) =>
          getRollingNumberDisplay(state, options).plain ? undefined : 'ltr',
        style: drawnStyle,
      },
    }),
    number: slot({
      attrs: { dir: 'ltr' },
      present: (state, options) => getRollingNumberDisplay(state, options).number.length > 0,
      instant: true,
    }),
    text: slot({
      props: { place: /* @__PURE__ */ opt.value<RollingNumberText>({ internal: true }) },
      attrs: {
        'data-type': (_, __, props) => props.place?.type,
        // Next to a digit's box a separator or a sign would take the order of the page.
        style: (state, options) =>
          getRollingNumberDisplay(state, options).plain ? undefined : 'unicode-bidi: isolate;',
      },
    }),
    digit: slot({
      props: { place: /* @__PURE__ */ opt.value<RollingNumberDigit>({ internal: true }) },
      attrs: {
        'data-type': (_, __, props) => props.place?.type,
        'data-changing': (_, __, props) => on(props.place?.changing),
        style: (_, __, props) =>
          styleToString({ ...digitStyle, '--rolling-number-position': props.place?.position }),
      },
      bind: (el, part) => {
        const place = part.props.place as RollingNumberDigit | undefined
        return place && part.api.attachDigit(place.key, el as HTMLElement)
      },
    }),
    glyph: slot({
      props: { glyph: /* @__PURE__ */ opt.value<RollingNumberGlyph>({ internal: true }) },
      attrs: {
        'data-starting-style': (_, __, props) => on(props.glyph?.status === 'starting'),
        'data-ending-style': (_, __, props) => on(props.glyph?.status === 'ending'),
        style: (_, __, props) => (props.glyph?.over ? overGlyphStyle : glyphStyle),
      },
    }),
    status: slot({
      attrs: {
        role: 'status',
        'aria-live': 'polite',
        'aria-atomic': 'true',
        style: visuallyHiddenCssText,
      },
      present: (_, options) => options.announce,
      instant: true,
      bind: (el, part) => part.api.attachStatus(el as HTMLElement),
    }),
  }),
})

/** The element each part renders as; the Root renders all of the others. */
export const rollingNumberTags = {
  root: 'span',
  value: 'span',
  display: 'span',
  number: 'bdi',
  text: 'span',
  digit: 'span',
  glyph: 'span',
  status: 'span',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const rollingNumberDocs = {
  component: 'RollingNumber',
  source: 'packages/ui-dom/src/rolling-number.ts',
  parts: {
    RollingNumber: {
      slot: 'root',
      export: 'RollingNumber',
      description:
        'A formatted number whose digits move when the value changes. Screen readers and copying get the\nnewest value as text.\nRenders a `<span>` element.',
      options: true,
      props: {
        locale: { type: 'Intl.LocalesArgument' },
        format: { type: 'Intl.NumberFormatOptions' },
        trend: { type: 'RollingNumberTrend' },
      },
      attributes: {
        'data-changing': 'Present while digits are moving. Each digit that moves has it too.',
        'data-direction': 'Where the number goes while digits are moving: `up` or `down`.',
      },
      cssVariables: {
        '--rolling-number-position': {
          description: 'Set on each digit: its place from the right, `0` for the rightmost.',
          type: 'number',
        },
      },
    },
  },
}

export const rollingNumberTree: PartTree = {
  component: 'RollingNumber',
  root: { part: 'RollingNumber', options: true },
}
