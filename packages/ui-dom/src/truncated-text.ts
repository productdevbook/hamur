import {
  TRUNCATED_TEXT_DEFAULTS,
  TRUNCATED_TEXT_LINES_WARNING,
  TRUNCATED_TEXT_MIDDLE_WARNING,
  TRUNCATED_TEXT_STYLE_WARNING,
  canTruncateText,
  createChangeEventDetails,
  getTruncatedTextLines,
  getTruncatedTextStyle,
  isBlockOverflowing,
  isInlineOverflowing,
  splitTruncatedText,
  truncatedTextRunStyles,
} from '@hamur/ui-core'
import type { TruncatedTextChangeEventDetails, TruncatedTextChangeReason } from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { mergeCleanups } from '@hamur/ui-utils/mergeCleanups'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { observeOverflow } from './overflow-measurer'
import type { OverflowObservation } from './overflow-measurer'
import { DISMISS_CAPTURE_KEYS } from './popups/dismiss'
import { retainedRuntime } from './popups/popupRuntime'
import type { PopupKernel, PopupPart } from './popups/popupRuntime'
import { Timeout } from './popups/timeout'
import { createTooltipRuntime } from './popups/tooltipRuntime'
import type { TooltipRuntime } from './popups/tooltipRuntime'
import { tooltipPrimitive, tooltipState, tooltipTags } from './tooltip'

type Props = Record<string, any>
type Slot = Record<string, any>

const base = tooltipPrimitive.definition
const on = (flag: unknown) => (flag ? '' : undefined)

const truncatedTextOptions = /* @__PURE__ */ defineOptions({
  truncate: /* @__PURE__ */ opt.enum(['end', 'middle'] as const, {
    default: TRUNCATED_TEXT_DEFAULTS.truncate,
    doc: 'Where the text is cut. `middle` keeps the last `endLength` characters and needs a string.',
  }),
  lines: /* @__PURE__ */ opt.number({
    default: TRUNCATED_TEXT_DEFAULTS.lines,
    doc: 'The lines shown before the cut. Only with `truncate="end"`.',
  }),
  endLength: /* @__PURE__ */ opt.number({
    default: TRUNCATED_TEXT_DEFAULTS.endLength,
    doc: 'The characters always kept at the end with `truncate="middle"`.',
  }),
  focusable: /* @__PURE__ */ opt.boolean({
    default: TRUNCATED_TEXT_DEFAULTS.focusable,
    doc: 'Whether the Text is a tab stop while its text is cut. A Text that is a control, or sits\ninside one, never adds a tab stop.',
  }),
  onTruncatedChange: /* @__PURE__ */ opt.callback<
    (truncated: boolean, eventDetails: TruncatedTextChangeEventDetails) => void
  >({
    doc: 'Called when the text becomes cut, or fits again.',
  }),
  open: base.options!.open,
  defaultOpen: base.options!.defaultOpen,
  onOpenChange: base.options!.onOpenChange,
  onOpenChangeComplete: base.options!.onOpenChangeComplete,
  actionsRef: base.options!.actionsRef,
  disabled: base.options!.disabled,
  disableHoverablePopup: base.options!.disableHoverablePopup,
  trackCursorAxis: base.options!.trackCursorAxis,
  renderer: base.options!.renderer,
})

export type TruncatedTextOptions = ResolvedOptions<typeof truncatedTextOptions>

const truncatedTextState = () => ({
  ...tooltipState({ disabled: true } as never),
  truncated: false,
  revealed: false,
  tabStop: false,
  text: '',
})

export type TruncatedTextView = ReturnType<typeof truncatedTextState>

const LINK_CARD = '[data-slot="link-card"]'
const CONTROL =
  'a[href],button,input,select,textarea,summary,[contenteditable=""],[contenteditable="true"]'
const ROLES = [
  'button',
  'checkbox',
  'combobox',
  'link',
  'menuitem',
  'menuitemcheckbox',
  'menuitemradio',
  'option',
  'radio',
  'switch',
  'tab',
  'treeitem',
]
const CELLS = ['cell', 'columnheader', 'gridcell', 'row', 'rowheader']
const CONTROLS = [CONTROL, ...ROLES.map((role) => `[role="${role}"]`)].join()
const OWNERS = [
  CONTROLS,
  ...CELLS.map((role) => `[role="${role}"][tabindex]`),
  'td[tabindex],th[tabindex],tr[tabindex]',
].join()

// Browsers snap a padding to a layout unit, and the computed value is the one before.
const EDGE_ROUNDING = 0.04

const parentOf = (element: Element): Node | null =>
  element.assignedSlot ?? element.parentNode ?? null

const px = (value: string) => parseFloat(value) || 0

const isMiddle = (options: Props, props: Props) =>
  options.truncate === 'middle' && typeof props.text === 'string'

/** The two visible runs of a middle cut. */
const runsOf = (element: Element) =>
  Array.from(element.children[1]?.children ?? []) as HTMLElement[]

function isInlineCut(element: HTMLElement) {
  const rect = element.getBoundingClientRect()
  const style = ownerWindow(element).getComputedStyle(element)
  const range = ownerDocument(element).createRange()
  range.selectNodeContents(element)
  const across = element.offsetWidth ? rect.width / element.offsetWidth : 1
  const down = element.offsetHeight ? rect.height / element.offsetHeight : 1
  const near = (size: number, rounded: number) => Math.abs(size - rounded) < 1
  const scale = near(rect.width, element.offsetWidth) ? 1 : across
  const edges =
    px(style.paddingLeft) +
    px(style.paddingRight) +
    px(style.borderLeftWidth) +
    px(style.borderRightWidth)
  // In a rotated ancestor the rects are bounding boxes, which say nothing of the text's width.
  const comparable =
    (scale === 1 && near(rect.height, element.offsetHeight)) || Math.abs(across - down) < 0.1
  return isInlineOverflowing({
    textSize: comparable ? range.getBoundingClientRect().width : 0,
    contentSize: rect.width - edges * scale + (edges ? EDGE_ROUNDING : 0),
    scrollSize: element.scrollWidth,
    clientSize: element.clientWidth,
  })
}

function isCut(element: HTMLElement, middle: boolean, lines: number) {
  if (middle) {
    const start = runsOf(element).at(0)
    return start !== undefined && isInlineCut(start)
  }
  if (getTruncatedTextLines(lines) === 1) return isInlineCut(element)
  return isBlockOverflowing({
    scrollSize: element.scrollHeight,
    clientSize: element.clientHeight,
    lineHeight: px(ownerWindow(element).getComputedStyle(element).lineHeight),
  })
}

function offsetIn(element: Element, node: Node, offset: number) {
  let total = 0
  for (const run of runsOf(element)) {
    const range = ownerDocument(element).createRange()
    range.selectNodeContents(run)
    const side = range.comparePoint(node, offset)
    if (side < 0) break
    if (side === 0) range.setEnd(node, offset)
    total += range.toString().length
  }
  return total
}

/** The part of `text` the selection holds, or null when it reaches text outside `element`. */
export function getTruncatedTextSelection(element: Element, text: string): string | null {
  const root = element.getRootNode() as { getSelection?: () => Selection | null }
  const selection = root.getSelection?.() ?? ownerWindow(element).getSelection()
  if (!selection || selection.rangeCount !== 1 || selection.isCollapsed) return null
  const range = selection.getRangeAt(0)
  if (!range.intersectsNode(element)) return null
  const inner = ownerDocument(element).createRange()
  inner.selectNodeContents(element)
  if (inner.compareBoundaryPoints(inner.START_TO_START, range) > 0) {
    const before = range.cloneRange()
    before.setEndBefore(element)
    if (before.toString().trim()) return null
  }
  if (inner.compareBoundaryPoints(inner.END_TO_END, range) < 0) {
    const after = range.cloneRange()
    after.setStartAfter(element)
    if (after.toString().trim()) return null
  }
  const from = offsetIn(element, range.startContainer, range.startOffset)
  const to = offsetIn(element, range.endContainer, range.endOffset)
  return to > from ? text.slice(from, to) : null
}

const SEPARATOR = ' · '

interface OwnedText {
  element(): Element | null
  measure(): void
  /** The whole string while its tooltip may open, else null. */
  shown(): string | null
  open(): boolean
  /** Whether its tooltip is open with the strings of its owner. */
  leads(): boolean
  follow(event: Event, strings?: () => string): void
  refresh(): void
}

interface Membership {
  /** After each measurement, with whether the Text led before it. */
  measured(led: boolean): void
  leave(): void
}

const owners = new WeakMap<Element, (text: OwnedText) => Membership>()

// The tooltips of a `Tooltip.Provider` close each other, so one shows the strings of all the owner's cut Texts.
function createOwner(owner: Element) {
  const texts = new Set<OwnedText>()
  let lead: OwnedText | null = null
  let focus: Event
  let handOver = false
  let queued = false
  const cut = () =>
    Array.from(texts)
      .filter((text) => text.shown() !== null)
      .sort((a, b) => (a.element()!.compareDocumentPosition(b.element()!) & 4 ? -1 : 1))
  const strings = () =>
    cut()
      .map((text) => text.shown())
      .join(SEPARATOR)
  const show = () => {
    lead = cut().at(0) ?? null
    if (!lead) return
    handOver = false
    lead.follow(focus, strings)
  }
  // Texts measured or removed together count once all of them are.
  const update = () => {
    if (queued) return
    queued = true
    queueMicrotask(() => {
      queued = false
      if (!handOver) lead?.refresh()
      else if (activeElement(ownerDocument(owner)) === owner) show()
    })
  }
  const drop = (text: OwnedText, led: boolean) => {
    if (lead !== text) return
    lead = null
    handOver = led
  }
  const listen = () =>
    mergeCleanups(
      addEventListener(owner, 'focus', (event: Event) => {
        for (const text of Array.from(texts)) text.measure()
        focus = event
        handOver = false
        show()
      }),
      addEventListener(owner, 'blur', (event: Event) => {
        for (const text of Array.from(texts)) if (text === lead || text.open()) text.follow(event)
        lead = null
      }),
    )
  let stop: (() => void) | undefined
  return (text: OwnedText) => {
    texts.add(text)
    stop ??= listen()
    return {
      measured(led: boolean) {
        if (text.shown() === null) drop(text, led)
        update()
      },
      leave() {
        texts.delete(text)
        drop(text, text.leads())
        update()
        if (texts.size) return
        stop?.()
        stop = undefined
      },
    }
  }
}

function joinOwner(owner: Element, text: OwnedText) {
  let join = owners.get(owner)
  if (!join) owners.set(owner, (join = createOwner(owner)))
  return join(text)
}

type BindName = 'bindPortal' | 'bindPositioner' | 'bindPopup' | 'bindArrow'

function createTruncatedTextRuntime(kernel: PopupKernel) {
  const { instance } = kernel
  const state = instance.state as unknown as TruncatedTextView
  const options = () => kernel.options as TruncatedTextOptions
  const waiting = new Set<() => void>()
  const text = {
    element: null as HTMLElement | null,
    part: null as PopupPart | null,
    observation: null as OverflowObservation | null,
    owner: null as Element | null,
    membership: null as Membership | null,
    whole: '',
    shared: null as (() => string) | null,
    measured: false,
  }
  let tooltip: TooltipRuntime | null = null

  const views = new WeakMap<object, object>()
  // The tooltip is disabled until the text is cut, and holds an open given before the first cut.
  const tooltipOptions = (given: Props, view: { truncated: boolean; revealed: boolean }) => {
    let derived = views.get(given)
    if (!derived) {
      derived = Object.create(given, {
        disabled: { get: () => Boolean(given.disabled) || !view.truncated },
        open: { get: () => (view.revealed || given.open === undefined ? given.open : false) },
        defaultOpen: { value: false },
      }) as object
      views.set(given, derived)
    }
    return derived as Props
  }
  const tooltipKernel: PopupKernel = {
    instance: Object.create(instance, {
      view: {
        value: (tracker: never) => {
          const view = instance.view(tracker)
          return {
            state: view.state,
            options: tooltipOptions(view.options as Props, view.state as never),
          }
        },
      },
    }) as AnyInstance,
    get options() {
      return tooltipOptions(kernel.options, state)
    },
    set: kernel.set,
    change: kernel.change,
  }

  const textPart: PopupPart = {
    get props() {
      return Object.create(text.part?.props ?? null, {
        key: { value: 'text' },
        disabled: { value: false },
        payload: { value: undefined },
      }) as Props
    },
    watchProps: (fn) => text.part?.watchProps?.(fn) ?? (() => {}),
    focusElement: () => text.owner,
  }

  let stopText: (() => void) | undefined
  const connectText = () => {
    if (tooltip && text.element && !stopText) stopText = tooltip.bindTrigger(text.element, textPart)
  }
  const ensure = () => {
    if (tooltip) return tooltip
    const made = createTooltipRuntime(tooltipKernel)
    tooltip = made
    // The adapters read the store of a popup's api, which is built before the tooltip is needed.
    Object.assign(instance.api as object, { store: made.store })
    connectText()
    for (const bind of Array.from(waiting)) bind()
    waiting.clear()
    return made
  }
  const bindWith = (name: BindName) => (element: HTMLElement, part: PopupPart) => {
    let release: (() => void) | void
    const bind = () => {
      release = tooltip![name](element as never, part as never) as (() => void) | void
    }
    if (tooltip) bind()
    else waiting.add(bind)
    return () => {
      waiting.delete(bind)
      release?.()
    }
  }

  const syncTooltip = () => {
    tooltip?.store.update({ disabled: Boolean(options().disabled) || !state.truncated })
  }

  const ownerOf = (element: Element) =>
    element.matches(CONTROLS) || (!state.tabStop && element.hasAttribute('tabindex'))
      ? element
      : closest(parentOf(element), OWNERS)

  const owned: OwnedText = {
    element: () => text.element,
    measure: () => text.observation?.measure(),
    shown: () => (state.truncated && !options().disabled ? text.whole : null),
    open: () => Boolean(state.open),
    leads: () => Boolean(state.open && text.shared),
    refresh() {
      if (text.shared) kernel.set('text', text.shared())
    },
    follow(event, strings) {
      if (strings) text.shared = strings
      instance.batch(() => textEvent(event.type, event))
    },
  }

  const setOwner = (owner: Element | null) => {
    if (owner === text.owner) return
    text.membership?.leave()
    text.owner = owner
    text.shared = null
    text.membership = owner && joinOwner(owner, owned)
  }

  const read = (reason: TruncatedTextChangeReason) => {
    const element = text.element!
    const props = text.part!.props
    const { truncate, lines, focusable, disabled } = options()
    const middle = isMiddle({ truncate }, props)
    const shown = element.clientWidth > 0
    const truncated = shown && isCut(element, middle, lines)
    const owner = ownerOf(element)
    const tabStop =
      truncated && focusable && !disabled && !owner && closest(element, LINK_CARD) === null
    const full = truncated
      ? ((props.text as string | undefined) ??
        (element.textContent ?? '').replace(/\s+/g, ' ').trim())
      : ''
    return () => {
      const changed = truncated !== state.truncated
      const first = !text.measured
      if (shown) text.measured = true
      setOwner(owner === element ? null : owner)
      const led = owned.leads()
      instance.batch(() => {
        kernel.set('truncated', truncated)
        if (truncated) {
          text.whole = full
          kernel.set('revealed', true)
          kernel.set('text', text.shared?.() ?? full)
        }
        if (tabStop || !state.tabStop || activeElement(ownerDocument(element)) !== element) {
          kernel.set('tabStop', tabStop)
        }
        syncTooltip()
      })
      text.membership?.measured(led)
      const { open, defaultOpen, disabled: off } = options() as Props
      if (first && truncated && !off && open === undefined && defaultOpen) {
        ensure().store.set('open', true as never)
      }
      if (changed) {
        options().onTruncatedChange?.(
          truncated,
          createChangeEventDetails(first ? 'initial' : reason, undefined, element),
        )
      }
    }
  }

  function textEvent(type: string, event: Event) {
    const element = text.element
    if (!element) return
    if (type === 'pointerenter' && !state.open) text.shared = null
    if (type === 'pointerenter' || type === 'focus') text.observation?.measure()
    if (tooltip || (state.truncated && !options().disabled)) {
      ensure().triggerEvent(type, event, element, textPart.props)
    }
    // The selection of a triple click may leave out a run or reach the next block.
    if (
      type === 'click' &&
      (event as MouseEvent).detail === 3 &&
      isMiddle(options(), text.part!.props)
    ) {
      ownerWindow(element).getSelection()?.selectAllChildren(element)
    }
    if (type === 'blur' && event.target === element && state.tabStop) text.observation?.schedule()
  }

  function check(element: HTMLElement) {
    const { truncate, lines } = options()
    const middle = isMiddle({ truncate }, text.part!.props)
    if (truncate === 'middle' && !middle) warn(TRUNCATED_TEXT_MIDDLE_WARNING)
    if (truncate === 'middle' && getTruncatedTextLines(lines) > 1)
      warn(TRUNCATED_TEXT_LINES_WARNING)
    const target = middle ? runsOf(element).at(0) : element
    if (!target || !element.isConnected) return
    const style = ownerWindow(element).getComputedStyle(target)
    const computed = {
      display: style.display,
      overflowX: style.overflowX,
      textOverflow: style.textOverflow,
      whiteSpace: style.whiteSpace,
      lineClamp: style.getPropertyValue('-webkit-line-clamp'),
    }
    if (!canTruncateText(computed, middle ? 1 : lines)) warn(TRUNCATED_TEXT_STYLE_WARNING)
  }

  const reactTreeProps: Props = {}
  for (const key of DISMISS_CAPTURE_KEYS) {
    reactTreeProps[key] = (event: unknown) => tooltip?.reactTreeProps[key]?.(event)
  }

  return {
    reactTreeProps,
    bindText(element: HTMLElement, part: PopupPart) {
      text.element = element
      text.part = part
      const observation = observeOverflow(element, read)
      text.observation = observation
      connectText()
      const checks = new Timeout()
      const checkSoon = () => {
        if (process.env.NODE_ENV !== 'production') checks.start(0, () => check(element))
      }
      checkSoon()
      let measured: unknown[] | undefined
      const stopOptions = instance.watch((tracker) => {
        const o = instance.view(tracker).options as TruncatedTextOptions
        const next = [o.truncate, o.lines, o.endLength, o.focusable, o.disabled]
        const changed = measured?.some((value, index) => value !== next[index])
        measured = next
        if (!changed) return
        observation.schedule()
        checkSoon()
      })
      let shown = part.props.text
      const stopProps = part.watchProps?.(() => {
        if (part.props.text === shown) return
        shown = part.props.text
        observation.schedule()
      })
      const stopOpen = instance.watch((tracker) => {
        const view = instance.view(tracker)
        const o = view.options as TruncatedTextOptions
        const { truncated } = view.state as unknown as TruncatedTextView
        if (o.actionsRef || (truncated && !o.disabled && o.open)) ensure()
      })
      return () => {
        stopOpen()
        stopProps?.()
        stopOptions()
        checks.clear()
        observation.stop()
        if (text.element !== element) return
        setOwner(null)
        stopText?.()
        stopText = undefined
        text.element = null
        text.observation = null
      }
    },
    textEvent,
    copy(event: ClipboardEvent, props: Props) {
      const element = text.element
      if (!element || event.defaultPrevented || !event.clipboardData) return
      if (!isMiddle(options(), props)) return
      const selected = getTruncatedTextSelection(element, props.text as string)
      if (selected === null) return
      event.clipboardData.setData('text/plain', selected)
      event.preventDefault()
    },
    bindPortal: bindWith('bindPortal'),
    bindPositioner: bindWith('bindPositioner'),
    bindPopup: bindWith('bindPopup'),
    bindArrow: bindWith('bindArrow'),
    popupEvent: (type: string, event: Event) => tooltip?.popupEvent(type, event),
    committed: () => tooltip?.committed(),
    destroy() {
      tooltip?.destroy()
    },
  }
}

export type TruncatedTextRuntime = ReturnType<typeof createTruncatedTextRuntime>
const runtimeOf = (api: unknown) => api as TruncatedTextRuntime
const relay = (event: Event, part: { api: unknown }) =>
  runtimeOf(part.api).textEvent(event.type, event)

export const truncatedTextPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'truncated-text',
  options: truncatedTextOptions,
  uses: base.uses,
  state: truncatedTextState,
  api: /* @__PURE__ */ retainedRuntime(createTruncatedTextRuntime),
  slots: (slot) => {
    const { portal, positioner, popup, arrow } = (
      base.slots as unknown as (builder: unknown) => Record<string, Slot>
    )(slot)
    return {
      text: slot({
        props: {
          text: /* @__PURE__ */ opt.string({
            doc: 'The whole string, where the component cannot read it from the children.',
          }),
          delay: /* @__PURE__ */ opt.value<number>({
            doc: 'How long to wait before opening the tooltip on hover. Specified in milliseconds.',
          }),
          closeDelay: /* @__PURE__ */ opt.value<number>({
            doc: 'How long to wait before closing the tooltip. Specified in milliseconds.',
          }),
          closeOnClick: /* @__PURE__ */ opt.boolean({
            default: true,
            doc: 'Whether the tooltip closes when the Text is clicked.',
          }),
          provider: /* @__PURE__ */ opt.value<AnyInstance | null>({ internal: true }),
        },
        attrs: {
          style: (_, options, props) =>
            getTruncatedTextStyle(isMiddle(options, props), options.lines as number),
          // The two runs are laid out in the text's own direction, not the page's.
          dir: (_, options, props) => (isMiddle(options, props) ? 'auto' : undefined),
          tabindex: (state) => (state.tabStop ? '0' : undefined),
          'data-truncated': (state) => on(state.truncated),
          'data-popup-open': (state) => on(state.open),
          'data-base-ui-tooltip-trigger': (state, options) =>
            on(state.truncated && !options.disabled),
        },
        on: {
          pointerdown: relay,
          pointerenter: relay,
          mouseenter: relay,
          mouseleave: relay,
          mousemove: relay,
          focus: relay,
          blur: relay,
          keydown: relay,
          click: relay,
          copy: (event, part) => runtimeOf(part.api).copy(event, part.props),
        },
        bind: (el, part) => runtimeOf(part.api).bindText(el as HTMLElement, part),
        state: (state) => ({ truncated: state.truncated, open: state.open }),
      }),
      portal,
      positioner,
      popup: slot({ ...popup, attrs: { ...popup.attrs, 'aria-hidden': 'true' } }),
      arrow,
    }
  },
})

export const truncatedTextTags = {
  text: 'span',
  portal: tooltipTags.portal,
  positioner: tooltipTags.positioner,
  popup: tooltipTags.popup,
  arrow: tooltipTags.arrow,
} as const

export interface TruncatedTextRun {
  readonly name: 'whole' | 'shown' | 'start' | 'end' | 'space'
  readonly style: string
  /** Whether the span has `aria-hidden`. */
  readonly hidden: boolean
  readonly content: string | readonly TruncatedTextRun[]
}

/** The spans a Text renders as its children with `truncate="middle"`, or null for its own children. */
export function getTruncatedTextRuns(
  options: { truncate: string; endLength: number },
  props: { text?: string | undefined },
): TruncatedTextRun[] | null {
  if (!isMiddle(options, props)) return null
  const { start, end } = splitTruncatedText(props.text!, options.endLength)
  const run = (
    name: TruncatedTextRun['name'],
    content: TruncatedTextRun['content'],
    hidden = false,
  ): TruncatedTextRun => ({ name, style: truncatedTextRunStyles[name], hidden, content })
  return [
    run('whole', start + end),
    run('shown', [run('start', start), run('end', end)], true),
    run('space', end, true),
  ]
}

/** Writes the runs into the spans `spanOf` keeps for their names, and returns the outer ones. */
export function writeTruncatedTextRuns(
  runs: readonly TruncatedTextRun[],
  spanOf: (name: TruncatedTextRun['name']) => HTMLElement,
): HTMLElement[] {
  return runs.map(({ name, style, hidden, content }) => {
    const span = spanOf(name)
    span.setAttribute('style', style)
    if (hidden) span.setAttribute('aria-hidden', 'true')
    if (typeof content === 'string') {
      if (span.textContent !== content) span.textContent = content
    } else {
      for (const inner of writeTruncatedTextRuns(content, spanOf)) {
        if (inner.parentNode !== span) span.appendChild(inner)
      }
    }
    return span
  })
}

/** What a Popup without children shows. */
export const getTruncatedTextPopupText = (state: { text: string }) => state.text

const OPEN = {
  'data-open': 'Present when the tooltip is open.',
  'data-closed': 'Present when the tooltip is closed.',
}
const PLACED = {
  'data-side': 'Indicates which side the popup is positioned relative to the Text.',
  'data-align': 'Indicates how the popup is aligned relative to the specified side.',
}
const INSTANT = { 'data-instant': 'Present if animations should be instant.' }
const OFFSET = 'number | OffsetFunction'

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const truncatedTextDocs = {
  component: 'TruncatedText',
  source: 'packages/ui-dom/src/truncated-text.ts',
  parts: {
    Root: {
      export: 'TruncatedTextRoot',
      description:
        "Groups the parts of a text that is cut to its box and shows the whole string in a tooltip\nwhile it is cut.\nDoesn't render its own HTML element.",
      options: true,
      bare: true,
      attributes: {},
      props: {
        onTruncatedChange: {
          type: '((truncated: boolean, eventDetails: TruncatedTextChangeEventDetails) => void)',
        },
        open: {
          type: 'boolean',
          description: 'Whether the tooltip is open. It shows only while the text is cut.',
        },
        defaultOpen: {
          description:
            'Whether the tooltip is initially open, when the text is cut.\n\nTo render a controlled tooltip, use the `open` prop instead.',
        },
        onOpenChange: {
          type: '((open: boolean, eventDetails: TruncatedTextRootChangeEventDetails) => void)',
          description: 'Event handler called when the tooltip is opened or closed.',
        },
        onOpenChangeComplete: {
          type: '((open: boolean) => void)',
          description:
            'Event handler called after any animations complete when the tooltip is opened or closed.',
        },
        actionsRef: {
          type: 'React.RefObject<TruncatedTextRootActions | null>',
          description:
            'A ref to imperative actions.\n- `unmount`: Ends the closing phase of the tooltip after an externally controlled closing animation finishes.\nCall `preventUnmountOnClose()` in `onOpenChange` first.\n- `close`: Closes the tooltip.',
        },
        disabled: {
          description:
            'Whether the tooltip is disabled. The text is still cut, and the Text is no tab stop.',
        },
        disableHoverablePopup: {
          description: 'Whether the tooltip closes when the pointer leaves the Text for the popup.',
        },
        trackCursorAxis: {
          type: "'none' | 'x' | 'y' | 'both'",
          description: 'The axis on which the tooltip follows the cursor.',
        },
        children: {
          type: 'React.ReactNode',
          default: null,
          required: false,
          description: 'The parts.',
        },
      },
    },
    Text: {
      slot: 'text',
      export: 'TruncatedTextText',
      description:
        'The text that is cut, and the element the tooltip is anchored to. Use `render` for a link, a\nbutton or a heading.\nRenders a `<span>` element.',
      attributes: {
        'data-truncated': 'Present while the text is cut.',
        'data-popup-open': 'Present while the tooltip is open.',
      },
      internal: ['data-base-ui-tooltip-trigger'],
      props: {
        delay: { type: 'number', default: '600' },
        closeDelay: { type: 'number', default: '0' },
      },
    },
    Portal: {
      slot: 'portal',
      export: 'TruncatedTextPortal',
      description:
        'A portal element that moves the popup to a different part of the DOM.\nBy default, the portal element is appended to `<body>`.\nRenders a `<div>` element.',
      attributes: {},
      internal: ['data-base-ui-portal'],
      props: {
        container: {
          type: 'HTMLElement | ShadowRoot | React.RefObject<HTMLElement | ShadowRoot | null> | null',
          description: 'A parent element to render the portal element into.',
        },
        keepMounted: {
          description: 'Whether to keep the portal mounted in the DOM while the popup is hidden.',
        },
      },
    },
    Positioner: {
      slot: 'positioner',
      export: 'TruncatedTextPositioner',
      description: 'Positions the tooltip against the Text.\nRenders a `<div>` element.',
      attributes: {
        ...OPEN,
        ...PLACED,
        'data-anchor-hidden': 'Present when the anchor is hidden.',
      },
      internal: ['data-instant'],
      cssVariables: {
        '--available-width': {
          description: 'The available width between the Text and the edge of the viewport.',
          type: 'number',
        },
        '--available-height': {
          description: 'The available height between the Text and the edge of the viewport.',
          type: 'number',
        },
        '--anchor-width': { description: "The anchor's width.", type: 'number' },
        '--anchor-height': { description: "The anchor's height.", type: 'number' },
        '--transform-origin': {
          description:
            'The coordinates that this element is anchored to. Used for animations and transitions.',
          type: 'string',
        },
      },
      props: {
        anchor: {
          type: 'Element | VirtualElement | React.RefObject<Element | null> | (() => Element | VirtualElement | null) | null',
          description:
            'An element to position the popup against.\nBy default, the popup is positioned against the Text.',
        },
        positionMethod: {
          type: '"absolute" | "fixed"',
          default: "'absolute'",
          description: 'Determines which CSS `position` property to use.',
        },
        side: {
          type: 'Side',
          default: "'top'",
          description:
            'Which side of the anchor element to align the popup against.\nMay automatically change to avoid collisions.',
        },
        sideOffset: {
          type: OFFSET,
          default: '0',
          description: 'Distance between the anchor and the popup in pixels.',
        },
        align: {
          type: 'Align',
          default: "'center'",
          description: 'How to align the popup relative to the specified side.',
        },
        alignOffset: {
          type: OFFSET,
          default: '0',
          description: 'Additional offset along the alignment axis in pixels.',
        },
        collisionBoundary: {
          type: 'Boundary',
          default: "'clipping-ancestors'",
          description:
            'An element or a rectangle that delimits the area that the popup is confined to.',
        },
        collisionPadding: {
          type: 'Padding',
          default: '5',
          description: 'Additional space to maintain from the edge of the collision boundary.',
        },
        collisionAvoidance: {
          type: 'CollisionAvoidance',
          description: 'Determines how to handle collisions when positioning the popup.',
        },
        sticky: {
          description:
            'Whether to maintain the popup in the viewport after\nthe anchor element was scrolled out of view.',
        },
        arrowPadding: {
          type: 'number',
          default: '5',
          description: 'Minimum distance to maintain between the arrow and the edges of the popup.',
        },
        disableAnchorTracking: {
          description:
            'Whether to disable the popup from tracking any layout shift of its positioning anchor.',
        },
      },
    },
    Popup: {
      slot: 'popup',
      export: 'TruncatedTextPopup',
      description:
        'A container for the whole string, which it shows when it has no children. Hidden from\nassistive technology, which reads the whole string in the Text.\nRenders a `<div>` element.',
      attributes: {
        ...OPEN,
        ...PLACED,
        ...INSTANT,
        'data-starting-style': 'Present when the popup begins animating in.',
        'data-ending-style': 'Present when the popup is animating out.',
      },
      internal: ['data-base-ui-focusable'],
    },
    Arrow: {
      slot: 'arrow',
      export: 'TruncatedTextArrow',
      description: 'Displays an element positioned against the Text.\nRenders a `<div>` element.',
      attributes: {
        ...OPEN,
        ...PLACED,
        ...INSTANT,
        'data-uncentered': 'Present when the arrow is uncentered.',
      },
    },
  },
}

export const truncatedTextTree: PartTree = {
  component: 'TruncatedText',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'Text',
        props: { text: 'packages/app/src/components/Navigation.tsx' },
      },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [{ part: 'Arrow' }, 'packages/app/src/components/Navigation.tsx'],
              },
            ],
          },
        ],
      },
    ],
  },
}
