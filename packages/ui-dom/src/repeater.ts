import {
  REASONS,
  REPEATER_CREATE_ITEM_WARNING,
  REPEATER_STATUS_DELAY,
  addRepeaterItem,
  createChangeEventDetails,
  getRepeaterAnnouncement,
  getRepeaterIndex,
  getRepeaterItemLabel,
  getRepeaterKey,
  getRepeaterKeys,
  getRepeaterLabels,
  getRepeaterLimitText,
  getRepeaterMinWarning,
  getRepeaterOutsideItemWarning,
  getRepeaterRemoveLabel,
  getRepeaterRename,
  getRepeaterRows,
  getRepeaterValueWarnings,
  getSortableListHandleAriaProps,
  getSortableListHandleLabel,
  getSortableListMoveButtonTarget,
  getSortableListMoveLabel,
  isRepeaterAtMax,
  isRepeaterAtMin,
  isRepeaterRemovalActive,
  moveFormRows,
  removeRepeaterItem,
  styleToString,
  trackFormRows,
} from '@hamur/ui-core'
import type {
  AnyInstance,
  FormRows,
  RepeaterActions,
  RepeaterCanMove,
  RepeaterChangeDetails,
  RepeaterChangeEventDetails,
  RepeaterChangeEventReason,
  RepeaterDragActivator,
  RepeaterKey,
  RepeaterLabels,
  RepeaterMoveTarget,
  RepeaterOrientation,
  RepeaterRemoval,
  RepeaterRow,
  TextDirection,
} from '@hamur/ui-core'
import {
  HELD,
  defineOptions,
  definePrimitive,
  opt,
  pressable,
  ref,
} from '@hamur/ui-core/primitive/index'
import type { Context, PartTree, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { activeElement, closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { eventAt } from './event-at'
import { focusAfterRemoval } from './focus-after-removal'
import { FormReset } from './form-reset'
import { holdControls } from './hold-controls'
import { LiveStatus } from './live-status'
import { Frame, Timeout } from './popups/timeout'
import { isFocusable } from './popups/tabbable'
import { SortableListController } from './sortable-list'
import type { SortableListSnapshot } from './sortable-list'
import { focusFirstControl, getFirstControl } from './temporary-focus'

export interface RepeaterControllerParams {
  value: readonly unknown[]
  defaultValue: readonly unknown[]
  removal: RepeaterRemoval | null
  createItem: (() => unknown) | undefined
  getItemKey: ((item: any) => RepeaterKey) | undefined
  itemToStringLabel: ((item: any, index: number) => string) | undefined
  name: string | undefined
  min: number
  max: number | undefined
  canMove: RepeaterCanMove | undefined
  orientation: RepeaterOrientation
  direction: TextDirection
  dragActivator: RepeaterDragActivator
  disabled: boolean
  readOnly: boolean
  labels: Partial<RepeaterLabels> | undefined
  /** Reports the value and writes it; `false` when it was canceled. */
  setValue(value: unknown[], details: RepeaterChangeEventDetails): boolean
  setRemoval(removal: RepeaterRemoval | null): void
  batch(fn: () => void): void
}

/** What asks for a change: a press moves the focus to the row, an action leaves it. */
export interface RepeaterChangeSource {
  event?: Event | undefined
  trigger?: Element | undefined
}

/** A change that was asked for; a controlled value can take it later, or never. */
interface Request {
  kind: 'added' | 'removed' | 'undone'
  item: unknown
  key: unknown
  index: number
  /** Whether the row, or for a removal the one next to it, gets the focus. */
  focus: boolean
  announce: boolean
  /** What had the focus: the user who moved it since keeps it. */
  from: Element | null
}

/** The rows as their fields are named; a row that left and came back has another `id`. */
interface NamedRows {
  name: string | undefined
  keys: readonly unknown[]
  ids: readonly object[]
}

interface FocusedPart {
  element: HTMLElement
  key: unknown
}

const NO_KEY = Symbol('no key')
const LONG_PRESS_DELAY = 250
const STARTING_STYLE = 'data-starting-style'

// Shared by every Repeater, so a row does not give the focus to a button of a nested one either.
const ownButtons = new WeakSet<Element>()
const isOwnButton = (element: Element) => ownButtons.has(element)

const sameKeys = (a: readonly unknown[], b: readonly unknown[]) =>
  a.length === b.length && a.every((key, index) => Object.is(key, b[index]))

function isGroupChecked(radio: HTMLInputElement) {
  if (!radio.name) return false
  const scope = radio.form ?? (radio.getRootNode() as Document | ShadowRoot | Element)
  return Array.from(scope.querySelectorAll<HTMLInputElement>('input[type="radio"]')).some(
    (each) => each.checked && each.name === radio.name && each.form === radio.form,
  )
}

/**
 * Owns a Repeater's behaviour: rows are added, removed and brought back here and moved by a
 * `SortableListController`; focus after a change, the messages, the checked radios and the Form's
 * errors through a change of the rows' names, and the removed row while it can be undone. An
 * adapter renders the parts and calls `afterRender` after every render.
 */
export class RepeaterController {
  readonly sortable: SortableListController
  private readonly items = new Map<HTMLElement, () => unknown>()
  private readonly undoButtons = new Set<HTMLElement>()
  private readonly warned = new Set<string>()
  private readonly formReset = new FormReset(() => {
    this.noteRadios()
    this.drop()
  })
  private readonly formRows: FormRows = {
    follow: () => {
      const { name, ids } = this.rows
      return {
        prefix: name ?? '',
        getRename: () => getRepeaterRename(name, ids, this.rows.ids),
      }
    },
  }
  private readonly statusTimeout = new Timeout()
  private readonly checkTimeout = new Timeout()
  private readonly settleFrame = new Frame()
  private root: HTMLElement | null = null
  private addButton: HTMLElement | null = null
  private form: HTMLFormElement | null = null
  private untrack: (() => void) | undefined
  private mounted = false
  private renderedKeys: readonly unknown[] | null = null
  private rows: NamedRows = { name: undefined, keys: [], ids: [] }
  private request: Request | null = null
  private focused: FocusedPart | null = null
  private radios: HTMLInputElement[] = []
  private settling = false
  private checked = false
  private removalApplied = false
  private held: { element: HTMLElement; key: unknown; release: (restore: boolean) => void } | null =
    null

  constructor(private readonly getParams: () => RepeaterControllerParams) {
    this.sortable = new SortableListController(() => {
      const params = this.getParams()
      return {
        value: params.value,
        defaultValue: params.defaultValue,
        comparer: (a, b) => Object.is(this.keyOf(a), this.keyOf(b)),
        itemToStringLabel: (item) => this.getLabel(item),
        canMove: params.canMove,
        orientation: params.orientation,
        direction: params.direction,
        dragActivator: params.dragActivator,
        longPressDelay: LONG_PRESS_DELAY,
        disabled: params.disabled,
        readOnly: params.readOnly,
        labels: params.labels,
        form: undefined,
        checks: false,
        setValue: (value, details) => {
          this.getParams().batch(() => {
            if (this.commit(value, details)) this.drop()
          })
        },
      }
    })
  }

  mount(root: HTMLElement) {
    this.root = root
    this.mounted = true
    this.sortable.mount(root)
    this.nameRows()
    this.attachForm()
    this.scheduleCheck()
  }

  dispose() {
    this.mounted = false
    this.sortable.dispose()
    this.formReset.dispose()
    this.untrack?.()
    this.form = null
    this.statusTimeout.clear()
    this.checkTimeout.clear()
    this.settleFrame.cancel()
    this.settling = false
    this.held?.release(true)
    this.held = null
    this.request = null
    this.focused = null
    this.renderedKeys = null
  }

  /** Called by the adapter after every render of the rows, with the value it rendered. */
  afterRender(value: readonly unknown[]) {
    const params = this.getParams()
    if (this.mounted) this.attachForm()
    this.sortable.afterRender(value)
    const keys = getRepeaterKeys(value, params.getItemKey)
    const previous = this.renderedKeys
    this.renderedKeys = keys
    this.syncRemoval(keys)
    if (this.rows.name !== params.name || !sameKeys(this.rows.keys, keys)) {
      moveFormRows(this.form, () => this.nameRows(keys))
    }
    if (previous && !sameKeys(previous, keys)) {
      this.restoreRadios()
      this.settle()
      if (!this.isAnswered(this.request?.focus)) this.recoverFocus(previous, keys)
      this.answer(false)
      queueMicrotask(() => {
        this.restoreRadios()
        this.answer(false)
      })
    } else if (!this.settling) {
      this.noteRadios()
    }
    this.scheduleCheck()
  }

  // Registration

  setStatusElement(element: HTMLElement | null) {
    this.sortable.setStatusElement(element)
  }

  registerItem(element: HTMLElement, getItem: () => unknown) {
    this.items.set(element, getItem)
    const stop = this.sortable.registerItem(element, getItem(), () => false)
    const isNew = this.renderedKeys && !this.renderedKeys.includes(this.keyOf(getItem()))
    let frame: number | undefined
    const view = ownerWindow(element)
    if (isNew) {
      element.setAttribute(STARTING_STYLE, '')
      frame = view.requestAnimationFrame(() => element.removeAttribute(STARTING_STYLE))
    }
    return () => {
      if (frame !== undefined) view.cancelAnimationFrame(frame)
      element.removeAttribute(STARTING_STYLE)
      stop()
      this.items.delete(element)
    }
  }

  registerHandle(element: HTMLElement, item: unknown, getNamed: () => boolean) {
    ownButtons.add(element)
    return this.sortable.registerHandle(element, item, getNamed)
  }

  registerMoveButton(element: HTMLElement, item: unknown, to: RepeaterMoveTarget) {
    ownButtons.add(element)
    return this.sortable.registerMoveButton(element, item, to)
  }

  registerRemove(element: HTMLElement) {
    ownButtons.add(element)
  }

  registerAdd(element: HTMLElement) {
    this.addButton = element
    return () => {
      if (this.addButton === element) this.addButton = null
    }
  }

  registerUndo(element: HTMLElement) {
    this.undoButtons.add(element)
    return () => {
      this.undoButtons.delete(element)
      if (this.focused?.element !== element) return
      queueMicrotask(() => {
        // A renderer can take the button away before it renders the row, which then takes the focus.
        const { value, getItemKey } = this.getParams()
        const isAnswered = this.isAnswered(this.request?.focus, getRepeaterKeys(value, getItemKey))
        if (this.mounted && !isAnswered && this.isFocusLost()) this.focusRemoval([], 0)
      })
    }
  }

  // Changes

  add(item?: unknown, index?: number, source?: RepeaterChangeSource): boolean {
    const { value, max, createItem, disabled, readOnly } = this.getParams()
    if (disabled || readOnly || isRepeaterAtMax(value.length, max)) return false
    const added = item === undefined ? createItem?.() : item
    if (added === undefined) {
      if (process.env.NODE_ENV !== 'production') {
        this.warnOnce('create', REPEATER_CREATE_ITEM_WARNING)
      }
      return false
    }
    const next = addRepeaterItem(value, added, index)
    const reason = source ? REASONS.triggerPress : REASONS.imperativeAction
    return this.change(
      next.value,
      reason,
      source,
      { item: added, from: -1, to: next.index },
      () => {
        this.drop()
        // A screen reader reads the row that takes the focus.
        this.ask('added', added, next.index, source !== undefined, source === undefined)
      },
    )
  }

  remove(key: unknown, source?: RepeaterChangeSource): boolean {
    const { value, min, getItemKey, disabled, readOnly, setRemoval } = this.getParams()
    const next = removeRepeaterItem(value, key, getItemKey)
    if (!next || disabled || readOnly || isRepeaterAtMin(value.length, min)) return false
    const { item, index } = next
    const row = this.findItem(key)
    const hadFocus = row !== null && contains(row, activeElement(ownerDocument(row)))
    const reason = source ? REASONS.itemRemovePress : REASONS.imperativeAction
    return this.change(next.value, reason, source, { item, from: index, to: -1 }, () => {
      this.removalApplied = false
      setRemoval({ item, key, index, rest: getRepeaterKeys(next.value, getItemKey) })
      this.ask('removed', item, index, source !== undefined || hadFocus)
    })
  }

  move(key: unknown, to: number): boolean {
    const { value, getItemKey } = this.getParams()
    const index = getRepeaterIndex(value, key, getItemKey)
    return index !== -1 && this.sortable.move(value[index], to)
  }

  undo(source?: RepeaterChangeSource): boolean {
    const { value, max, removal, getItemKey, disabled, readOnly } = this.getParams()
    if (
      disabled ||
      readOnly ||
      !isRepeaterRemovalActive(removal, value, getItemKey) ||
      isRepeaterAtMax(value.length, max)
    ) {
      return false
    }
    const { item } = removal
    const next = addRepeaterItem(value, item, removal.index)
    const reason = source ? REASONS.undoPress : REASONS.imperativeAction
    return this.change(next.value, reason, source, { item, from: -1, to: next.index }, () => {
      this.ask('undone', item, next.index, source !== undefined)
    })
  }

  private change(
    value: unknown[],
    reason: RepeaterChangeEventReason,
    source: RepeaterChangeSource | undefined,
    details: RepeaterChangeDetails,
    done: () => void,
  ) {
    let changed = false
    this.getParams().batch(() => {
      changed = this.commit(
        value,
        createChangeEventDetails(
          reason,
          source?.event,
          source?.trigger,
          details,
        ) as RepeaterChangeEventDetails,
      )
      if (changed) done()
    })
    return changed
  }

  private commit(value: unknown[], details: RepeaterChangeEventDetails) {
    this.noteRadios()
    if (!this.getParams().setValue(value, details)) return false
    this.statusTimeout.clear()
    this.request = null
    this.settle()
    return true
  }

  // What was asked for

  private ask(
    kind: Request['kind'],
    item: unknown,
    index: number,
    focus: boolean,
    announce = true,
  ) {
    const from = this.root && activeElement(ownerDocument(this.root))
    this.request = { kind, item, key: this.keyOf(item), index, focus, announce, from }
  }

  /** Whether the rendered rows, or those of `keys`, are those of the request. */
  private isAnswered(applies = true, keys = this.renderedKeys) {
    const { request } = this
    return (
      applies && !!request && !!keys && keys.includes(request.key) !== (request.kind === 'removed')
    )
  }

  /** Whether a row has its controls, those that were disabled while it was removed enabled again. */
  private isReady(row: HTMLElement) {
    return !row.querySelector(':disabled') && getFirstControl(row, isOwnButton) !== null
  }

  /** `final` is a frame after the rows changed: a row that is not ready then stays as it is. */
  private answer(final: boolean) {
    if (!this.isAnswered()) return
    const request = this.request!
    const keys = this.renderedKeys!
    if (request.announce) this.announceLater(request, keys)
    request.announce = false
    const active = activeElement(ownerDocument(this.root))
    const target = request.kind === 'removed' ? null : this.findItem(request.key)
    if (!request.focus || (active !== request.from && !this.isFocusLost())) {
      this.request = null
    } else if (request.kind === 'removed') {
      this.request = null
      this.focusRemoval(keys, request.index)
    } else if (target && (final || this.isReady(target))) {
      this.request = null
      focusFirstControl(target, isOwnButton)
    }
  }

  // The removed row

  /** Gives up the row that could be brought back; it leaves the page. */
  drop = () => {
    const { removal, setRemoval } = this.getParams()
    if (removal) setRemoval(null)
  }

  /**
   * A controlled value can take a removal or an undo later than it was asked, or never: the row is
   * kept until the value answered, and dropped once the value has other rows than the removal left.
   */
  private syncRemoval(keys: readonly unknown[]) {
    const { removal } = this.getParams()
    const active = removal !== null && !keys.includes(removal.key)
    if (removal) {
      if (!active) {
        if (this.removalApplied) this.drop()
      } else if (sameKeys(removal.rest, keys)) {
        this.removalApplied = true
      } else {
        this.drop()
      }
    }
    const element = active ? this.findItem(removal.key) : null
    if (this.held && this.held.element !== element) {
      this.held.release(keys.includes(this.held.key))
      this.held = null
    }
    if (element && !this.held) {
      this.held = { element, key: removal!.key, release: holdControls(element) }
    }
  }

  // Focus

  focusChanged(focused: boolean, event: FocusEvent) {
    const element = getTarget(event) as HTMLElement
    if (focused) {
      this.focused = { element, key: this.findKey(element) }
      return
    }
    // A renderer that takes the element away ends here too, and calls `afterRender` before this runs.
    queueMicrotask(() => {
      if (
        this.focused?.element === element &&
        element.isConnected &&
        activeElement(ownerDocument(element)) !== element
      ) {
        this.focused = null
      }
    })
  }

  private isFocusLost() {
    const doc = ownerDocument(this.root)
    const active = activeElement(doc)
    return !active || active === doc.body || active === doc.documentElement
  }

  /** Focus that the change took from an element that stayed goes back, from a row that left to a row. */
  private recoverFocus(previous: readonly unknown[], keys: readonly unknown[]) {
    const focused = this.focused
    if (!focused || !this.isFocusLost()) return
    const { element, key } = focused
    if (element.isConnected && isFocusable(element)) {
      element.focus({ preventScroll: true })
      return
    }
    this.focused = null
    const index = previous.indexOf(key)
    if (index !== -1 && !keys.includes(key)) this.focusRemoval(keys, index)
  }

  private focusRemoval(keys: readonly unknown[], index: number) {
    return focusAfterRemoval({
      entries: keys.map((key) => this.findItem(key)),
      index,
      add: this.addButton,
      container: this.root,
      skip: isOwnButton,
    })
  }

  private settle() {
    this.settling = true
    this.settleFrame.request(() => {
      this.settling = false
      this.restoreRadios()
      this.noteRadios()
      this.answer(true)
    })
  }

  // Radios

  /** Called when a radio changes and before the rows do. */
  noteRadios = () => {
    this.radios = this.root
      ? Array.from(this.root.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked'))
      : []
  }

  /** Two rows that swap their names share one for a moment, and the browser unchecks one's radio. */
  private restoreRadios() {
    // The reset that waits may have cleared the choices noted before it.
    if (this.formReset.waiting) return
    for (const radio of this.radios) {
      if (radio.isConnected && !radio.checked && !isGroupChecked(radio)) radio.checked = true
    }
  }

  // The form

  private attachForm() {
    const form = closest(this.root, 'form')
    this.formReset.watch(form)
    if (form === this.form) return
    this.untrack?.()
    this.form = form
    if (!form) return
    const stop = trackFormRows(form, this.formRows)
    form.addEventListener('submit', this.drop)
    this.untrack = () => {
      this.untrack = undefined
      stop()
      form.removeEventListener('submit', this.drop)
    }
  }

  private nameRows(keys = getRepeaterKeys(this.getParams().value, this.getParams().getItemKey)) {
    const { keys: before, ids } = this.rows
    this.rows = {
      name: this.getParams().name,
      keys,
      ids: keys.map((key) => ids[before.indexOf(key)] ?? {}),
    }
  }

  // Texts

  private getLabel(item: unknown) {
    const { value, getItemKey, itemToStringLabel } = this.getParams()
    const index = getRepeaterIndex(value, this.keyOf(item), getItemKey)
    return getRepeaterItemLabel(item, index, itemToStringLabel)
  }

  private announceLater({ kind, item, key, index }: Request, keys: readonly unknown[]) {
    const at = kind === 'removed' ? index : keys.indexOf(key)
    const name = getRepeaterItemLabel(item, at, this.getParams().itemToStringLabel)
    this.statusTimeout.start(REPEATER_STATUS_DELAY, () => {
      this.sortable.announce(
        getRepeaterAnnouncement(kind, getRepeaterLabels(this.getParams().labels), {
          name,
          position: at + 1,
          count: keys.length,
          undo: this.undoButtons.size > 0,
        }),
      )
    })
  }

  // Lookups

  private keyOf(item: unknown) {
    return getRepeaterKey(item, this.getParams().getItemKey)
  }

  private findItem(key: unknown): HTMLElement | null {
    for (const [element, getItem] of this.items) {
      if (element.isConnected && Object.is(this.keyOf(getItem()), key)) return element
    }
    return null
  }

  private findKey(target: Element): unknown {
    for (const [element, getItem] of this.items) {
      if (contains(element, target)) return this.keyOf(getItem())
    }
    return NO_KEY
  }

  // Development warnings

  warnPartOutsideItem(part: 'Remove' | 'Handle' | 'MoveButton') {
    this.warnOnce(part, getRepeaterOutsideItemWarning(part))
  }

  private scheduleCheck() {
    if (process.env.NODE_ENV === 'production' || !this.mounted) return
    this.checkTimeout.start(0, () => {
      const { value, min, getItemKey } = this.getParams()
      // Not in `mount`: a web element gets its value by property after it upgraded.
      if (!this.checked && value.length < min) warn(getRepeaterMinWarning(value.length, min))
      this.checked = true
      for (const message of getRepeaterValueWarnings(value, getItemKey)) {
        this.warnOnce(message, message)
      }
    })
  }

  private warnOnce(key: string, message: string) {
    if (process.env.NODE_ENV === 'production' || this.warned.has(key)) return
    this.warned.add(key)
    warn(message)
  }
}

type ActionsRef =
  | ((actions: RepeaterActions<any> | null) => void)
  | { current: RepeaterActions<any> | null }
  | null
  | undefined

const EMPTY: readonly unknown[] = []

const REASON_LIST = [
  REASONS.triggerPress,
  REASONS.itemRemovePress,
  REASONS.undoPress,
  REASONS.drag,
  REASONS.keyboard,
  REASONS.pointer,
  REASONS.imperativeAction,
  REASONS.none,
] as const

const repeaterOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<
    readonly unknown[],
    RepeaterChangeEventReason,
    RepeaterChangeDetails
  >({
    controlled: true,
    default: EMPTY,
    reasons: REASON_LIST,
    doc: 'The items, one for each row, in order. They give the rows their keys and their initial\ncontent; what is typed in a row stays in its fields.',
  }),
  createItem: /* @__PURE__ */ opt.callback<() => unknown>({
    doc: 'Returns the item of a new row, with a key no other item has. Runs when Add is pressed, never\non the server.',
  }),
  getItemKey: /* @__PURE__ */ opt.callback<(item: any) => RepeaterKey>({
    doc: 'Returns the key of an item, which must not change while its row is edited. By default the item\nitself when it is a string or a number, else its `id`.',
  }),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any, index: number) => string>({
    doc: 'Converts an item to the text its row is called in the names of its buttons and in the\nannouncements. By default `item 1`, `item 2` and so on.',
  }),
  name: /* @__PURE__ */ opt.string({
    doc: "What the names of the rows' fields start with: with `lines`, a row's `name('price')` is\n`lines.0.price`.",
  }),
  min: /* @__PURE__ */ opt.number({
    default: 0,
    doc: 'The number of rows below which none can be removed.',
  }),
  max: /* @__PURE__ */ opt.number({
    doc: 'The number of rows from which none can be added.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to add, remove and move rows.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['vertical', 'horizontal', 'grid'] as const, {
    default: 'vertical',
    doc: 'The layout the keys and the drag follow.',
  }),
  canMove: /* @__PURE__ */ opt.callback<RepeaterCanMove>({
    doc: 'Whether a row may be moved to a place.',
  }),
  dragActivator: /* @__PURE__ */ opt.enum(['handle', 'item'] as const, {
    default: 'handle',
    doc: 'What a pointer drag starts from: the Handle only, or anywhere on an Item but its controls.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<RepeaterLabels> | undefined>({
    doc: 'The texts of the names, the descriptions and the announcements. An empty text turns one off.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<ActionsRef>({
    doc: 'A ref to imperative actions: `add`, `remove`, `move` and `undo`.',
  }),
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { default: 'ltr', internal: true }),
  parentDisabled: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
})

export type RepeaterOptions = ResolvedOptions<typeof repeaterOptions> & {
  readonly defaultValue?: readonly unknown[] | undefined
}

export interface RepeaterView {
  readonly value: readonly unknown[]
  readonly removal: RepeaterRemoval | null
  /** The drag's snapshot; `null` until the Root is bound. */
  readonly snapshot: SortableListSnapshot | null
  readonly box: { rows: readonly RepeaterRow[] | undefined }
}

export interface RepeaterApi {
  readonly controller: RepeaterController
  /** Mounts the controller on the Root's element and assigns `actionsRef`; returns the undo. */
  attachRoot(element: Element): () => void
  /** Called by the renderer after every commit of the rows. */
  afterRender(): void
}

/** The rows the List renders, the same array and rows while they are the same. */
export function selectRepeaterRows(
  state: RepeaterView,
  options: RepeaterOptions,
): readonly RepeaterRow[] {
  const { value, removal, box } = state
  const { getItemKey, name } = options
  return (box.rows = getRepeaterRows({ value, removal, name, getItemKey, previous: box.rows }))
}

/** Whether an Item is a removed row: its Item disables the fields inside it, as a Fieldset does. */
export const isRepeaterItemRemoved = (
  state: RepeaterView,
  options: RepeaterOptions,
  item: unknown,
) =>
  isRepeaterRemovalActive(state.removal, state.value, options.getItemKey) &&
  Object.is(state.removal.key, getRepeaterKey(item, options.getItemKey))

const flag = (value: unknown) => (value ? '' : undefined)
const labelsOf = (options: RepeaterOptions) => getRepeaterLabels(options.labels)
const isDisabled = (options: RepeaterOptions) => options.disabled || options.parentDisabled
const isLocked = (options: RepeaterOptions) => isDisabled(options) || options.readOnly
const atMin = (state: RepeaterView, options: RepeaterOptions) =>
  isRepeaterAtMin(state.value.length, options.min)
const atMax = (state: RepeaterView, options: RepeaterOptions) =>
  isRepeaterAtMax(state.value.length, options.max)
const canUndo = (state: RepeaterView, options: RepeaterOptions) =>
  isRepeaterRemovalActive(state.removal, state.value, options.getItemKey)
const isSorting = (state: RepeaterView) => Boolean(state.snapshot?.sorting)

const indexOf = (state: RepeaterView, options: RepeaterOptions, item: unknown) =>
  isRepeaterItemRemoved(state, options, item)
    ? state.removal!.index
    : getRepeaterIndex(state.value, getRepeaterKey(item, options.getItemKey), options.getItemKey)

const nameOf = (state: RepeaterView, options: RepeaterOptions, item: unknown) =>
  getRepeaterItemLabel(item, indexOf(state, options, item), options.itemToStringLabel)

function movingOf(state: RepeaterView, options: RepeaterOptions, props: InItemProps) {
  const { snapshot } = state
  const { getItemKey } = options
  const moving = Boolean(
    props.inItem &&
    snapshot?.sorting &&
    Object.is(
      getRepeaterKey(snapshot.movingValue, getItemKey),
      getRepeaterKey(props.item, getItemKey),
    ),
  )
  return { moving, grabbed: moving && Boolean(snapshot?.grabbed) }
}

/** The instructions of the Handles; `''` turns them off. */
export const getRepeaterInstructions = (options: RepeaterOptions) => labelsOf(options).instructions

const limitText = (kind: 'atMin' | 'atMax', options: RepeaterOptions) =>
  getRepeaterLimitText(kind, labelsOf(options), options)

interface InItemProps {
  item?: unknown
  inItem?: boolean | undefined
}

interface ButtonProps extends InItemProps {
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
  focusableWhenDisabled?: boolean | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

const isHandleInert = (_: RepeaterView, options: RepeaterOptions, props: InItemProps) =>
  !props.inItem || isLocked(options)

const isAddOff = (state: RepeaterView, options: RepeaterOptions) =>
  isDisabled(options) || atMax(state, options)

const isRemoveOff = (state: RepeaterView, options: RepeaterOptions, props: ButtonProps) =>
  !props.inItem || Boolean(props.disabled) || isDisabled(options) || atMin(state, options)

function moveApplies(
  state: RepeaterView,
  options: RepeaterOptions,
  props: InItemProps & { to: RepeaterMoveTarget },
) {
  if (!props.inItem || isDisabled(options)) return false
  const from = getRepeaterIndex(
    state.value,
    getRepeaterKey(props.item, options.getItemKey),
    options.getItemKey,
  )
  return (
    getSortableListMoveButtonTarget({
      value: state.value,
      item: state.value[from],
      from,
      to: props.to,
      canMove: options.canMove,
    }) !== null
  )
}

const setRef = (target: ActionsRef, value: RepeaterActions<any> | null) => {
  if (typeof target === 'function') target(value)
  else if (target) target.current = value
}

function createApi(context: Context<any, any>): RepeaterApi {
  const { instance } = context
  const state = context.state as RepeaterView
  const options = context.options as RepeaterOptions
  let initial: readonly unknown[] | undefined
  const controller = new RepeaterController(() => {
    initial ??= state.value
    return {
      value: state.value,
      defaultValue: options.defaultValue ?? initial,
      removal: state.removal,
      createItem: options.createItem,
      getItemKey: options.getItemKey,
      itemToStringLabel: options.itemToStringLabel,
      name: options.name,
      min: options.min,
      max: options.max,
      canMove: options.canMove,
      orientation: options.orientation,
      direction: options.direction,
      dragActivator: options.dragActivator,
      disabled: isDisabled(options),
      readOnly: options.readOnly,
      labels: options.labels,
      setValue: (value, details) =>
        (context.change as (key: string, value: unknown, init: object) => boolean)('value', value, {
          reason: details.reason,
          event: details.event,
          shared: details,
        }),
      setRemoval: (removal) => context.set('removal', removal),
      batch: (fn) => instance.batch(fn),
    }
  })
  const actions: RepeaterActions<any> = {
    add: (item, index) => controller.add(item, index),
    remove: (key) => controller.remove(key),
    move: (key, to) => controller.move(key, to),
    undo: () => controller.undo(),
  }
  return {
    controller,
    attachRoot(element) {
      const { sortable } = controller
      const read = () => context.set('snapshot', sortable.getSnapshot())
      const stop = sortable.subscribe(read)
      controller.mount(element as HTMLElement)
      read()
      let current = options.actionsRef
      setRef(current, actions)
      const stopRef = instance.watch((tracker) => {
        const next = instance.view(tracker).options.actionsRef as ActionsRef
        if (next === current) return
        setRef(current, null)
        current = next
        setRef(current, actions)
      })
      return () => {
        stopRef()
        stop()
        controller.dispose()
        setRef(current, null)
      }
    },
    afterRender: () => controller.afterRender(state.value),
  }
}

const apis = new WeakMap<AnyInstance, RepeaterApi>()
const controllerOf = (part: { api: unknown }) => (part.api as RepeaterApi).controller

const STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

const HANDLE_ATTRS = /* @__PURE__ */ (() => {
  const props = getSortableListHandleAriaProps({
    grabbed: false,
    label: undefined,
    describedBy: undefined,
  })
  return {
    keyshortcuts: String(props['aria-keyshortcuts']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

const nativeProp = () => ({
  nativeButton: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
  }),
})

const inItemProps = () => ({
  key: /* @__PURE__ */ opt.value<string>({ internal: true }),
  item: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
  inItem: /* @__PURE__ */ opt.boolean({ internal: true }),
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
})

const isNative = (_: unknown, props: ButtonProps) => props.nativeButton ?? true
const staysFocusable = (_: unknown, props: ButtonProps) => props.focusableWhenDisabled ?? true

const held = <T extends object>(state: T, off: boolean) =>
  Object.assign(state, { [HELD]: off }) as T

/** The author's name of a button, else the one `label` makes while it is in an Item. */
const ariaLabel = (props: ButtonProps, label: () => string) =>
  props['aria-label'] ??
  (props['aria-labelledby'] || !props.inItem ? undefined : label() || undefined)

const register = (
  part: { props: object; watchProps?(fn: () => void): () => void },
  key: () => unknown,
  bind: () => () => void,
) => {
  let last = key()
  let stop = bind()
  const stopProps = part.watchProps?.(() => {
    const next = key()
    if (Object.is(next, last)) return
    last = next
    stop()
    stop = bind()
  })
  return () => {
    stopProps?.()
    stop()
  }
}

type AnyPart = { el: Element; api: unknown; state: any; options: any; props: object }

const handleProps = (part: AnyPart) => {
  const props = part.props as InItemProps
  return props.inItem
    ? controllerOf(part).sortable.getHandleProps(props.item, {
        disabled: isHandleInert(part.state, part.options, props),
      })
    : undefined
}

/**
 * Repeater as a primitive: the rows of a form's list. The value holds one item for each row, which
 * gives the row its key; the renderer's List renders `selectRepeaterRows`, a removed row included,
 * hidden and inert until its removal can no longer be undone. The Root renders the instructions,
 * the two limit texts and the status region as its last children, and the renderer calls
 * `afterRender()` after every commit of the rows.
 */
export const repeaterPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'repeater',
  options: repeaterOptions,
  uses: [
    /* @__PURE__ */ pressable({
      slot: 'add',
      disabled: (state: RepeaterView, options: RepeaterOptions) =>
        isAddOff(state, options) || options.readOnly,
      native: isNative,
      focusableWhenDisabled: () => true,
    }),
    /* @__PURE__ */ pressable({
      slot: 'remove',
      disabled: (state: RepeaterView, options: RepeaterOptions, props: ButtonProps) =>
        isRemoveOff(state, options, props) || options.readOnly,
      native: isNative,
      focusableWhenDisabled: () => true,
    }),
    /* @__PURE__ */ pressable({
      slot: 'undo',
      disabled: (_: unknown, options: RepeaterOptions) => isLocked(options),
      native: isNative,
      focusableWhenDisabled: () => true,
    }),
    /* @__PURE__ */ pressable({
      slot: 'handle',
      disabled: isHandleInert,
      native: isNative,
      focusableWhenDisabled: staysFocusable,
    }),
    /* @__PURE__ */ pressable({
      slot: 'moveButton',
      disabled: (state: RepeaterView, options: RepeaterOptions, props: any) =>
        !moveApplies(state, options, props) || options.readOnly,
      native: isNative,
      focusableWhenDisabled: staysFocusable,
    }),
  ],
  state: () => ({
    removal: null as RepeaterRemoval | null,
    snapshot: null as SortableListSnapshot | null,
    box: { rows: undefined } as RepeaterView['box'],
  }),
  api: (context): RepeaterApi => {
    // An instance that is destroyed and kept again builds its api again, while parts hold the first.
    let api = apis.get(context.instance)
    if (!api) apis.set(context.instance, (api = createApi(context as never)))
    return api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-orientation': (_, options) => options.orientation,
        'data-disabled': (_, options) => flag(isDisabled(options)),
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-empty': (state) => flag(state.value.length === 0),
        'data-sorting': (state) => flag(isSorting(state)),
        'data-at-min': (state, options) => flag(atMin(state, options)),
        'data-at-max': (state, options) => flag(atMax(state, options)),
      },
      on: {
        focusin: (event, part) => controllerOf(part).focusChanged(true, event),
        focusout: (event, part) => controllerOf(part).focusChanged(false, event),
        change: (_, part) => controllerOf(part).noteRadios(),
      },
      bind: (el, part) => (part.api as RepeaterApi).attachRoot(el),
      state: (state, options) => ({
        orientation: options.orientation,
        disabled: isDisabled(options),
        readOnly: options.readOnly,
        empty: state.value.length === 0,
        sorting: isSorting(state),
        atMin: atMin(state, options),
        atMax: atMax(state, options),
      }),
    }),
    list: slot({
      attrs: {
        role: 'list',
        'data-orientation': (_, options) => options.orientation,
        'data-disabled': (_, options) => flag(isDisabled(options)),
        'data-empty': (state) => flag(state.value.length === 0),
        'data-sorting': (state) => flag(isSorting(state)),
      },
      on: {
        mousedown: (event, part) =>
          controllerOf(part).sortable.getListProps().onMouseDown(eventAt(event, part.el)),
        click: (event, part) =>
          controllerOf(part).sortable.getListProps().onClick(eventAt(event, part.el)),
      },
      bind: (el, part) => controllerOf(part).sortable.registerList(el as HTMLElement),
      state: (state, options) => ({
        orientation: options.orientation,
        disabled: isDisabled(options),
        empty: state.value.length === 0,
        sorting: isSorting(state),
      }),
    }),
    item: slot({
      props: {
        key: /* @__PURE__ */ opt.value<string>({ internal: true }),
        value: /* @__PURE__ */ opt.value<unknown>({
          doc: "The item this row is for: the `item` of a row the List's function gets.",
        }),
      },
      attrs: {
        role: 'listitem',
        hidden: (state, options, props) => flag(isRepeaterItemRemoved(state, options, props.value)),
        inert: (state, options, props) => flag(isRepeaterItemRemoved(state, options, props.value)),
        'data-index': (state, options, props) => String(indexOf(state, options, props.value)),
        'data-disabled': (_, options) => flag(isDisabled(options)),
        'data-removed': (state, options, props) =>
          flag(isRepeaterItemRemoved(state, options, props.value)),
        'data-dragging': (state, options, props) =>
          flag(movingOf(state, options, { item: props.value, inItem: true }).moving),
        'data-grabbed': (state, options, props) =>
          flag(movingOf(state, options, { item: props.value, inItem: true }).grabbed),
      },
      on: {
        pointerdown: (event, part) =>
          controllerOf(part)
            .sortable.getItemProps((part.props as { value?: unknown }).value, {
              disabled: isDisabled(part.options),
            })
            .onPointerDown(eventAt(event, part.el)),
      },
      bind: (el, part) => {
        const item = () => (part.props as { value?: unknown }).value
        return register(
          part,
          () => getRepeaterKey(item(), part.options.getItemKey),
          () => controllerOf(part).registerItem(el as HTMLElement, item),
        )
      },
      state: (state, options, props) => {
        const { moving, grabbed } = movingOf(state, options, { item: props.value, inItem: true })
        return {
          index: indexOf(state, options, props.value),
          disabled: isDisabled(options),
          dragging: moving,
          grabbed,
          removed: isRepeaterItemRemoved(state, options, props.value),
        }
      },
    }),
    add: slot({
      props: nativeProp(),
      attrs: {
        'aria-describedby': /* @__PURE__ */ ref(
          'atMax',
          undefined,
          (state: RepeaterView, options: RepeaterOptions) => atMax(state, options),
        ),
        'data-disabled': (state, options) => flag(isAddOff(state, options)),
      },
      press: (part, event) => {
        controllerOf(part).add(undefined, undefined, { event, trigger: part.el })
      },
      bind: (el, part) => controllerOf(part).registerAdd(el as HTMLElement),
      state: (state, options) => {
        const off = isAddOff(state, options)
        return held({ disabled: off }, off || options.readOnly)
      },
    }),
    remove: slot({
      props: {
        ...inItemProps(),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the row cannot be removed.',
        }),
        ...nativeProp(),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          ariaLabel(props, () =>
            getRepeaterRemoveLabel(labelsOf(options), nameOf(state, options, props.item)),
          ),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-describedby': /* @__PURE__ */ ref(
          'atMin',
          undefined,
          (state: RepeaterView, options: RepeaterOptions) => atMin(state, options),
        ),
        'data-disabled': (state, options, props) => flag(isRemoveOff(state, options, props)),
      },
      press: (part, event) => {
        const props = part.props as ButtonProps
        if (!props.inItem || props.disabled) return
        controllerOf(part).remove(getRepeaterKey(props.item, part.options.getItemKey), {
          event,
          trigger: part.el,
        })
      },
      bind: (el, part) => {
        controllerOf(part).registerRemove(el as HTMLElement)
        if (!(part.props as InItemProps).inItem) controllerOf(part).warnPartOutsideItem('Remove')
      },
      state: (state, options, props) => {
        const off = isRemoveOff(state, options, props)
        return held({ disabled: off }, off || options.readOnly)
      },
    }),
    handle: slot({
      props: {
        ...inItemProps(),
        ...nativeProp(),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the Handle stays focusable while it cannot move its Item.',
        }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          ariaLabel(props, () =>
            getSortableListHandleLabel(labelsOf(options), {
              name: nameOf(state, options, props.item),
              position: indexOf(state, options, props.item) + 1,
              count: state.value.length,
            }),
          ),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-pressed': (state, options, props) => String(movingOf(state, options, props).grabbed),
        'aria-describedby': /* @__PURE__ */ ref('instructions'),
        'aria-keyshortcuts': HANDLE_ATTRS.keyshortcuts,
        'aria-disabled': (state, options, props) =>
          isHandleInert(state, options, props) ? 'true' : undefined,
        style: HANDLE_ATTRS.style,
        'data-disabled': (_, options) => flag(isDisabled(options)),
        'data-dragging': (state, options, props) => flag(movingOf(state, options, props).moving),
        'data-grabbed': (state, options, props) => flag(movingOf(state, options, props).grabbed),
      },
      on: {
        keydown: (event, part) => handleProps(part)?.onKeyDown(eventAt(event, part.el)),
        keyup: (event, part) => handleProps(part)?.onKeyUp(eventAt(event, part.el)),
        click: (event, part) => handleProps(part)?.onClick(eventAt(event, part.el)),
        blur: (event, part) => handleProps(part)?.onBlur(eventAt(event, part.el)),
        pointerdown: (event, part) => handleProps(part)?.onPointerDown(eventAt(event, part.el)),
      },
      bind: (el, part) => {
        const props = () => part.props as ButtonProps
        const controller = controllerOf(part)
        if (!props().inItem) {
          controller.warnPartOutsideItem('Handle')
          return undefined
        }
        return register(
          part,
          () => getRepeaterKey(props().item, part.options.getItemKey),
          () =>
            controller.registerHandle(el as HTMLElement, props().item, () =>
              Boolean(props()['aria-label'] || props()['aria-labelledby']),
            ),
        )
      },
      state: (state, options, props) => {
        const { moving, grabbed } = movingOf(state, options, props)
        return held(
          { disabled: isDisabled(options), dragging: moving, grabbed },
          isHandleInert(state, options, props),
        )
      },
    }),
    moveButton: slot({
      props: {
        to: /* @__PURE__ */ opt.value<RepeaterMoveTarget>({
          required: true,
          doc: 'Where the button moves its Item: one place back or forward, or to the start or the end.',
        }),
        ...inItemProps(),
        ...nativeProp(),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the button stays focusable while its move does not apply.',
        }),
      },
      attrs: {
        'aria-label': (state, options, props) =>
          ariaLabel(props, () =>
            getSortableListMoveLabel(
              props.to,
              options.orientation,
              options.direction,
              labelsOf(options),
              nameOf(state, options, props.item),
            ),
          ),
        'aria-labelledby': (_, __, props) => props['aria-labelledby'],
        'aria-disabled': (state, options, props) =>
          !moveApplies(state, options, props) || options.readOnly ? 'true' : undefined,
        'data-to': (_, __, props) => props.to,
        'data-disabled': (state, options, props) =>
          flag(!moveApplies(state, options, props) && !options.readOnly),
      },
      on: {
        click: (event, part) => {
          const props = part.props as InItemProps & { to: RepeaterMoveTarget }
          if (!props.inItem) return
          controllerOf(part)
            .sortable.getMoveButtonProps(props.item, props.to)
            .onClick(eventAt(event, part.el))
        },
      },
      bind: (el, part) => {
        const props = () => part.props as InItemProps & { to: RepeaterMoveTarget }
        const controller = controllerOf(part)
        if (!props().inItem) {
          controller.warnPartOutsideItem('MoveButton')
          return undefined
        }
        return register(
          part,
          () => `${props().to} ${String(getRepeaterKey(props().item, part.options.getItemKey))}`,
          () => controller.registerMoveButton(el as HTMLElement, props().item, props().to),
        )
      },
      state: (state, options, props) => {
        const applies = moveApplies(state, options, props)
        return held(
          { to: props.to, disabled: !applies && !options.readOnly },
          !applies || options.readOnly,
        )
      },
    }),
    undo: slot({
      props: nativeProp(),
      attrs: { 'data-disabled': (_, options) => flag(isDisabled(options)) },
      present: canUndo,
      instant: true,
      press: (part, event) => {
        controllerOf(part).undo({ event, trigger: part.el })
      },
      bind: (el, part) => controllerOf(part).registerUndo(el as HTMLElement),
      state: (_, options) => held({ disabled: isDisabled(options) }, isLocked(options)),
    }),
    instructions: slot({
      attrs: { hidden: '' },
      present: (_, options) => Boolean(getRepeaterInstructions(options)),
      instant: true,
      state: (_, options) => ({ text: getRepeaterInstructions(options) }),
    }),
    atMin: slot({
      attrs: { hidden: '' },
      present: (state, options) => atMin(state, options) && Boolean(limitText('atMin', options)),
      instant: true,
      state: (_, options) => ({ text: limitText('atMin', options) }),
    }),
    atMax: slot({
      attrs: { hidden: '' },
      present: (state, options) => atMax(state, options) && Boolean(limitText('atMax', options)),
      instant: true,
      state: (_, options) => ({ text: limitText('atMax', options) }),
    }),
    status: slot({
      attrs: STATUS_ATTRS,
      bind: (el, part) => {
        const controller = controllerOf(part)
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const repeaterTags = {
  root: 'div',
  list: 'ul',
  item: 'li',
  add: 'button',
  remove: 'button',
  undo: 'button',
  handle: 'button',
  moveButton: 'button',
  instructions: 'span',
  atMin: 'span',
  atMax: 'span',
  status: 'div',
} as const

const ORIENTATION = { 'data-orientation': 'Indicates the layout of the rows.' }
const DISABLED = { 'data-disabled': 'Present when the button cannot act.' }
const EMPTY_ATTR = { 'data-empty': 'Present when there are no rows.' }
const SORTING = { 'data-sorting': 'Present while a row is picked up or dragged.' }
const MOVING = {
  'data-dragging': 'Present while the row is picked up or dragged.',
  'data-grabbed': 'Present while the row is picked up with the keyboard or a click.',
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const repeaterDocs = {
  component: 'Repeater',
  source: 'packages/ui-dom/src/repeater.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'RepeaterRoot',
      description:
        'Groups the rows of a form that the user adds, removes and moves, and owns their list.\nRenders a `<div>` element.',
      options: true,
      props: {
        defaultValue: {
          description:
            'The items when the component is initially rendered, and what a form reset brings back.',
        },
        onValueChange: {
          description: 'Event handler called when a row is added, removed, brought back or moved.',
        },
        labels: { type: 'Partial<RepeaterLabels>' },
        actionsRef: { type: 'React.RefObject<RepeaterActions | null>' },
      },
      attributes: {
        ...ORIENTATION,
        ...EMPTY_ATTR,
        ...SORTING,
        'data-disabled': 'Present when the repeater is disabled.',
        'data-readonly': 'Present when the repeater is read-only.',
        'data-at-min': 'Present when no row can be removed because of `min`.',
        'data-at-max': 'Present when no row can be added because of `max`.',
      },
    },
    List: {
      slot: 'list',
      export: 'RepeaterList',
      description:
        'The list of the rows. Its children are a function that renders an Item for a row.\nRenders a `<ul>` element.',
      attributes: {
        ...ORIENTATION,
        ...EMPTY_ATTR,
        ...SORTING,
        'data-disabled': 'Present when the repeater is disabled.',
      },
    },
    Item: {
      slot: 'item',
      export: 'RepeaterItem',
      description:
        'One row, with its fields and its buttons. A removed row stays in the page, hidden, while its\nremoval can be undone.\nRenders an `<li>` element.',
      helper: ['data-starting-style'],
      attributes: {
        ...MOVING,
        'data-index': 'The place of the row, from 0.',
        'data-disabled': 'Present when the repeater is disabled.',
        'data-removed': 'Present while the row is removed and can be brought back.',
        'data-starting-style': 'Present when a row that was added begins animating in.',
      },
      cssVariables: {
        '--sortable-item-translate-x': {
          description: 'How far the row is moved on the x axis while rows are sorted.',
          type: 'length',
        },
        '--sortable-item-translate-y': {
          description: 'How far the row is moved on the y axis while rows are sorted.',
          type: 'length',
        },
      },
    },
    Add: {
      slot: 'add',
      export: 'RepeaterAdd',
      description:
        'Adds a row at the end and moves focus to its first field.\nRenders a `<button>` element.',
      attributes: DISABLED,
    },
    Remove: {
      slot: 'remove',
      export: 'RepeaterRemove',
      description:
        'Removes its row and moves focus to the first field of the next one, else of the previous one,\nelse to Add. Renders a `<button>` element.',
      attributes: DISABLED,
    },
    Handle: {
      slot: 'handle',
      export: 'RepeaterHandle',
      description:
        'The button that picks its row up: Space or Enter, a click, or a pointer drag.\nRenders a `<button>` element.',
      attributes: { ...DISABLED, ...MOVING },
    },
    MoveButton: {
      slot: 'moveButton',
      export: 'RepeaterMoveButton',
      description:
        'A button that moves its row one place, or to the start or the end.\nRenders a `<button>` element.',
      attributes: { ...DISABLED, 'data-to': 'Where the button moves its row.' },
    },
    Undo: {
      slot: 'undo',
      export: 'RepeaterUndo',
      description:
        'Brings the last removed row back with what was typed in it. Rendered only until another change\nof the rows, a submit or a reset. Renders a `<button>` element.',
      attributes: DISABLED,
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const repeaterSamples = {
  value: [['a', 'b', 'c'], []],
  defaultValue: [undefined, ['a', 'b']],
  name: [undefined, 'lines'],
  labels: [undefined, { instructions: '' }],
}

export const repeaterTree: PartTree = {
  component: 'Repeater',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'List',
        fn: { args: ['$item', '$row'] },
        children: [
          {
            part: 'Item',
            bind: { key: '$row.key', value: '$item' },
            children: [
              { part: 'Handle' },
              { read: '$item' },
              { part: 'MoveButton', props: { to: 'previous' }, children: ['Up'] },
              { part: 'MoveButton', props: { to: 'next' }, children: ['Down'] },
              { part: 'Remove', children: ['Remove'] },
            ],
          },
        ],
      },
      { part: 'Add', children: ['Add'] },
      { part: 'Undo', children: ['Undo'] },
    ],
  },
}
