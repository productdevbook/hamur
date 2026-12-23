import {
  REASONS,
  createChangeEventDetails,
  getMentionInputKeyAction,
  getMentionInputStatusText,
  isSameMentionInputQuery,
  resolveAutocompleteFilter,
  shouldEndSpacedQuery,
  shouldOpenMentionInput,
} from '@hamur/ui-core'
import type {
  ChangeEventDetails,
  MentionInputChangeReason,
  MentionInputKeyAction,
  MentionInputLabels,
  MentionInputQuery,
  Props,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { isElementDisabled } from '@hamur/ui-utils/isElementDisabled'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { platform } from '@hamur/ui-utils/platform'
import { activeElement, contains } from '@hamur/ui-utils/shadowDom'
import { comboboxSharedOptions } from './combobox-primitive'
import { getFilter } from './filter'
import type { ListboxRootApi } from './listbox-engine'
import { LiveStatus } from './live-status'
import type { ComboboxAria, ComboboxRuntime } from './popups/comboboxRuntime'
import { findNonDisabledListIndex } from './popups/listIndex'
import { Frame, Timeout } from './popups/timeout'

/** The parts of the Combobox store a text field with suggestions drives. */
export interface SuggestionStore {
  select(key: 'open'): boolean
  readonly state: { activeIndex: number | null; positionerElement: HTMLElement | null }
  setOpen(open: boolean, eventDetails: ChangeEventDetails<any>): void
  readonly context: {
    listRef: { current: Array<HTMLElement | null> }
    setIndices(indices: { activeIndex?: number | null }): void
  }
}

/** The field the suggestions follow. */
export interface SuggestionTextSource {
  element(): HTMLElement | null
  /** The query the caret is in, or `null`. */
  query(): MentionInputQuery | null
  /** Whether the element takes typing, beside `disabled` and `readOnly`. */
  editable(): boolean
}

export interface SuggestionParams {
  disabled: boolean
  readOnly: boolean
  autoHighlight: boolean
  grid: boolean
  labels: MentionInputLabels
  store: SuggestionStore | null
  /** The query changed: the rendered state. */
  setQuery: (query: MentionInputQuery | null) => void
  /** The text the list is filtered by, which an IME composition holds. */
  setFilterText: (text: string) => void
  onQueryChange?:
    | ((
        query: MentionInputQuery | null,
        eventDetails: ChangeEventDetails<MentionInputChangeReason>,
      ) => void)
    | undefined
  onOpenChange?: ((open: boolean, eventDetails: any) => void) | undefined
}

export interface SuggestionKeyEvent {
  key: string
  ctrlKey: boolean
  metaKey: boolean
  altKey: boolean
  shiftKey: boolean
  defaultPrevented: boolean
  nativeEvent: KeyboardEvent
}

/** An edit the component makes: what it reports, and whether it opens the popup or closes it. */
export interface SuggestionEdit {
  reason: MentionInputChangeReason
  open: boolean
}

const STATUS_DELAY = 300

/**
 * The store a `SuggestionController` drives over a Combobox or Autocomplete instance on the
 * primitive: the open state, the highlight and the rendered items are the runtime's.
 */
export function createSuggestionStore(instance: { readonly api: unknown }) {
  const runtime = () => instance.api as ComboboxRuntime & ListboxRootApi
  // An item's meta asks `isItemDisabled`, which reads the list: that read gets the last one.
  let list: (HTMLElement | null)[] = []
  let reading = false
  const store: SuggestionStore = {
    select: () => Boolean(runtime().store.select('open')),
    state: {
      get activeIndex() {
        return runtime().activeIndex()
      },
      get positionerElement() {
        return runtime().store.state.positionerElement as HTMLElement | null
      },
    },
    setOpen: (open, details) => runtime().setOpen(open, details),
    context: {
      listRef: {
        get current() {
          if (reading) return list
          reading = true
          try {
            list = itemElements(runtime())
          } finally {
            reading = false
          }
          return list
        },
      },
      setIndices: (indices) => runtime().rootController.setIndices(indices),
    },
  }
  return store
}

/** The mounted item elements at their positions in the list, a slot per item of a data list. */
function itemElements(runtime: ComboboxRuntime & ListboxRootApi) {
  const { listbox } = runtime
  const list: (HTMLElement | null)[] = []
  listbox.getOrderedItems().forEach((item, order) => {
    const meta = item.getMeta() as { value: unknown; index?: number | undefined }
    const index = listbox.getItemPosition(meta.value, meta.index, undefined).index ?? order
    if (index >= 0) list[index] = item.element
  })
  list.length = Math.max(list.length, runtime.derived().flatFilteredValues.length)
  return list
}

/**
 * The suggestions of a text field over a Combobox store without a selection: the query the caret is
 * in, what opens and closes the popup, the keys, the highlight and the status region.
 */
export class SuggestionController<Params extends SuggestionParams = SuggestionParams> {
  readonly liveStatus = new LiveStatus()

  protected query: MentionInputQuery | null = null
  /** The input a composition runs in: a removed one ends without `compositionend` in Chromium. */
  protected composingInput: Element | null = null
  protected inserting: SuggestionEdit | null = null
  private dismissedStart: number | null = null
  private endedStart: number | null = null

  private listOpen = false
  private listValues: unknown = null
  private listCount = 0
  private highlightToken = 0
  private readonly highlightFrame = new Frame()
  private readonly statusTimeout = new Timeout()

  constructor(
    protected getParams: () => Params,
    protected readonly source: SuggestionTextSource,
  ) {}

  private get composing() {
    return this.composingInput !== null && this.composingInput === this.source.element()
  }

  dispose() {
    this.statusTimeout.clear()
    this.highlightFrame.cancel()
    this.highlightToken += 1
  }

  setStatusElement(element: HTMLElement | null) {
    this.liveStatus.setStatusElement(element)
  }

  getStatusProps(): Props {
    return this.liveStatus.getStatusProps()
  }

  getQuery() {
    return this.query
  }

  isOpen() {
    return this.getParams().store?.select('open') ?? false
  }

  setOpen(open: boolean, reason: MentionInputChangeReason, event?: Event) {
    const store = this.getParams().store
    if (!store || store.select('open') === open) {
      return
    }
    store.setOpen(open, createChangeEventDetails(reason, event))
  }

  protected setQuery(
    next: MentionInputQuery | null,
    reason: MentionInputChangeReason,
    event?: Event,
  ) {
    if (isSameMentionInputQuery(next, this.query)) {
      return
    }
    this.query = next
    const params = this.getParams()
    params.setQuery(next)
    if (!this.composing) {
      params.setFilterText(next?.text ?? '')
    }
    params.onQueryChange?.(next, createChangeEventDetails(reason, event))
  }

  private syncQuery(reason: MentionInputChangeReason, event?: Event) {
    let next = this.source.query()
    if (next && next.start === this.endedStart) {
      next = null
    } else {
      this.endedStart = null
    }
    if (
      this.dismissedStart !== null &&
      (next?.start !== this.dismissedStart || (next.trigger === '' && next.text === ''))
    ) {
      this.dismissedStart = null
    }
    this.setQuery(next, reason, event)
    return next
  }

  canOpen() {
    const params = this.getParams()
    return !params.disabled && !params.readOnly && this.source.editable()
  }

  /** After the text changed: the query and the popup. `edit` is one the component made. */
  handleTextChange(event: Event | undefined, edit: SuggestionEdit | null = this.inserting) {
    const reason = edit?.reason ?? REASONS.inputChange
    const previous = this.query
    const next = this.syncQuery(reason, event)
    if (edit) {
      if (!edit.open) {
        this.setOpen(false, reason, event)
      } else if (next && this.canOpen()) {
        this.dismissedStart = null
        this.setOpen(true, reason, event)
      }
      return
    }
    if (!next) {
      this.setOpen(false, reason, event)
      return
    }
    // A paste, a cut and a drop have no `inputType`: their own type is not one of typing.
    const { type = 'input', inputType } = (event ?? {}) as Partial<InputEvent>
    const typed = shouldOpenMentionInput(inputType ?? (type === 'input' ? undefined : type))
    if (this.isOpen()) {
      if (!typed && previous?.start !== next.start) {
        this.setOpen(false, reason, event)
      }
      return
    }
    if (typed && this.canOpen() && next.start !== this.dismissedStart) {
      this.setOpen(true, reason, event)
    }
  }

  handleSelectionChange(event: Event) {
    const element = this.source.element()
    if (!element || this.inserting || activeElement(ownerDocument(element)) !== element) {
      return
    }
    const previous = this.query
    const next = this.syncQuery(REASONS.none, event)
    if (this.isOpen() && (!next || next.start !== previous?.start)) {
      this.setOpen(false, REASONS.none, event)
    }
  }

  handleCompositionStart() {
    if (!platform.os.android) {
      this.composingInput = this.source.element()
    }
  }

  handleCompositionEnd(event?: Event) {
    this.composingInput = null
    if (this.source.element()) {
      this.syncQuery(REASONS.inputChange, event)
    }
    this.getParams().setFilterText(this.query?.text ?? '')
  }

  /** Focus left the Input: the query ends and the popup closes, unless focus went into it. */
  handleBlur(event: FocusEvent) {
    const store = this.getParams().store
    const next = event.relatedTarget as Element | null
    if (next && contains(store?.state.positionerElement, next)) {
      return
    }
    this.setQuery(null, REASONS.none, event)
    this.setOpen(false, REASONS.focusOut, event)
  }

  /** The content went back to its default: no query, no popup. */
  reset(event?: Event) {
    this.dismissedStart = null
    this.endedStart = null
    this.setQuery(null, REASONS.none, event)
    this.setOpen(false, REASONS.none, event)
  }

  /** An item was refused: the popup closes and stays closed for this query. */
  dismissInsertion(query: MentionInputQuery, event?: Event) {
    this.dismissedStart = query.start
    this.setOpen(false, REASONS.itemPress, event)
  }

  /** An item is about to replace the query, which is over. */
  endQuery(query: MentionInputQuery) {
    this.composingInput = null
    this.endedStart = query.trigger === '' ? null : query.start
  }

  announceInsertion(text: string) {
    this.statusTimeout.clear()
    this.liveStatus.announce(this.getParams().labels.inserted(text))
  }

  /** Every open change of the Combobox store, before it is committed. */
  handleOpenChange(open: boolean, eventDetails: ChangeEventDetails<any>) {
    this.getParams().onOpenChange?.(open, eventDetails)
    if (!eventDetails.isCanceled && !open && eventDetails.reason === REASONS.escapeKey) {
      this.dismissedStart = this.query?.start ?? null
    }
  }

  /** What a key does in the Input; the Combobox's list keys see only `navigate` and `dismiss`. */
  getKeyAction(event: SuggestionKeyEvent): MentionInputKeyAction {
    const native = event.nativeEvent
    const store = this.getParams().store
    return getMentionInputKeyAction({
      key: event.key,
      ctrlKey: event.ctrlKey,
      metaKey: event.metaKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
      composing: native.isComposing || native.keyCode === 229 || native.which === 229,
      defaultPrevented: event.defaultPrevented,
      open: this.isOpen(),
      highlighted: store?.state.activeIndex != null,
      grid: this.getParams().grid,
    })
  }

  /**
   * The filtered list after a render: a spaced query that matches nothing ends, the status says
   * the count 300 ms after the list last changed, and the first enabled item is highlighted.
   */
  syncList(open: boolean, values: readonly unknown[]) {
    const wasOpen = this.listOpen
    const changed = values !== this.listValues
    this.listOpen = open
    this.listValues = values
    this.listCount = values.length
    if (!open) {
      this.statusTimeout.clear()
      this.highlightToken += 1
      return
    }
    // Without a trigger the query is the text itself, which only the caret ends.
    if (
      !this.composing &&
      this.query?.trigger !== '' &&
      shouldEndSpacedQuery(this.query, values.length)
    ) {
      this.endedStart = this.query!.start
      this.setQuery(null, REASONS.inputChange)
      this.setOpen(false, REASONS.inputChange)
      return
    }
    if (wasOpen && !changed) {
      return
    }
    this.statusTimeout.start(STATUS_DELAY, () => {
      this.liveStatus.announce(getMentionInputStatusText(this.listCount, this.getParams().labels))
    })
    if (this.getParams().autoHighlight) {
      this.highlightFirst()
    }
  }

  private highlightFirst() {
    this.highlightToken += 1
    const token = this.highlightToken
    let runs = 0
    const attempt = () => {
      const store = this.getParams().store
      if (token !== this.highlightToken || !store || !store.select('open')) {
        return
      }
      const list = store.context.listRef.current
      if (list[0] == null && runs < 2) {
        runs += 1
        if (runs === 1) {
          queueMicrotask(attempt)
        } else {
          this.highlightFrame.request(attempt)
        }
        return
      }
      const index = findNonDisabledListIndex(list)
      store.context.setIndices({ activeIndex: index < list.length ? index : null })
    }
    queueMicrotask(attempt)
  }

  /** Whether the rendered item at `index` is disabled, which list navigation skips. */
  isItemDisabled(index: number) {
    const element = this.getParams().store?.context.listRef.current[index]
    return element != null && isElementDisabled(element)
  }

  /** After a render: `disabled` or `readOnly` closes the popup. */
  sync() {
    const params = this.getParams()
    if (params.disabled || params.readOnly) {
      this.setOpen(false, REASONS.none)
    }
  }
}

type Flags = Record<string, any>

/** The Combobox's popup options a field with suggestions does not take: no renderer makes them props. */
const POPUP_ONLY = [
  'open',
  'defaultOpen',
  'inline',
  'modal',
  'autoComplete',
  'isItemEqualToValue',
  'isItemDisabled',
] as const
export const suggestionSharedOptions = /* @__PURE__ */ (() => {
  const options: Record<string, object> = { ...comboboxSharedOptions }
  for (const key of POPUP_ONLY) options[key] = { ...options[key], internal: true }
  return options as Omit<typeof comboboxSharedOptions, (typeof POPUP_ONLY)[number]>
})()

/** The aria options of a kind of combobox whose field is its own (`ComboboxKind.aria`). */
export function getSuggestionKindAria(
  options: Flags,
  controller: () => SuggestionItems | undefined,
): Partial<ComboboxAria> {
  return {
    autoHighlight: options.autoHighlight ? 'input-change' : false,
    keepHighlight: options.keepHighlight,
    openOnInputClick: false,
    itemToStringLabel: options.itemToStringValue,
    itemToStringValue: options.itemToStringValue,
    controlledSelectedValue: undefined,
    hasInputValue: true,
    fillInputOnItemPress: true,
    submitOnItemClick: false,
    autoComplete: 'list',
    filter: resolveAutocompleteFilter(
      false,
      options.filter,
      getFilter({ locale: options.locale }).contains,
    ),
    filterQuery: undefined,
    isItemDisabled: (_: unknown, index: number) => Boolean(controller()?.isItemDisabled(index)),
    onItemPress: (value: unknown, event: Event) => controller()?.insertItem(value, event),
  }
}

/** What an item of the list asks of the field. */
export interface SuggestionItems {
  isItemDisabled(index: number): boolean
  insertItem(item: unknown, event?: Event): void
}

/** The state `followSuggestionPopup` reads. */
interface SuggestionView {
  readonly open: boolean
  readonly reason: string | null
  readonly flatFilteredValues: readonly unknown[]
}

/**
 * Keeps a controller on the popup of its instance once `ready`: the list after a render, and the
 * query an Escape dismissed. Returns its cleanup.
 */
export function followSuggestionPopup(
  instance: AnyInstance,
  controller: Pick<SuggestionController, 'syncList' | 'handleOpenChange'>,
  ready: () => boolean,
) {
  let wasOpen = (instance.state as unknown as SuggestionView).open
  return instance.watch((tracker) => {
    const state = instance.view(tracker).state as unknown as SuggestionView
    const { open, flatFilteredValues } = state
    if (ready()) controller.syncList(open, flatFilteredValues)
    if (wasOpen && !open && state.reason === REASONS.escapeKey) {
      controller.handleOpenChange(false, createChangeEventDetails(REASONS.escapeKey))
    }
    wasOpen = open
  })
}

type Part = { api: unknown; el: Element; state: any; options: any }
type Preventable = Event & { preventBaseUIHandler(): void }

/** The keys of the Input, before the Combobox's own handlers, which see the list's keys alone. */
export const suggestionKeyGate = (
  name: string,
  controllerOf: (part: Part) => Pick<SuggestionController, 'getKeyAction'> | undefined,
) => ({
  name,
  slots: {
    input: {
      on: {
        keydown(event: Preventable, part: Part) {
          const keyboard = event as unknown as KeyboardEvent
          const action = controllerOf(part)?.getKeyAction({
            key: keyboard.key,
            ctrlKey: keyboard.ctrlKey,
            metaKey: keyboard.metaKey,
            altKey: keyboard.altKey,
            shiftKey: keyboard.shiftKey,
            defaultPrevented: keyboard.defaultPrevented,
            nativeEvent: keyboard,
          })
          if (action === 'navigate' || action === 'dismiss') return
          event.preventBaseUIHandler()
          if (action === 'insert') {
            keyboard.preventDefault()
            ;(part.api as ComboboxRuntime).clickHighlightedItem(keyboard)
          }
        },
      },
    },
  },
})
