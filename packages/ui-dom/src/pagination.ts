import type { PartTree } from '@hamur/ui-core/primitive/index'
import {
  PAGINATION_CONTROL_REASONS,
  REASONS,
  createChangeEventDetails,
  getPaginationControlState,
  getPaginationItemLabel,
  getPaginationLabels,
  getPaginationModel,
  getPaginationPageAfterPageSizeChange,
  getPaginationPageSizeOptions,
  getPaginationStatusMessage,
  toNativeEvent,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  PaginationChangeReason,
  PaginationControl,
  PaginationLabels,
  PaginationModel,
  Props,
} from '@hamur/ui-core'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { Keyed, PartContext, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { warn } from '@hamur/ui-utils/warn'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { ACTIVE_COMPOSITE_ITEM, COMPOSITE_KEYS } from './popups/compositeRoot'
import type { CompositeOrientation } from './popups/compositeRoot'
import { rovingFocusRoot, rovingFocusSlots } from './roving-focus'
import type { RovingFocusRootApi, RovingFocusSlotsApi } from './roving-focus'

/**
 * The DOM glue of Pagination: the element and ARIA of each control (a link when the root has
 * `getPageHref`, a button otherwise), the click guard, the event details, the page-size change and
 * the Status live region. The adapters hold the page and the page size and bind these props.
 */

export type PaginationFocusMode = 'tab' | 'roving'

export type PaginationPart = PaginationControl | 'item'

export type PaginationChangeDetails = ChangeEventDetails<PaginationChangeReason>

export type PaginationPageSizeChangeDetails = ChangeEventDetails<typeof REASONS.pageSizeChange>

/** The event details of a page or page-size change. */
export function createPaginationChangeDetails<Reason extends PaginationChangeReason>(
  reason: Reason,
  event?: Event,
): ChangeEventDetails<Reason> {
  return createChangeEventDetails(reason, event)
}

/** A click that opens a link elsewhere (a modifier key, or not the primary button). */
export function isPaginationModifiedClick(event: {
  button?: number
  ctrlKey?: boolean
  metaKey?: boolean
  shiftKey?: boolean
  altKey?: boolean
}) {
  return (
    (event.button ?? 0) !== 0 ||
    Boolean(event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)
  )
}

export interface PaginationControlOptions {
  model: PaginationModel
  part: PaginationPart
  /** The page of an Item. */
  value?: number | undefined
  /** Switches every control to a link with the page's `href`. */
  getPageHref?: ((page: number) => string) | undefined
  /** Whether a disabled control stays focusable. Items always do. */
  focusableWhenDisabled?: boolean | undefined
  /** Whether the root's composite holds the tab stop (`focusMode="roving"`). */
  roving?: boolean | undefined
  /** Whether the application named the control itself (`aria-label` or `aria-labelledby`). */
  named?: boolean | undefined
  /** Asks for another page; the adapter calls `onValueChange` and commits unless canceled. */
  commit(page: number, details: PaginationChangeDetails): void
}

export interface PaginationControlResult {
  /** The element to render. */
  tag: 'a' | 'button'
  /** The page the control goes to; the current page when it cannot move. */
  page: number
  disabled: boolean
  /** Whether this is the Item of the current page. */
  active: boolean
  /** In button mode, the options of the adapter's button behavior; `null` for a link. */
  button: { disabled: boolean; focusableWhenDisabled: boolean } | null
  props: Props
}

const LABEL_KEYS: Record<PaginationControl, keyof PaginationLabels> = {
  first: 'first',
  previous: 'previous',
  next: 'next',
  last: 'last',
}

const REL: Partial<Record<PaginationPart, string>> = { previous: 'prev', next: 'next' }

/**
 * The props of an Item, First, Previous, Next or Last. A disabled link has no `href` and no `rel`,
 * `role="link"`, `aria-disabled` and a prevented click; a disabled button gets its `aria-disabled`
 * or `disabled` from the adapter's button behavior, with the returned `button` options.
 */
export function getPaginationControl(options: PaginationControlOptions): PaginationControlResult {
  const { model, part, getPageHref, roving = false } = options
  const link = getPageHref != null
  const isItem = part === 'item'
  const focusableWhenDisabled = isItem ? true : options.focusableWhenDisabled !== false

  let page: number
  let disabled: boolean
  if (isItem) {
    page = options.value ?? model.page
    disabled = model.disabled
  } else {
    const state = getPaginationControlState(part, model)
    page = state.page
    disabled = state.disabled
  }
  const active = isItem && page === model.page
  const reason = isItem ? REASONS.itemPress : PAGINATION_CONTROL_REASONS[part]

  const props: Props = {
    'aria-current': active ? 'page' : undefined,
    onClick(event: any) {
      const native = toNativeEvent(event)
      if (disabled) {
        if (link) {
          native.preventDefault()
        }
        return
      }
      if (link && isPaginationModifiedClick(native as MouseEvent)) {
        return
      }
      if (page === model.page) {
        return
      }
      options.commit(page, createPaginationChangeDetails(reason, native))
    },
  }
  if (!options.named) {
    props['aria-label'] = isItem
      ? getPaginationItemLabel(model, page)
      : model.labels[LABEL_KEYS[part as PaginationControl]]
  }
  if (roving && active) {
    props[ACTIVE_COMPOSITE_ITEM] = ''
  }

  if (link) {
    if (disabled) {
      props.role = 'link'
      props['aria-disabled'] = 'true'
      if (!roving && focusableWhenDisabled) {
        props.tabIndex = 0
      }
    } else {
      props.href = getPageHref(page)
      props.rel = REL[part]
    }
  }

  return {
    tag: link ? 'a' : 'button',
    page,
    disabled,
    active,
    // An enabled button gets no `aria-disabled="false"`.
    button: link ? null : { disabled, focusableWhenDisabled: disabled && focusableWhenDisabled },
    props,
  }
}

/**
 * Applied after the button behavior's props: a disabled control that stays focusable takes focus
 * when pressed, so the behavior's canceled `pointerdown` on a disabled button is dropped.
 */
export function keepPaginationPressFocus(disabled: boolean) {
  return (props: Props): Props => (disabled ? { ...props, onPointerDown: undefined } : props)
}

/** The props of the root `nav`: the landmark's name unless the application gives one. */
export function getPaginationRootProps(options: {
  model: PaginationModel
  /** Whether `aria-label` or `aria-labelledby` is given. */
  named: boolean
}): Props {
  return { 'aria-label': options.named ? undefined : options.model.labels.root }
}

/** The options of the shared composite root in `focusMode="roving"`. */
export function getPaginationCompositeOptions(options: {
  orientation: 'horizontal' | 'vertical'
  loopFocus: boolean
}): { orientation: CompositeOrientation; loopFocus: boolean; enableHomeAndEndKeys: true } {
  return {
    orientation: options.orientation,
    loopFocus: options.loopFocus,
    enableHomeAndEndKeys: true,
  }
}

/** The props of an Ellipsis: hidden from assistive technology. */
export function getPaginationEllipsisProps(): Props {
  return { 'aria-hidden': true }
}

/** The props of Status: a polite live region read as a whole, not shown. */
export function getPaginationStatusProps(): Props {
  return { role: 'status', 'aria-live': 'polite', 'aria-atomic': true, style: visuallyHidden }
}

/**
 * The text of Status: empty on the first render, then the message after each change of the page
 * or the page size. Call `update` after every commit.
 */
export class PaginationStatusTracker {
  private last: string | null = null

  /** Returns the new message when the page or the page size changed, `null` otherwise. */
  update(model: PaginationModel): string | null {
    const key = `${model.page}:${model.pageSize}`
    if (this.last === null || this.last === key) {
      this.last = key
      return null
    }
    this.last = key
    return getPaginationStatusMessage(model)
  }
}

export interface PaginationPageSizeOptions {
  model: PaginationModel
  /** The sizes to offer; `[10, 20, 50, 100]` by default. */
  options?: readonly number[] | undefined
  roving?: boolean | undefined
  named?: boolean | undefined
  /** The new size; the adapter calls `onPageSizeChange` and sets it unless canceled. */
  setPageSize(pageSize: number, details: PaginationPageSizeChangeDetails): boolean
  commit(page: number, details: PaginationChangeDetails): void
}

/** The props of the PageSize `select` and the sizes of its options. */
export function getPaginationPageSize(options: PaginationPageSizeOptions): {
  props: Props
  sizes: number[]
} {
  const { model } = options
  const props: Props = {
    value: String(model.pageSize),
    disabled: model.disabled || undefined,
    onChange(event: any) {
      const native = toNativeEvent(event)
      const next = Number((native.target as HTMLSelectElement | null)?.value)
      changePaginationPageSize({ ...options, pageSize: next, event: native })
    },
  }
  if (!options.named) {
    props['aria-label'] = model.labels.pageSize
  }
  if (options.roving) {
    // Arrow keys belong to the select, not to the composite around it.
    props.onKeyDown = (event: any) => {
      if (COMPOSITE_KEYS.has(event.key)) {
        event.stopPropagation()
      }
    }
  }
  return { props, sizes: getPaginationPageSizeOptions(options.options, model.pageSize) }
}

/**
 * Changes the page size and moves to the page that keeps the first item of the current page
 * visible, reported with reason `page-size-change`. A canceled size change keeps the page.
 */
export function changePaginationPageSize(options: {
  model: PaginationModel
  pageSize: number
  event?: Event | undefined
  setPageSize(pageSize: number, details: PaginationPageSizeChangeDetails): boolean
  commit(page: number, details: PaginationChangeDetails): void
}) {
  const { model, pageSize, event } = options
  if (!Number.isFinite(pageSize) || pageSize < 1 || pageSize === model.pageSize) {
    return
  }
  if (
    !options.setPageSize(pageSize, createPaginationChangeDetails(REASONS.pageSizeChange, event))
  ) {
    return
  }
  const page = getPaginationPageAfterPageSizeChange(model.page, model.pageSize, pageSize)
  if (page !== model.page) {
    options.commit(page, createPaginationChangeDetails(REASONS.pageSizeChange, event))
  }
}

const OUT_OF_RANGE =
  'Pagination: `value` is outside 1 to the number of pages, so the nearest page is shown and ' +
  'no change event fires. Set `value` back in range when the data shrinks, for example in the ' +
  'handler that filters it.'

/** Warns once (development only) when the given page is displayed clamped. */
export function checkPaginationValue(model: PaginationModel) {
  if (process.env.NODE_ENV !== 'production' && model.outOfRange) {
    warn(OUT_OF_RANGE)
  }
}

const paginationOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.number({
    controlled: true,
    default: 1,
    reasons: [
      REASONS.itemPress,
      REASONS.firstPress,
      REASONS.previousPress,
      REASONS.nextPress,
      REASONS.lastPress,
      REASONS.pageSizeChange,
    ],
    doc: 'The current page, 1-based.',
  }),
  pageSize: /* @__PURE__ */ opt.number({
    controlled: true,
    default: 10,
    reasons: [REASONS.pageSizeChange],
    doc: 'The number of items per page.',
  }),
  totalPages: /* @__PURE__ */ opt.number({ doc: 'The number of pages. Wins over `itemCount`.' }),
  itemCount: /* @__PURE__ */ opt.number({ doc: 'The number of items.' }),
  siblingCount: /* @__PURE__ */ opt.number({ default: 1 }),
  boundaryCount: /* @__PURE__ */ opt.number({ default: 1 }),
  fixedItems: /* @__PURE__ */ opt.boolean({ default: true }),
  hasNextPage: /* @__PURE__ */ opt.boolean({ default: true }),
  getPageHref: /* @__PURE__ */ opt.callback<(page: number) => string>(),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  focusMode: /* @__PURE__ */ opt.enum(['tab', 'roving'], {
    default: 'tab',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({ default: true }),
  labels: /* @__PURE__ */ opt.value<Partial<PaginationLabels>>(),
})

type PaginationOptions = ResolvedOptions<typeof paginationOptions>
export interface PaginationView {
  readonly value: number
  readonly pageSize: number
  readonly tabStop: Keyed<unknown>
}

const MODEL_KEYS = [
  'totalPages',
  'itemCount',
  'siblingCount',
  'boundaryCount',
  'fixedItems',
  'hasNextPage',
  'disabled',
  'labels',
] as const
const models: { inputs: unknown[]; model: PaginationModel }[] = []

/** The model of the state and options, kept for the last few inputs (every part reads it). */
export function getPaginationPrimitiveModel(
  state: { value: number; pageSize: number },
  options: PaginationOptions,
): PaginationModel {
  const inputs = [state.value, state.pageSize, ...MODEL_KEYS.map((key) => options[key])]
  const found = models.find((entry) =>
    entry.inputs.every((input, index) => Object.is(input, inputs[index])),
  )
  if (found) return found.model
  const model = getPaginationModel({
    value: state.value,
    pageSize: state.pageSize,
    totalPages: options.totalPages,
    itemCount: options.itemCount,
    siblingCount: options.siblingCount,
    boundaryCount: options.boundaryCount,
    fixedItems: options.fixedItems,
    hasNextPage: options.hasNextPage,
    disabled: options.disabled,
    labels: options.labels,
  })
  if (models.length >= 16) models.shift()
  models.push({ inputs, model })
  return model
}

/** The element the controls render: a link while the root has `getPageHref`, else a button. */
export const getPaginationControlTag = (options: { getPageHref?: unknown }) =>
  options.getPageHref ? 'a' : 'button'

export interface PaginationControlSlotProps {
  readonly key?: unknown
  readonly value?: number | undefined
  readonly focusableWhenDisabled?: boolean | undefined
  readonly nativeButton?: boolean | undefined
  readonly 'aria-label'?: string | undefined
  readonly 'aria-labelledby'?: string | undefined
}

interface Control {
  page: number
  disabled: boolean
  active: boolean
  link: boolean
  native: boolean
  focusable: boolean
  roving: boolean
}

function controlOf(
  part: PaginationPart,
  state: PaginationView,
  options: PaginationOptions,
  props: PaginationControlSlotProps,
): Control {
  const model = getPaginationPrimitiveModel(state, options)
  const item = part === 'item'
  const { page, disabled } = item
    ? { page: props.value ?? model.page, disabled: model.disabled }
    : getPaginationControlState(part, model)
  return {
    page,
    disabled,
    active: item && page === model.page,
    link: options.getPageHref != null,
    native: props.nativeButton ?? true,
    focusable: item || props.focusableWhenDisabled !== false,
    roving: options.focusMode === 'roving',
  }
}

const named = (props: PaginationControlSlotProps) =>
  props['aria-label'] ?? (props['aria-labelledby'] != null ? null : undefined)
const labelOf = (props: PaginationControlSlotProps, label: () => string) => {
  const own = named(props)
  return own === undefined ? label() : (own ?? undefined)
}
const on = (flag: boolean) => (flag ? '' : undefined)

const labelling = {
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
}
const nativeButton = /* @__PURE__ */ opt.boolean({
  default: true,
  doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
})
const focusableWhenDisabled = /* @__PURE__ */ opt.boolean({
  default: true,
  doc: 'Whether the control stays focusable when it is disabled, with `aria-disabled`.\nWhen `false`, a disabled button gets the native `disabled` attribute.',
})
const key = /* @__PURE__ */ opt.value<unknown>({ internal: true })

type Fn = (
  state: PaginationView,
  options: PaginationOptions,
  props: PaginationControlSlotProps,
) => unknown

function controlSlot(part: PaginationPart) {
  const c =
    (
      fn: (
        control: Control,
        state: PaginationView,
        options: PaginationOptions,
        props: PaginationControlSlotProps,
      ) => unknown,
    ): Fn =>
    (state, options, props) =>
      fn(controlOf(part, state, options, props), state, options, props)
  const attrs = {
    'aria-current': c((x) => (x.active ? 'page' : undefined)),
    'aria-label': c((x, state, options, props) =>
      labelOf(props, () => {
        const model = getPaginationPrimitiveModel(state, options)
        return part === 'item'
          ? getPaginationItemLabel(model, x.page)
          : model.labels[LABEL_KEYS[part as PaginationControl]]
      }),
    ),
    'aria-labelledby': (_: unknown, __: unknown, props: PaginationControlSlotProps) =>
      props['aria-labelledby'],
    href: c((x, _, options) => (x.link && !x.disabled ? options.getPageHref!(x.page) : undefined)),
    rel: c((x) => (x.link && !x.disabled ? REL[part] : undefined)),
    type: c((x) => (!x.link && x.native ? 'button' : undefined)),
    role: c((x) => (x.link ? (x.disabled ? 'link' : undefined) : x.native ? undefined : 'button')),
    tabindex: c((x, state, _, props) => {
      if (x.roving) return state.tabStop.is(props.key) ? '0' : '-1'
      if (x.link) return x.disabled && x.focusable ? '0' : undefined
      return !x.native && x.disabled && !x.focusable ? '-1' : '0'
    }),
    disabled: c((x) => on(!x.link && x.native && x.disabled && !x.focusable)),
    'aria-disabled': c((x) =>
      x.disabled && (x.link || !x.native || x.focusable) ? 'true' : undefined,
    ),
    'data-disabled': c((x) => on(x.disabled)),
    [ACTIVE_COMPOSITE_ITEM]: c((x) => on(x.roving && x.active)),
    ...(part === 'item' ? { 'data-active': c((x) => on(x.active)) } : {}),
  } as Record<string, Fn>
  const slotProps =
    part === 'item'
      ? {
          key,
          value: /* @__PURE__ */ opt.number({
            required: true,
            doc: 'The page the item goes to, 1-based.',
          }),
          nativeButton,
          ...labelling,
        }
      : { key, focusableWhenDisabled, nativeButton, ...labelling }
  return {
    props: slotProps,
    attrs,
    present:
      part === 'last'
        ? (state: PaginationView, options: PaginationOptions) =>
            getPaginationPrimitiveModel(state, options).totalPages != null
        : undefined,
    on: {
      keydown: (event: KeyboardEvent, ctx: PartContext) => guardKeys(part, event, ctx),
      keyup: (event: KeyboardEvent, ctx: PartContext) => guardKeys(part, event, ctx),
      pointerdown(event: PointerEvent, ctx: PartContext) {
        const x = controlOf(part, ctx.state, ctx.options, ctx.props)
        if (!x.link && x.disabled && !x.focusable) event.preventDefault()
      },
    },
    press(ctx: PartContext, event: Event) {
      const x = controlOf(part, ctx.state, ctx.options, ctx.props)
      if (x.disabled) {
        event.preventDefault()
        return
      }
      if (x.link && isPaginationModifiedClick(event as MouseEvent)) return
      const reason = part === 'item' ? REASONS.itemPress : PAGINATION_CONTROL_REASONS[part]
      ;(ctx.api as PaginationApi).commit(x.page, reason, event)
    },
    state: (
      state: PaginationView,
      options: PaginationOptions,
      props: PaginationControlSlotProps,
    ) => {
      const x = controlOf(part, state, options, props)
      return part === 'item' ? { active: x.active, disabled: x.disabled } : { disabled: x.disabled }
    },
  }
}

/**
 * A link takes no Space press (the binding runtime's press is a button's), and a disabled button
 * that keeps focus keeps every key but Tab.
 */
function guardKeys(part: PaginationPart, event: KeyboardEvent, ctx: PartContext) {
  const x = controlOf(part, ctx.state, ctx.options, ctx.props)
  if (x.link) {
    if (event.key === ' ') (event as { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.()
  } else if (event.type === 'keydown' && x.disabled && x.focusable && event.key !== 'Tab') {
    event.preventDefault()
  }
}

export interface PaginationApi extends RovingFocusRootApi, RovingFocusSlotsApi {
  /** Asks for another page; `onValueChange` runs and the page is set unless canceled. */
  commit(page: number, reason: PaginationChangeReason, event?: Event): void
  /** A PageSize change: the size is set unless canceled, and the page keeps its first item. */
  changePageSize(pageSize: number, event?: Event): void
  /** Writes the Status text after each change of the page or the page size; returns the stop. */
  watchStatus(element: Element): () => void
  /** Warns (development only) while the given page is displayed clamped; returns the stop. */
  watchValue(): () => void
}

/** The children an Ellipsis renders when it is given none. */
export const PAGINATION_ELLIPSIS_TEXT = '…'

const STATUS_STYLE = /* @__PURE__ */ styleToString(visuallyHidden as Record<string, unknown>)
const rootNamed = (_: unknown, options: PaginationOptions, props: PaginationControlSlotProps) =>
  labelOf(props, () => getPaginationLabels(options.labels).root)

/**
 * Pagination as a primitive (01 · The primitive): the page and the page size are controlled
 * keys, and every part reads the model of the state and options (`getPaginationPrimitiveModel`).
 * Item, First, Previous, Next and Last are links with `getPageHref` and buttons otherwise, with
 * the attributes of `getPaginationControl`; they are the items of a roving focus group
 * (`rovingFocusRoot`, `rovingFocusSlots`) while `focusMode` is `roving`. Last is absent while the
 * number of pages is unknown. The PageSize `select` changes the size and keeps the first item of
 * the page, and Status writes the new page or range as its text after each change.
 */
export const paginationPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'pagination',
  options: paginationOptions,
  uses: [
    /* @__PURE__ */ rovingFocusRoot({
      params: (_: unknown, options: PaginationOptions) =>
        getPaginationCompositeOptions({
          orientation: options.orientation,
          loopFocus: options.loopFocus,
        }),
      enabled: (_: unknown, options: PaginationOptions) => options.focusMode === 'roving',
    }),
    /* @__PURE__ */ rovingFocusSlots({
      slots: ['item', 'first', 'previous', 'next', 'last'],
      roving: (_: unknown, options: PaginationOptions, api: Partial<RovingFocusRootApi>) =>
        options.focusMode === 'roving' ? api.roving : undefined,
    }),
  ],
  api: (context): Omit<PaginationApi, keyof RovingFocusRootApi | keyof RovingFocusSlotsApi> => {
    const model = () =>
      getPaginationPrimitiveModel(
        context.state as unknown as PaginationView,
        context.options as PaginationOptions,
      )
    const commit = (page: number, reason: PaginationChangeReason, event?: Event) => {
      if (page === model().page) return
      context.change('value', page, { reason: reason as never, event })
    }
    return {
      commit,
      changePageSize(pageSize, event) {
        const current = model()
        if (!Number.isFinite(pageSize) || pageSize < 1 || pageSize === current.pageSize) return
        if (!context.change('pageSize', pageSize, { reason: REASONS.pageSizeChange, event })) return
        commit(
          getPaginationPageAfterPageSizeChange(current.page, current.pageSize, pageSize),
          REASONS.pageSizeChange,
          event,
        )
      },
      watchStatus(element) {
        const tracker = new PaginationStatusTracker()
        return context.instance.watch((reader) => {
          const view = context.instance.view(reader)
          const next = tracker.update(
            getPaginationPrimitiveModel(
              view.state as unknown as PaginationView,
              view.options as PaginationOptions,
            ),
          )
          if (next !== null) element.textContent = next
        })
      },
      watchValue() {
        if (process.env.NODE_ENV === 'production') return () => {}
        return context.instance.watch((reader) => {
          const view = context.instance.view(reader)
          checkPaginationValue(
            getPaginationPrimitiveModel(
              view.state as unknown as PaginationView,
              view.options as PaginationOptions,
            ),
          )
        })
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      props: labelling,
      attrs: {
        'aria-label': rootNamed,
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'data-disabled': (_, options) => on(options.disabled),
      },
      bind: (_, part) => part.api.watchValue(),
      state: (_, options) => ({ disabled: options.disabled }),
    }),
    item: slot(controlSlot('item') as never),
    first: slot(controlSlot('first') as never),
    previous: slot(controlSlot('previous') as never),
    next: slot(controlSlot('next') as never),
    last: slot(controlSlot('last') as never),
    ellipsis: slot({
      props: {
        position: /* @__PURE__ */ opt.enum(['start', 'end'], { internal: true }),
      },
      attrs: { 'aria-hidden': 'true', 'data-position': (_, __, props) => props.position },
      state: (_, __, props) => ({ position: props.position }),
    }),
    value: slot({}),
    status: slot({
      attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', style: STATUS_STYLE },
      bind: (el, part) => part.api.watchStatus(el),
    }),
    pageSize: slot({
      props: {
        options: /* @__PURE__ */ opt.value<readonly number[]>({
          doc: 'The sizes to choose from. The current page size is added when it is missing.\nDefaults to `[10, 20, 50, 100]`.',
        }),
        ...labelling,
      },
      attrs: {
        value: (state, options) => String(getPaginationPrimitiveModel(state, options).pageSize),
        disabled: (_, options) => on(options.disabled),
        'aria-label': (_, options, props) =>
          labelOf(props, () => getPaginationLabels(options.labels).pageSize),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'data-disabled': (_, options) => on(options.disabled),
      },
      on: {
        change(event, part) {
          part.api.changePageSize(Number((part.el as HTMLSelectElement).value), event)
        },
        keydown(event, part) {
          // Arrow keys belong to the select, not to the roving group around it.
          if (part.options.focusMode === 'roving' && COMPOSITE_KEYS.has(event.key))
            event.stopPropagation()
        },
      },
      state: (_, options) => ({ disabled: options.disabled }),
    }),
  }),
})

/** The sizes a PageSize offers as its options. */
export const getPaginationPageSizes = (
  instance: { state: unknown; options: unknown },
  options: readonly number[] | undefined,
) =>
  getPaginationPageSizeOptions(
    options,
    getPaginationPrimitiveModel(
      instance.state as PaginationView,
      instance.options as PaginationOptions,
    ).pageSize,
  )

/** The element each part renders as (`scripts/ui/gen-parts.ts`); a control is a link with `getPageHref`. */
export const paginationTags = {
  root: 'nav',
  item: 'button',
  first: 'button',
  previous: 'button',
  next: 'button',
  last: 'button',
  ellipsis: 'span',
  value: 'span',
  status: 'div',
  pageSize: 'select',
} as const

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const paginationSamples = {
  defaultValue: [1, 5, 10],
}

export const paginationTree: PartTree = {
  component: 'Pagination',
  root: {
    part: 'Root',
    options: true,
    bind: {
      totalPages: { when: '!unknown', value: 10 },
      focusMode: { when: 'roving', value: 'roving', otherwise: 'tab' },
    },
    calls: { getPageHref: { template: '#page-$0', when: 'link' } },
    children: [
      { part: 'First' },
      { part: 'Previous' },
      {
        part: 'Collection',
        fn: { args: ['$entry'] },
        children: [
          {
            part: 'Item',
            when: '$entry.type=page',
            bind: { key: '$entry.key', value: '$entry.value' },
            children: [{ read: '$entry.value' }],
          },
          { part: 'Ellipsis', when: '!$entry.type=page', bind: { key: '$entry.key' } },
        ],
      },
      { part: 'Next' },
      { part: 'Last' },
      { part: 'Value' },
      { part: 'Status' },
      { part: 'PageSize' },
    ],
  },
}
