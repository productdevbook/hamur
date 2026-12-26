import {
  REASONS,
  WHEEL_PICKER_DEFAULT_VISIBLE_COUNT,
  WHEEL_PICKER_DEFAULTS,
  WHEEL_PICKER_INDICATOR_STYLE,
  WHEEL_PICKER_ITEM_HEIGHT,
  WHEEL_PICKER_ITEM_STYLE,
  WHEEL_PICKER_NAME_WARNING,
  WHEEL_PICKER_SNAP_TYPE,
  WHEEL_PICKER_VALUE_KEYS,
  WHEEL_PICKER_VISIBLE_COUNT,
  areWheelPickerItemsEqual,
  compareItemEquality,
  defaultItemEquality,
  findItemIndex,
  getWheelPickerColumnStyle,
  getWheelPickerIndex,
  getWheelPickerKeyTarget,
  getWheelPickerPageSize,
  getWheelPickerRestIndex,
  matchesWheelPickerLabel,
  pairWheelPickerLabels,
  stringifyAsLabel,
  stringifyAsValue,
} from '@hamur/ui-core'
import type { ItemEqualityComparer, WheelPickerChangeReason } from '@hamur/ui-core'
import { defineOptions, definePrimitive, linked, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  Context,
  Linked,
  PartContext,
  PartTree,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { scrollToInstantly } from './follow'
import { FormReset } from './form-reset'
import { TYPEAHEAD_RESET_MS } from './popups/constants'
import { Frame, Timeout } from './popups/timeout'
import { Typeahead } from './popups/typeahead'
import { getOrCreate } from './root-input'
import { SCROLL_DRAG_PROJECTION_MS, ScrollDrag, prefersReducedMotion } from './scroll-drag'
import { watchScroll } from './scroll-direction'
import { SCROLL_SETTLED_TIMEOUT, watchScrollSettled } from './scroll-settled'
import type { ScrollSettledWatch } from './scroll-settled'

export interface WheelPickerActions {
  /** Ends the scroll of every moving column at the row nearest its centre and selects it now. */
  settle(): void
}

type ActionsRef =
  | ((actions: WheelPickerActions | null) => void)
  | { current: WheelPickerActions | null }
  | null
  | undefined

const setRef = (ref: ActionsRef, value: WheelPickerActions | null) => {
  if (typeof ref === 'function') ref(value)
  else if (ref) ref.current = value
}

const flag = (on: unknown) => (on ? '' : undefined)
const aria = (on: unknown) => (on ? 'true' : undefined)

const follows = (a: Element, b: Element) =>
  (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0

// ---------------------------------------------------------------------------------------------
// Root

const wheelPickerOptions = /* @__PURE__ */ defineOptions({
  disabled: /* @__PURE__ */ opt.boolean({
    default: WHEEL_PICKER_DEFAULTS.disabled,
    doc: 'Whether every column should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: WHEEL_PICKER_DEFAULTS.readOnly,
    doc: 'Whether the user should be unable to change the value of any column.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `settle()` ends the scroll of every moving column and selects\nthe item at its centre at once.',
  }),
})

export type WheelPickerOptions = ResolvedOptions<typeof wheelPickerOptions>

export interface WheelPickerView {
  readonly scrolling: boolean
  /** The id of the ColumnLabel that names each Column. */
  readonly labels: ReadonlyMap<Element, string>
}

/** A Column as its Root knows it. */
interface ColumnHandle {
  readonly element: Element
  isDisabled(): boolean
  /** Whether the app names the column itself, other than by the id its label gave. */
  isNamed(labelId: string | undefined): boolean
  /** Returns whether focus arrived: a hidden Column takes none. */
  focus(): boolean
  settle(): void
}

export interface WheelPickerApi {
  /** The Root's element: hands out the actions. */
  attachRoot(): () => void
  /** A ColumnLabel: names the first Column after it that has no name. */
  attachLabel(element: Element, part: PartContext): () => void
  registerColumn(column: ColumnHandle): () => void
  /** Reads the names again: a Column's own name changed. */
  syncLabels(): void
  setColumnScrolling(column: ColumnHandle, scrolling: boolean): void
  /** Moves focus to the next or the previous Column that takes it. */
  focusColumn(from: ColumnHandle, step: 1 | -1): void
  settle(): void
}

function createRootApi(context: Context<any, any>): WheelPickerApi {
  const { instance } = context
  const state = context.state as WheelPickerView
  const options = context.options as WheelPickerOptions
  const columns = new Set<ColumnHandle>()
  const labels = new Set<Element>()
  const moving = new Set<ColumnHandle>()
  const names = new Timeout()
  let scheduled = false

  const inOrder = () => Array.from(columns).sort((a, b) => (follows(a.element, b.element) ? -1 : 1))

  const pair = () => {
    scheduled = false
    const parts: { element: Element; column?: ColumnHandle }[] = [
      ...Array.from(labels, (element) => ({ element })),
      ...Array.from(columns, (each) => ({ element: each.element, column: each })),
    ]
    parts.sort((a, b) => (follows(a.element, b.element) ? -1 : 1))
    const pairs = pairWheelPickerLabels(
      parts.map((part) => {
        if (!part.column) return 'label'
        return part.column.isNamed(state.labels.get(part.element)) ? 'named' : 'unnamed'
      }),
    )
    const next = new Map<Element, string>()
    for (const [at, label] of pairs) {
      const { id } = parts[label].element
      if (id) next.set(parts[at].element, id)
    }
    const same =
      next.size === state.labels.size &&
      Array.from(next).every(([element, id]) => state.labels.get(element) === id)
    if (!same) context.set('labels' as never, next as never)
    if (process.env.NODE_ENV === 'production') return
    // A tick later, so a name the app sets after the first commit counts.
    names.start(0, () => {
      for (const column of columns) {
        const label = state.labels.get(column.element)
        if (!label && !column.isNamed(label)) warn(WHEEL_PICKER_NAME_WARNING)
      }
    })
  }
  const syncLabels = () => {
    if (scheduled) return
    scheduled = true
    queueMicrotask(pair)
  }
  const settle = () => {
    for (const column of Array.from(moving)) column.settle()
  }

  return {
    attachRoot() {
      let ref = options.actionsRef
      const actions: WheelPickerActions = { settle }
      setRef(ref, actions)
      const stop = instance.watch((tracker) => {
        const next = (instance.view(tracker).options as WheelPickerOptions).actionsRef
        if (next === ref) return
        setRef(ref, null)
        ref = next
        setRef(ref, actions)
      })
      return () => {
        stop()
        setRef(ref, null)
        names.clear()
      }
    },
    attachLabel(element, part) {
      labels.add(element)
      syncLabels()
      const stop = part.watchProps?.(syncLabels)
      return () => {
        stop?.()
        labels.delete(element)
        syncLabels()
      }
    },
    registerColumn(column) {
      columns.add(column)
      syncLabels()
      return () => {
        columns.delete(column)
        syncLabels()
      }
    },
    syncLabels,
    setColumnScrolling(column, scrolling) {
      if (scrolling) moving.add(column)
      else moving.delete(column)
      if (state.scrolling !== moving.size > 0) {
        context.set('scrolling' as never, (moving.size > 0) as never)
      }
    },
    focusColumn(from, step) {
      const ordered = inOrder()
      let at = ordered.indexOf(from) + step
      while (ordered[at] && (ordered[at].isDisabled() || !ordered[at].focus())) at += step
    },
    settle,
  }
}

// An instance that is destroyed and kept again builds its api again, while parts hold the first.
const rootApis = new WeakMap<AnyInstance, WheelPickerApi>()

/**
 * WheelPicker as a primitive: the Root groups the columns, names each by the ColumnLabel before it,
 * moves focus between them and settles the moving ones on demand. A Column is
 * `wheelPickerColumnPrimitive`, linked to the Root by its internal `root` option.
 */
export const wheelPickerPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'wheel-picker',
  options: wheelPickerOptions,
  state: () => ({ scrolling: false, labels: new Map() as ReadonlyMap<Element, string> }),
  api: (context) => getOrCreate(rootApis, context.instance, () => createRootApi(context as never)),
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'group',
        'aria-disabled': (_, options) => aria(options.disabled),
        'data-disabled': (_, options) => flag(options.disabled),
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-scrolling': (state) => flag(state.scrolling),
      },
      bind: (_, part) => part.api.attachRoot(),
      state: (state, options) => ({
        disabled: options.disabled,
        readOnly: options.readOnly,
        scrolling: state.scrolling,
      }),
    }),
    columnLabel: slot({
      props: { key: /* @__PURE__ */ opt.value<string>({ internal: true }) },
      attrs: { id: (_, __, props) => `base-ui-${String(props.key)}` },
      bind: (el, part) => part.api.attachLabel(el, part),
    }),
    indicator: slot({
      attrs: {
        'aria-hidden': 'true',
        style: /* @__PURE__ */ styleToString(WHEEL_PICKER_INDICATOR_STYLE),
      },
    }),
  }),
})

export const wheelPickerTags = {
  root: 'div',
  columnLabel: 'div',
  indicator: 'div',
} as const

// ---------------------------------------------------------------------------------------------
// Column

const wheelPickerColumnOptions = /* @__PURE__ */ defineOptions({
  items: /* @__PURE__ */ opt.value<readonly unknown[]>({
    required: true,
    doc: 'The items of the column, in order: strings, numbers or objects, each one once. When they\nchange and no longer hold the value, the item at the same position is selected, else the last.',
  }),
  value: /* @__PURE__ */ opt.value<unknown, WheelPickerChangeReason>({
    controlled: true,
    reasons: [REASONS.scroll, REASONS.drag, REASONS.keyboard, REASONS.itemPress, REASONS.none],
    doc: 'The item at the centre of the column. Use when controlled.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: WHEEL_PICKER_DEFAULTS.disabled,
    doc: 'Whether the column should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: WHEEL_PICKER_DEFAULTS.readOnly,
    doc: 'Whether the user should be unable to change the value. The column scrolls back to it.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({
    doc: 'Identifies the form that owns the hidden input.\nUseful when the column is rendered outside the form.',
  }),
  isItemDisabled: /* @__PURE__ */ opt.callback<(item: any) => boolean>({
    doc: 'Whether an item cannot be selected. The column passes over it.',
  }),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>({
    doc: 'Custom comparison logic used to determine if an item matches the current value.\nUseful when items are objects without matching referentially.\nDefaults to `Object.is` comparison.',
  }),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'When the items are objects, converts an item to the text that typing matches.',
  }),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'When the items are objects, converts an item to the string a form submits.',
  }),
  renderBeforeHydration: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether to render an inline script that scrolls to the selected item before React hydrates,\nso server-rendered HTML shows it at once.',
  }),
  /** The enclosing WheelPicker.Root's instance, which the column reads when it is made. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
})

export type WheelPickerColumnOptions = ResolvedOptions<typeof wheelPickerColumnOptions> & {
  readonly defaultValue?: unknown
}

export interface WheelPickerColumnView {
  readonly value: unknown
  readonly root: Linked<typeof wheelPickerPrimitive> | undefined
  readonly scrolling: boolean
  readonly dragging: boolean
  readonly element: Element | undefined
  /** The index the value was last found at. */
  readonly index: number | null
}

interface ItemProps {
  readonly value?: unknown
}

export const isWheelPickerColumnDisabled = (
  state: WheelPickerColumnView,
  options: WheelPickerColumnOptions,
) => Boolean(options.disabled || state.root?.options.disabled)
const isReadOnly = (state: WheelPickerColumnView, options: WheelPickerColumnOptions) =>
  Boolean(options.readOnly || state.root?.options.readOnly)
const isDisabledAt = (options: WheelPickerColumnOptions) => (index: number) =>
  Boolean(options.isItemDisabled?.(options.items[index]))
const comparerOf = (options: WheelPickerColumnOptions) =>
  options.isItemEqualToValue ?? defaultItemEquality

interface Found {
  readonly value: unknown
  readonly isEqual: ItemEqualityComparer | undefined
  readonly index: number
}
// Every Item asks for the index of the same value in the same list.
const found = new WeakMap<readonly unknown[], Found>()

/** The index of the item a Column shows, -1 for none. */
export function getWheelPickerColumnIndex(
  state: WheelPickerColumnView,
  options: WheelPickerColumnOptions,
) {
  const { items, isItemEqualToValue } = options
  const { value } = state
  const cached = found.get(items)
  if (
    cached &&
    Object.is(cached.value, value) &&
    cached.isEqual === isItemEqualToValue &&
    cached.index < items.length &&
    compareItemEquality(items[cached.index], value, comparerOf(options))
  ) {
    return cached.index
  }
  let repaired = value === undefined
  const index = getWheelPickerIndex({
    items,
    value,
    previous: () => {
      repaired = true
      return state.index
    },
    isItemEqualToValue,
    isDisabled: isDisabledAt(options),
  })
  if (!repaired) found.set(items, { value, isEqual: isItemEqualToValue, index })
  return index
}

/** The text of an item: its `itemToStringLabel`, else its label or itself. */
export const getWheelPickerItemLabel = (options: WheelPickerColumnOptions, item: unknown) =>
  stringifyAsLabel(item, options.itemToStringLabel)

const isSelected = (
  state: WheelPickerColumnView,
  options: WheelPickerColumnOptions,
  props: ItemProps,
) => {
  const index = getWheelPickerColumnIndex(state, options)
  return index !== -1 && compareItemEquality(options.items[index], props.value, comparerOf(options))
}
const isItemDisabled = (
  state: WheelPickerColumnView,
  options: WheelPickerColumnOptions,
  props: ItemProps,
) => isWheelPickerColumnDisabled(state, options) || Boolean(options.isItemDisabled?.(props.value))

export interface WheelPickerColumnApi {
  attachColumn(element: Element, part: PartContext): () => void
  attachItem(element: Element, part: PartContext): () => void
  attachInput(element: Element, part: PartContext): () => void
  /** The keys of a column: the value, the other columns and type-ahead. */
  keyDown(event: KeyboardEvent): void
  /** Focus that reached the scroller itself goes to the selected Item. */
  columnFocusIn(event: FocusEvent): void
  /** A press on an Item puts focus on the selected one, not on the pressed one. */
  itemMouseDown(event: MouseEvent): void
  pressItem(event: MouseEvent, element: Element, item: unknown): void
  /** Ends the scroll in progress at the nearest row and selects it now. */
  settle(event?: Event): void
}

function createColumnApi(context: Context<any, any>): WheelPickerColumnApi {
  const { instance } = context
  const state = context.state as WheelPickerColumnView
  const options = context.options as WheelPickerColumnOptions
  const set = (key: 'scrolling' | 'dragging' | 'element' | 'index', value: unknown) => {
    if (state[key] !== value) context.set(key as never, value as never)
  }
  const root = () => state.root?.instance.api as WheelPickerApi | undefined
  const index = () => getWheelPickerColumnIndex(state, options)
  const current = () => proposed ?? index()
  const canChange = () =>
    !isWheelPickerColumnDisabled(state, options) && !isReadOnly(state, options)

  let column: HTMLElement | null = null
  let input: HTMLInputElement | null = null
  let handle: ColumnHandle | null = null
  const elements = new Map<HTMLElement, () => unknown>()

  /** The reader's scroll in progress, which owns the position until it rests. */
  let gesture: typeof REASONS.scroll | typeof REASONS.drag | null = null
  /** Where the column's own smooth scroll goes. */
  let target: number | null = null
  /** Whether `target` is where a scroll was cut short, which its last frames may still leave. */
  let holding = false
  const hold = new Timeout()
  let interrupted = false
  let lastTop: number | null = null
  /** Where the column rests: a `scroll` event there is a late one, or a new layout's. */
  let restTop: number | null = null
  /** Whether the column has shown its value since it last got a size. */
  let positioned = false
  let pressedMoving = false
  /** The index a change asked for, until the owner has rendered it or kept its own. */
  let proposed: number | null = null
  let focusedItem: Element | null = null
  const touches = new Set<number>()
  /** Whether the scroll went quiet under a finger. */
  let quiet = false
  let settled: ScrollSettledWatch | null = null
  let repaired: { from: unknown; to: unknown } | null = null
  let scheduled: 'smooth' | 'instant' | null = null
  let gestureStops: (() => void)[] = []
  const frame = new Frame()

  // -------------------------------------------------------------------------------------------
  // Geometry

  // Offsets, not rects: an effect of the app may scale or turn the rows.
  const topOf = (item: HTMLElement) =>
    item.offsetTop + item.offsetHeight / 2 - column!.clientHeight / 2
  const elementAt = (at: number) => {
    if (at === -1) return null
    const item = options.items[at]
    const isEqual = comparerOf(options)
    for (const [element, value] of elements) {
      if (compareItemEquality(item, value(), isEqual)) return element
    }
    return null
  }
  const readTops = () => {
    const tops: (number | null)[] = options.items.map(() => null)
    for (const [element, value] of elements) {
      const at = findItemIndex(options.items, value(), comparerOf(options))
      if (at !== -1) tops[at] = topOf(element)
    }
    return tops
  }
  const restIndexAt = (scrollTop: number) =>
    getWheelPickerRestIndex({
      tops: readTops(),
      scrollTop,
      from: index(),
      isDisabled: isDisabledAt(options),
    })

  // -------------------------------------------------------------------------------------------
  // The position

  const setScrolling = (scrolling: boolean) => {
    set('scrolling', scrolling)
    if (handle) root()?.setColumnScrolling(handle, scrolling)
  }

  const rest = () => {
    target = null
    holding = false
    hold.clear()
    quiet = false
    setScrolling(false)
    restTop = column?.scrollTop ?? null
  }

  const scrollTo = (top: number, instant: boolean) => {
    if (!column) return
    const there = Math.abs(column.scrollTop - top) < 1
    if (instant || there) {
      const cut = interrupted || target !== null
      if (!there) scrollToInstantly(column, top)
      rest()
      if (!cut) return
      target = top
      holding = true
      hold.start(SCROLL_SETTLED_TIMEOUT, rest)
      return
    }
    target = top
    holding = false
    lastTop = null
    restTop = null
    setScrolling(true)
    column.scrollTo({ top, behavior: 'smooth' })
    settled?.expect()
  }

  const show = (element: HTMLElement, instant: boolean) => {
    if (!column) return
    if (column.clientHeight === 0) {
      positioned = false
      return
    }
    const top = topOf(element)
    if (!instant && target !== null && Math.abs(target - top) < 1) return
    scrollTo(top, instant || !positioned || prefersReducedMotion(column))
    positioned = true
  }

  // -------------------------------------------------------------------------------------------
  // The value

  const writeInput = (at: number) => {
    if (!input) return
    const value = at === -1 ? '' : stringifyAsValue(options.items[at], options.itemToStringValue)
    if (input.value !== value) input.value = value
  }

  const commit = (
    at: number,
    reason: WheelPickerChangeReason,
    event?: Event,
    trigger?: Element,
  ) => {
    if (at === current() || !canChange()) return
    const kept = context.change(
      'value' as never,
      options.items[at] as never,
      { reason, event, trigger } as never,
    )
    if (kept) proposed = at
    if (index() === at) sync()
    // A canceled change, or a controlled value that does not follow, scrolls back.
    frame.request(() => sync())
  }

  const repair = () => {
    if (state.value === undefined && index() !== -1) {
      context.set('value' as never, options.items[index()] as never)
    }
    const { value } = state
    if (value === undefined) return
    const at = findItemIndex(options.items, value, comparerOf(options))
    if (at !== -1) {
      set('index', at)
      repaired = null
      return
    }
    const next = index()
    if (next === -1) return
    const to = options.items[next]
    // An app that keeps the missing value is told once.
    if (
      repaired &&
      Object.is(repaired.from, value) &&
      compareItemEquality(to, repaired.to, comparerOf(options))
    ) {
      return
    }
    repaired = { from: value, to }
    context.change(
      'value' as never,
      to as never,
      { reason: REASONS.none, automatic: true } as never,
    )
  }

  const moveFocus = (element: HTMLElement) => {
    const focused = activeElement(ownerDocument(column))
    const lost = focusedItem !== null && !contains(column, focusedItem)
    if (lost) focusedItem = null
    if (
      lost
        ? !focused || contains(focused, column)
        : focused && focused !== element && contains(column, focused)
    ) {
      element.focus({ preventScroll: true })
    }
  }

  /** Shows the value: repairs it, then the input, the focus and the position follow it. */
  function sync(instant = false) {
    proposed = null
    if (!column || gesture) return
    repair()
    const at = index()
    writeInput(at)
    const element = elementAt(at)
    if (!element) return
    moveFocus(element)
    show(element, instant)
  }

  const schedule = (instant: boolean) => {
    const before = scheduled
    scheduled = instant || before === 'instant' ? 'instant' : 'smooth'
    if (before) return
    // The Items of a changed list bind and leave while the tree commits.
    queueMicrotask(() => {
      const how = scheduled
      scheduled = null
      if (!instance.destroyed) sync(how === 'instant')
    })
  }

  // -------------------------------------------------------------------------------------------
  // The reader's scroll

  const formOf = () => {
    if (input) return input.form
    if (!column) return null
    const form = options.form
      ? (column.getRootNode() as Document | ShadowRoot).getElementById?.(options.form)
      : closest(column, 'form')
    return form?.tagName === 'FORM' ? (form as HTMLFormElement) : null
  }

  const endGesture = () => {
    for (const stop of gestureStops.splice(0)) stop()
    gesture = null
    if (drag.stop()) set('dragging', false)
    rest()
  }

  const startGesture = (kind: NonNullable<typeof gesture>) => {
    const started = gesture !== null
    gesture = kind
    target = null
    holding = false
    restTop = null
    setScrolling(true)
    if (started || !column) return
    gestureStops.push(
      addEventListener(
        ownerDocument(column),
        'pointerdown',
        (event) => {
          if (!contains(column, getTarget(event) as Element | null)) settle(event)
        },
        true,
      ),
    )
    const form = formOf()
    if (form) gestureStops.push(addEventListener(form, 'submit', (event) => settle(event), true))
  }

  /** The reader took over the column's own scroll. */
  const takeOver = () => {
    if (target === null) return
    startGesture(REASONS.scroll)
    settled?.expect()
  }

  const finishGesture = (event: Event | undefined, instant: boolean) => {
    const reason = gesture
    const at =
      column && column.clientHeight > 0 && canChange() ? restIndexAt(column.scrollTop) : null
    endGesture()
    if (reason === null) return
    if (at !== null) {
      const element = instant ? elementAt(at) : null
      interrupted = instant
      if (element) show(element, true)
      interrupted = false
      commit(at, reason, event)
    } else if (instant) {
      interrupted = true
      sync(true)
      interrupted = false
    }
    frame.request(() => sync())
  }

  function settle(event?: Event) {
    if (gesture) finishGesture(event, true)
    else if (target !== null && !holding) sync(true)
  }

  const isMoving = () => !drag.active && (gesture !== null || (target !== null && !holding))

  const onScroll = () => {
    if (!column || drag.active || column.clientHeight === 0) return
    if (holding) {
      if (Math.abs(column.scrollTop - target!) >= 1) scrollToInstantly(column, target!)
      hold.start(SCROLL_SETTLED_TIMEOUT, rest)
    } else if (gesture === null && target === null) {
      if (restTop !== null && Math.abs(column.scrollTop - restTop) < 1) return
      startGesture(REASONS.scroll)
    }
  }

  const onSettled = (event?: Event) => {
    if (!column || !isMoving()) return
    if (!event && touches.size > 0) {
      quiet = true
      return
    }
    const top = column.scrollTop
    const arrived = target === null || Math.abs(top - target) < 1
    if (!arrived && top !== lastTop) {
      // An earlier scroll's end, or the timer before a slow start.
      lastTop = top
      settled?.expect()
    } else if (gesture) {
      finishGesture(event, false)
    } else {
      rest()
      if (!arrived) sync(true)
    }
  }

  const onTouch = (event: TouchEvent) => {
    const starts = event.type === 'touchstart'
    for (const { identifier } of Array.from(event.changedTouches)) {
      if (starts) touches.add(identifier)
      else touches.delete(identifier)
    }
    if (starts) {
      takeOver()
    } else if (quiet && touches.size === 0) {
      quiet = false
      settled?.expect()
    }
  }

  const drag: ScrollDrag = new ScrollDrag(() => ({
    enabled: !isWheelPickerColumnDisabled(state, options),
    vertical: true,
    snapType: WHEEL_PICKER_SNAP_TYPE,
    onStart() {
      startGesture(REASONS.drag)
      set('dragging', true)
    },
    onEnd(event, velocity) {
      set('dragging', false)
      const at = restIndexAt(column!.scrollTop - velocity * SCROLL_DRAG_PROJECTION_MS)
      const element = at === null ? null : elementAt(at)
      const top = element ? topOf(element) : column!.scrollTop
      const instant = prefersReducedMotion(column)
      if (instant) scrollToInstantly(column!, top)
      if (instant || Math.abs(column!.scrollTop - top) < 1) {
        finishGesture(event, false)
        return
      }
      target = top
      lastTop = null
      column!.scrollTo({ top, behavior: 'smooth' })
      settled?.expect()
    },
  }))

  // -------------------------------------------------------------------------------------------
  // The keys

  const focus = () => {
    const element = elementAt(index()) ?? column
    element?.focus({ preventScroll: true })
    return contains(column, activeElement(ownerDocument(column)))
  }

  const typeahead = new Typeahead(
    () => ({
      store: { select: () => column },
      open: true,
      listRef: {
        current: options.items.map((item) => getWheelPickerItemLabel(options, item)),
      },
      elementsRef: undefined,
      activeIndex: current(),
      selectedIndex: current(),
      disabledIndices: isDisabledAt(options),
      onMatch: (at, event) => commit(at, REASONS.keyboard, event),
      onTyping: undefined,
      resetMs: TYPEAHEAD_RESET_MS,
      matches: matchesWheelPickerLabel,
    }),
    -1,
  )

  const pageSize = () => {
    const height = elementAt(index())?.offsetHeight
    return getWheelPickerPageSize(
      height ? column!.clientHeight / height : WHEEL_PICKER_DEFAULT_VISIBLE_COUNT,
    )
  }

  // -------------------------------------------------------------------------------------------
  // The form

  const reset = (event: Event) => {
    if (gesture) endGesture()
    const { items, defaultValue } = options
    const at = getWheelPickerIndex({
      items,
      value: defaultValue,
      previous: () => 0,
      isItemEqualToValue: options.isItemEqualToValue,
      isDisabled: isDisabledAt(options),
    })
    if (at !== -1 && at !== index()) {
      context.change('value' as never, items[at] as never, { reason: REASONS.none, event } as never)
    }
    schedule(false)
  }
  const formReset = new FormReset(reset)
  const syncForm = () => formReset.watch(formOf(), input ?? column)

  return {
    attachColumn(element, part) {
      column = element as HTMLElement
      positioned = false
      set('element', element)
      const own: ColumnHandle = {
        element,
        isDisabled: () => isWheelPickerColumnDisabled(state, options),
        isNamed(labelId) {
          const labelledBy = element.getAttribute('aria-labelledby')
          return Boolean(
            element.getAttribute('aria-label')?.trim() || (labelledBy && labelledBy !== labelId),
          )
        },
        focus,
        settle: () => settle(),
      }
      handle = own
      const release = root()?.registerColumn(own)
      const stopScroll = watchScroll(column, onScroll)
      const watch = watchScrollSettled(column, onSettled)
      settled = watch
      drag.observe(column)
      let { items } = options
      const stopWatch = instance.watch((tracker) => {
        const view = instance.view(tracker)
        void (view.state as WheelPickerColumnView).value
        const next = (view.options as WheelPickerColumnOptions).items
        const changed = !areWheelPickerItemsEqual(items, next, comparerOf(options))
        items = next
        schedule(changed)
      })
      const stopProps = part.watchProps?.(() => {
        syncForm()
        root()?.syncLabels()
      })
      const stops = [
        addEventListener(
          column,
          'pointerdown',
          (event) => {
            pressedMoving = isMoving()
            // The scrollbar, or the space beside the rows.
            if (getTarget(event) === column) takeOver()
            // A finger stops the native scroll itself.
            else if (pressedMoving && event.pointerType !== 'touch') settle(event)
          },
          true,
        ),
        addEventListener(column, 'touchstart', onTouch, { passive: true }),
        addEventListener(column, 'touchend', onTouch),
        addEventListener(column, 'touchcancel', onTouch),
        addEventListener(
          column,
          'wheel',
          (event) => {
            if (event.deltaY !== 0 && !event.ctrlKey) takeOver()
          },
          { passive: true },
        ),
        addEventListener(column, 'focusout', (event) => {
          typeahead.onBlur(event)
          const item = focusedItem
          // A browser may tell of a removed Item too, before it is gone.
          queueMicrotask(() => {
            if (item === focusedItem && contains(column, item)) focusedItem = null
          })
        }),
      ]
      let height = column.clientHeight
      const Observer = (ownerWindow(column) as Window & typeof globalThis).ResizeObserver
      if (typeof Observer === 'function') {
        const observer = new Observer(() => {
          const next = column?.clientHeight ?? 0
          if (next === height) return
          height = next
          if (next === 0) positioned = false
          else sync(true)
        })
        observer.observe(column)
        stops.push(() => observer.disconnect())
      }
      syncForm()
      return () => {
        endGesture()
        for (const stop of stops) stop()
        stopWatch()
        stopProps?.()
        stopScroll()
        watch.dispose()
        settled = null
        touches.clear()
        focusedItem = null
        drag.observe(null)
        frame.cancel()
        typeahead.dispose()
        formReset.dispose()
        release?.()
        handle = null
        column = null
        if (state.element === element) set('element', undefined)
      }
    },
    attachItem(element, part) {
      const item = element as HTMLElement
      elements.set(item, () => (part.props as ItemProps).value)
      schedule(true)
      let { value } = part.props as ItemProps
      const stop = part.watchProps?.(() => {
        const next = (part.props as ItemProps).value
        if (Object.is(next, value)) return
        value = next
        schedule(true)
      })
      return () => {
        stop?.()
        elements.delete(item)
        schedule(true)
      }
    },
    attachInput(element, part) {
      input = element as HTMLInputElement
      syncForm()
      const stop = part.watchProps?.(syncForm)
      return () => {
        stop?.()
        input = null
        syncForm()
      }
    },
    keyDown(event) {
      const { key } = event
      if (
        event.defaultPrevented ||
        event.isComposing ||
        event.altKey ||
        event.ctrlKey ||
        event.metaKey ||
        isWheelPickerColumnDisabled(state, options)
      ) {
        return
      }
      if (WHEEL_PICKER_VALUE_KEYS.has(key)) {
        event.preventDefault()
        if (gesture) settle(event)
        const at = getWheelPickerKeyTarget({
          key,
          from: current(),
          count: options.items.length,
          pageSize: pageSize(),
          isDisabled: isDisabledAt(options),
        })
        if (at !== null) commit(at, REASONS.keyboard, event)
        return
      }
      if (key === 'ArrowLeft' || key === 'ArrowRight') {
        const api = root()
        if (!api || !handle || !column) return
        event.preventDefault()
        const rtl = ownerWindow(column).getComputedStyle(column).direction === 'rtl'
        api.focusColumn(handle, (key === 'ArrowRight') !== rtl ? 1 : -1)
        return
      }
      if (key === ' ' && !typeahead.isTyping) {
        // The browser would scroll the column by a page.
        event.preventDefault()
        return
      }
      if (key.length !== 1 || isReadOnly(state, options)) return
      if (gesture) settle(event)
      typeahead.onKeyDown(event)
    },
    columnFocusIn(event) {
      const item = getTarget(event) as Element
      if (item === column) focus()
      else focusedItem = item
    },
    itemMouseDown(event) {
      if (event.button !== 0 || isWheelPickerColumnDisabled(state, options)) return
      event.preventDefault()
      focus()
    },
    pressItem(event, element, item) {
      const stopped = pressedMoving && event.detail !== 0
      pressedMoving = false
      if (stopped || !canChange()) return
      if (gesture) settle(event)
      const at = findItemIndex(options.items, item, comparerOf(options))
      if (at !== -1 && !isDisabledAt(options)(at)) commit(at, REASONS.itemPress, event, element)
    },
    settle,
  }
}

const columnApis = new WeakMap<AnyInstance, WheelPickerColumnApi>()

const columnState = (state: WheelPickerColumnView, options: WheelPickerColumnOptions) => ({
  disabled: isWheelPickerColumnDisabled(state, options),
  readOnly: isReadOnly(state, options),
  scrolling: state.scrolling,
  dragging: state.dragging,
})

/**
 * A WheelPicker.Column as a primitive: a `listbox` that is a native scroll-snap container, whose
 * centred `option` is the value. A scroll is taken over once, when it has settled
 * (`watchScrollSettled`); a key, a typed match and a press select at once and the column scrolls
 * after. Focus is roving and follows the value. While `items` do not hold the value the column shows
 * the repaired one and asks for it. The renderer gives the column its root's instance (`root`),
 * renders an Item for each of `items`, and the hidden input after the Column.
 */
export const wheelPickerColumnPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'wheel-picker-column',
  options: wheelPickerColumnOptions,
  state: (options) => ({
    root: {
      ...linked<typeof wheelPickerPrimitive>(),
      initial: options.root,
    } as unknown as ReturnType<typeof linked<typeof wheelPickerPrimitive>>,
    scrolling: false,
    dragging: false,
    element: undefined as Element | undefined,
    index: null as number | null,
  }),
  api: (context) =>
    getOrCreate(columnApis, context.instance, () => createColumnApi(context as never)),
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'listbox',
        'aria-orientation': 'vertical',
        'aria-disabled': (state, options) => aria(isWheelPickerColumnDisabled(state, options)),
        'aria-readonly': (state, options) => aria(isReadOnly(state, options)),
        'aria-labelledby': (state) =>
          state.element && state.root?.state.labels.get(state.element as Element),
        // Firefox makes a scroller a tab stop of its own.
        tabindex: '-1',
        'data-base-ui-swipe-ignore': 'y',
        'data-disabled': (state, options) => flag(isWheelPickerColumnDisabled(state, options)),
        'data-readonly': (state, options) => flag(isReadOnly(state, options)),
        'data-scrolling': (state) => flag(state.scrolling),
        'data-dragging': (state) => flag(state.dragging),
        style: (state, options) =>
          styleToString(
            getWheelPickerColumnStyle({
              disabled: isWheelPickerColumnDisabled(state, options),
              dragging: state.dragging,
            }),
          ),
      },
      on: {
        keydown: (event, part) => part.api.keyDown(event),
        focusin: (event, part) => part.api.columnFocusIn(event),
      },
      bind: (el, part) => part.api.attachColumn(el, part),
      state: columnState,
    }),
    item: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        value: /* @__PURE__ */ opt.value<any>({
          required: true,
          doc: "The item this option stands for: one of the Column's `items`.",
        }),
      },
      attrs: {
        role: 'option',
        'aria-selected': (state, options, props) => String(isSelected(state, options, props)),
        'aria-disabled': (state, options, props) => aria(isItemDisabled(state, options, props)),
        tabindex: (state, options, props) =>
          !isWheelPickerColumnDisabled(state, options) && isSelected(state, options, props)
            ? '0'
            : '-1',
        'data-selected': (state, options, props) => flag(isSelected(state, options, props)),
        'data-disabled': (state, options, props) => flag(isItemDisabled(state, options, props)),
        'data-value': (_, options, props) =>
          stringifyAsValue(props.value, options.itemToStringValue),
        style: /* @__PURE__ */ styleToString(WHEEL_PICKER_ITEM_STYLE),
      },
      on: {
        mousedown: (event, part) => part.api.itemMouseDown(event),
        click: (event, part) => part.api.pressItem(event, part.el, part.props.value),
      },
      bind: (el, part) => part.api.attachItem(el, part),
      state: (state, options, props) => ({
        selected: isSelected(state, options, props),
        disabled: isItemDisabled(state, options, props),
      }),
    }),
    hiddenInput: slot({
      attrs: {
        type: 'hidden',
        name: (_, options) => options.name,
        form: (_, options) => options.form,
        disabled: (state, options) => flag(isWheelPickerColumnDisabled(state, options)),
        value: (state, options) => {
          const index = getWheelPickerColumnIndex(state, options)
          return index === -1
            ? ''
            : stringifyAsValue(options.items[index], options.itemToStringValue)
        },
      },
      present: (_, options) => Boolean(options.name),
      instant: true,
      bind: (el, part) => part.api.attachInput(el, part),
    }),
  }),
})

export const wheelPickerColumnTags = {
  root: 'div',
  item: 'div',
  hiddenInput: 'input',
} as const

const COLUMN = wheelPickerColumnPrimitive
const VARIABLES = {
  [WHEEL_PICKER_ITEM_HEIGHT]: {
    description: 'The height of a row, set by your CSS. `2.5rem` by default.',
    type: 'length',
  },
  [WHEEL_PICKER_VISIBLE_COUNT]: {
    description: 'The number of rows in view, set by your CSS. An odd number, `5` by default.',
    type: 'number',
  },
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const wheelPickerDocs = {
  component: 'WheelPicker',
  source: 'packages/ui-dom/src/wheel-picker.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'WheelPickerRoot',
      description:
        'Groups the columns of the picker. Name it with `aria-label` or `aria-labelledby`.\nRenders a `<div>` element.',
      options: true,
      props: {
        actionsRef: { type: 'React.RefObject<WheelPickerRootActions | null>' },
      },
      attributes: {
        'data-disabled': 'Present when the wheel picker is disabled.',
        'data-readonly': 'Present when the wheel picker is read-only.',
        'data-scrolling': 'Present while a column is scrolling.',
      },
      cssVariables: VARIABLES,
    },
    ColumnLabel: {
      slot: 'columnLabel',
      export: 'WheelPickerColumnLabel',
      description:
        'The visible name of a column. It names the first column after it that has no name of its own.\nRenders a `<div>` element.',
    },
    Column: {
      slot: 'root',
      primitive: COLUMN,
      export: 'WheelPickerColumn',
      description:
        'A list of options that scrolls; the one at its centre is the value.\nRenders a `<div>` element, and a hidden input beside it when it has a `name`.',
      options: true,
      props: {
        defaultValue: {
          description:
            'The item at the centre when the column is initially rendered. The first item that is not\ndisabled by default.\n\nTo render a controlled column, use the `value` prop instead.',
        },
        onValueChange: {
          type: '((value: Value, eventDetails: WheelPickerColumnChangeEventDetails) => void)',
          description:
            "Event handler called when another item is selected: once a scroll has settled\n(`'scroll'`, or `'drag'` with the mouse), at once for a key (`'keyboard'`) or a press\n(`'item-press'`), and when the items no longer hold the value or a form is reset (`'none'`).",
        },
        items: { type: 'readonly Value[]' },
        value: { type: 'Value' },
        isItemDisabled: { type: '((item: Value) => boolean)' },
        isItemEqualToValue: { type: '((item: Value, value: Value) => boolean)' },
        itemToStringLabel: { type: '((item: Value) => string)' },
        itemToStringValue: { type: '((item: Value) => string)' },
      },
      attributes: {
        'data-disabled': 'Present when the column is disabled.',
        'data-readonly': 'Present when the column is read-only.',
        'data-scrolling': 'Present while the column is scrolling.',
        'data-dragging': 'Present while the column is dragged with the mouse.',
      },
      internal: ['data-base-ui-swipe-ignore'],
      cssVariables: VARIABLES,
    },
    Item: {
      slot: 'item',
      primitive: COLUMN,
      export: 'WheelPickerItem',
      description: 'One option of a column.\nRenders a `<div>` element.',
      props: { value: { type: 'any' } },
      attributes: {
        'data-selected': 'Present when the item is selected.',
        'data-disabled': 'Present when the item is disabled.',
        'data-value': 'The item as the string a form submits.',
      },
    },
    Indicator: {
      slot: 'indicator',
      export: 'WheelPickerIndicator',
      description:
        'The band behind the selected row, as high as a row and hidden from assistive technology.\nPlace it with your CSS. Renders a `<div>` element.',
    },
  },
}

const column = (props: Record<string, unknown>, options?: true) => ({
  part: 'Column',
  props,
  ...(options && { options }),
  fn: { args: ['$item'] },
  children: [{ part: 'Item', bind: { value: '$item' }, children: [{ read: '$item' }] }],
})

export const wheelPickerTree: PartTree = {
  component: 'WheelPicker',
  root: {
    part: 'Root',
    props: { 'aria-label': 'Time' },
    bind: { disabled: 'rootDisabled', readOnly: 'rootReadOnly' },
    children: [
      { part: 'Indicator' },
      { part: 'ColumnLabel', children: ['Hour'] },
      column({ items: ['07', '08', '09', '10'] }, true),
      { part: 'ColumnLabel', children: ['Minute'] },
      column({ items: ['00', '15', '30', '45'], defaultValue: '30' }),
    ],
  },
}
