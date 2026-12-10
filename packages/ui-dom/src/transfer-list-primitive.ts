import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  TRANSFER_LIST_ACTIONS,
  compareItemEquality,
  createChangeEventDetails,
  defaultItemEquality,
  getSelectFieldStringValue,
  getTransferListKeyshortcuts,
  hasSelectedValue,
  isListboxItemSelected,
  isSelectedValueDirty,
  styleToString,
  warnControlledSwitch,
} from '@hamur/ui-core'
import type {
  AnyInstance,
  ChangeEventDetails,
  ItemEqualityComparer,
  ListboxOrientation,
  TextDirection,
  TransferListActionName,
  TransferListChangeEventDetails,
  TransferListChangeEventReason,
  TransferListDropPosition,
  TransferListLabels,
  TransferListSide,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  linked,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type { Context, FieldState, Linked, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import { getClipboardTriggerText } from './clipboard'
import { ListboxNameCheck } from './listbox'
import { listboxRoot } from './listbox-engine'
import type { ListboxHighlightDetails } from './listbox-engine'
import { LiveStatus } from './live-status'
import { ACTIVE_COMPOSITE_ITEM } from './popups/compositeRoot'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'
import { rovingFocusRoot, rovingFocusSlots } from './roving-focus'
import type { RovingFocusRootApi, RovingFocusSlotsApi } from './roving-focus'
import { TransferListController } from './transfer-list'
import type { TransferListQueryChangeReason, TransferListSnapshot } from './transfer-list'
import { createVirtualizerRegistry, withVirtualizerHighlight } from './virtualizer-host'
import type { VirtualizerRegistry } from './virtualizer-host'
const SIDES: readonly TransferListSide[] = ['source', 'target']
const NO_ITEMS: readonly unknown[] = []
const REASON_LIST: readonly TransferListChangeEventReason[] = [
  REASONS.triggerPress,
  REASONS.keyboard,
  REASONS.pointer,
  REASONS.drop,
  REASONS.imperativeAction,
  REASONS.none,
]
const SELECTION_REASONS = [REASONS.pointer, REASONS.keyboard, REASONS.none] as const
type SelectionReason = (typeof SELECTION_REASONS)[number]

const flag = (value: unknown) => (value ? '' : undefined)
const aria = (value: unknown) => (value ? 'true' : undefined)
const defaultItemToString = (item: unknown) => String(item)

const transferListOptions = /* @__PURE__ */ defineOptions({
  items: /* @__PURE__ */ opt.value<readonly unknown[]>({
    default: NO_ITEMS,
    doc: 'Every item of the transfer list, on either side. The available List shows the items that\nare not in the value, in this order.',
  }),
  value: /* @__PURE__ */ opt.value<readonly unknown[], TransferListChangeEventReason>({
    controlled: true,
    default: NO_ITEMS,
    reasons: REASON_LIST,
    doc: 'The chosen items, in their order.',
  }),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'Converts an item to the text it is announced, filtered and matched by typeahead with.',
  }),
  itemToStringValue: /* @__PURE__ */ opt.callback<(item: any) => string>({
    doc: 'Converts an item to the string submitted with a form.',
  }),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>({
    doc: 'Custom comparison logic used to determine if an item matches a value entry.',
  }),
  isItemDisabled: /* @__PURE__ */ opt.callback<(item: any) => boolean>({
    doc: 'Whether an item is disabled: it cannot be selected, moved or dragged.',
  }),
  filter: /* @__PURE__ */ opt.callback<(item: any, query: string) => boolean>({
    doc: "Whether an item matches a Filter's query.",
  }),
  reorderable: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the chosen items can be reordered.',
  }),
  allowDrag: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether items can be dragged between the two Lists.',
  }),
  moveOnDoubleClick: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether a double click on an item moves it to the other List.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to select or move items.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must choose at least one item before submitting a form.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({ doc: 'Identifies the form that owns the hidden inputs.' }),
  inputRef: /* @__PURE__ */ opt.value<unknown>({
    doc: 'A ref to access the hidden input that carries `required`.',
  }),
  labels: /* @__PURE__ */ opt.value<Partial<TransferListLabels>>({
    doc: 'The texts of the announcements and of the Actions’ default names.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<
    | { current: TransferListRootActions | null }
    | ((actions: TransferListRootActions | null) => void)
  >({ doc: 'A ref to imperative actions.' }),
  /** The renderer's text direction. */
  direction: /* @__PURE__ */ opt.enum(['ltr', 'rtl'] as const, { internal: true, default: 'ltr' }),
  /** Whether the author passed `onValueChange`, for the read-only controlled warning. */
  hasValueChangeHandler: /* @__PURE__ */ opt.boolean({ internal: true }),
})

export type TransferListOptions = ResolvedOptions<typeof transferListOptions>

export interface TransferListRootActions {
  move(action: TransferListActionName): boolean
}

/** A List's side of the controller: its selection, read and written through its instance. */
export interface TransferListListHandle {
  selection(): readonly unknown[]
  defaultSelection(): readonly unknown[]
  setSelection(selection: unknown[], details: ChangeEventDetails<any>): void
}

/** A Filter's side of the controller: its query, controlled or the instance's. */
interface FilterHandle {
  query(): string
  defaultQuery: string
  setQuery(query: string, details: ChangeEventDetails<TransferListQueryChangeReason>): void
}

/** Where the instance keeps its controller and what its Lists and Filters registered. */
export interface TransferListBox {
  controller: TransferListController | undefined
  view: () => { state: TransferListView; options: TransferListOptions }
  live: boolean
  initial: readonly unknown[] | undefined
  lists: Partial<Record<TransferListSide, TransferListListHandle>>
  filters: Partial<Record<TransferListSide, FilterHandle>>
  /** Each side's query as its Filter last rendered it, read until the Filter binds (the server). */
  rendered: Partial<Record<TransferListSide, string>>
  setValue?: ((value: unknown[], details: TransferListChangeEventDetails) => void) | undefined
}

type PerSide<T> = Readonly<Record<TransferListSide, T>>

export interface TransferListView {
  readonly value: readonly unknown[]
  readonly field: FieldState
  /** The controller's snapshot once the Root is bound; computed on read before. */
  readonly snapshot: TransferListSnapshot | null
  readonly box: TransferListBox
  /** The ids of the bound Labels, which name the Lists. */
  readonly labelIds: PerSide<string | undefined>
  /** The bound Empties per side; `null` until the side is bound (the server). */
  readonly empties: PerSide<number | null>
  /** The uncontrolled queries of the Filters. */
  readonly queries: PerSide<string | undefined>
  /** The Actions that have no name of their own, by part key. */
  readonly unnamed: ReadonlySet<unknown>
}

const comparerOf = (options: TransferListOptions) =>
  options.isItemEqualToValue ?? defaultItemEquality
const labelOf = (options: TransferListOptions) => options.itemToStringLabel ?? defaultItemToString

/** Whether the transfer list, or its Field, is disabled. */
export const isTransferListDisabled = (state: TransferListView, options: TransferListOptions) =>
  Boolean(state.field.disabled || options.disabled)

function paramsOf(state: TransferListView, options: TransferListOptions) {
  const { box } = state
  box.initial ??= state.value
  const comparer = comparerOf(options)
  return {
    items: options.items,
    value: state.value,
    defaultValue: (options as { defaultValue?: readonly unknown[] }).defaultValue ?? box.initial,
    comparer,
    isItemDisabled: options.isItemDisabled,
    itemToStringLabel: labelOf(options),
    filter: options.filter,
    reorderable: options.reorderable,
    allowDrag: options.allowDrag,
    moveOnDoubleClick: options.moveOnDoubleClick,
    disabled: isTransferListDisabled(state, options),
    readOnly: options.readOnly,
    labels: options.labels,
    direction: options.direction as TextDirection,
    form: options.form,
    controlled: (options as { value?: unknown }).value !== undefined,
    hasValueChangeHandler: Boolean(options.hasValueChangeHandler),
    setValue: (value: unknown[], details: TransferListChangeEventDetails) =>
      box.setValue?.(value, details),
    getSelection: (side: TransferListSide) => box.lists[side]?.selection() ?? NO_ITEMS,
    setSelection: (
      side: TransferListSide,
      selection: unknown[],
      details: ChangeEventDetails<any>,
    ) => box.lists[side]?.setSelection(selection, details),
    getDefaultSelection: (side: TransferListSide) =>
      box.lists[side]?.defaultSelection() ?? NO_ITEMS,
    getQuery: (side: TransferListSide) => box.filters[side]?.query() ?? box.rendered[side] ?? '',
    setQuery: (
      side: TransferListSide,
      query: string,
      details: ChangeEventDetails<TransferListQueryChangeReason>,
    ) => box.filters[side]?.setQuery(query, details),
    getDefaultQuery: (side: TransferListSide) => box.filters[side]?.defaultQuery ?? '',
  }
}

/** The instance's controller, made with its state so the server renders from the options alone. */
export function transferListControllerOf(state: TransferListView, options: TransferListOptions) {
  const { box } = state
  if (!box.live) box.view = () => ({ state, options })
  box.controller ??= new TransferListController(() => {
    const view = box.view()
    return paramsOf(view.state, view.options)
  })
  return box.controller
}

/**
 * The snapshot as the parts read it, computed in render the way the controller keys it: the reads
 * here are what the parts track, and `snapshot` changes with what the controller alone sees (the
 * Lists' selections, a drag).
 */
export function transferListSnapshotOf(state: TransferListView, options: TransferListOptions) {
  void state.snapshot
  void state.value
  void state.queries
  void state.field
  void options.items
  void options.isItemEqualToValue
  void options.isItemDisabled
  void options.filter
  void options.itemToStringLabel
  void options.reorderable
  void options.disabled
  void options.readOnly
  return transferListControllerOf(state, options).getSnapshot()
}

const sideState = (
  state: TransferListView,
  options: TransferListOptions,
  side: TransferListSide,
) => {
  const snapshot = transferListSnapshotOf(state, options)
  return {
    side,
    empty: snapshot.empty[side],
    filtered: snapshot.filtered[side],
    disabled: isTransferListDisabled(state, options),
  }
}

const sideAttrs = (side: (props: any) => TransferListSide) => ({
  'data-side': (_: unknown, __: unknown, props: any) => side(props),
  'data-empty': (state: TransferListView, options: TransferListOptions, props: any) =>
    flag(transferListSnapshotOf(state, options).empty[side(props)]),
  'data-filtered': (state: TransferListView, options: TransferListOptions, props: any) =>
    flag(transferListSnapshotOf(state, options).filtered[side(props)]),
  'data-disabled': (state: TransferListView, options: TransferListOptions) =>
    flag(isTransferListDisabled(state, options)),
})

export interface TransferListApi {
  readonly controller: TransferListController
  /** Mounts the controller on the Root's element and assigns `actionsRef`; returns the undo. */
  attachRoot(element: Element): () => void
  /** Runs after every commit of the Root and after a List's or a Filter's change. */
  sync(): void
  /** The validation input's focus: the source List's tab stop takes it. */
  focusSourceTabStop(): void
  /** A side's Label bound (its id) or unbound (`undefined`). */
  setLabelId(side: TransferListSide, id: string | undefined): void
  /** A side's uncontrolled Filter query. */
  setQuery(side: TransferListSide, query: string): void
  /** A side bound (`0`) or an Empty bound (`1`) or unbound (`-1`). */
  countEmpty(side: TransferListSide, delta: number): void
  /** Whether the Action of this key has no name of its own. */
  setUnnamed(key: unknown, unnamed: boolean): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const setRef = (
  target: TransferListOptions['actionsRef'],
  value: TransferListRootActions | null,
) => {
  if (typeof target === 'function') target(value)
  else if (target) target.current = value
}

const apis = new WeakMap<AnyInstance, Omit<TransferListApi, 'fieldScope'>>()

function createApi(context: Context<any, any>): Omit<TransferListApi, 'fieldScope'> {
  const state = context.state as TransferListView
  const options = () => context.options as TransferListOptions
  const controller = transferListControllerOf(state, options())
  const { box } = state
  box.view = () => ({ state: context.state as TransferListView, options: options() })
  box.live = true
  box.setValue = (value, details) => {
    ;(context.change as (key: string, value: unknown, init: object) => unknown)('value', value, {
      reason: details.reason,
      event: details.event,
      shared: details,
    })
  }
  const actions: TransferListRootActions = {
    move: (action) =>
      controller.move(action, REASONS.imperativeAction, undefined, { cause: 'action' }),
  }
  return {
    controller,
    attachRoot(element) {
      const stop = controller.subscribe(() => context.set('snapshot', controller.getSnapshot()))
      controller.mount(element as HTMLElement)
      context.set('snapshot', controller.getSnapshot())
      let current = options().actionsRef
      setRef(current, actions)
      const stopRef = context.instance.watch((tracker) => {
        const next = (context.instance.view(tracker).options as TransferListOptions).actionsRef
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
    sync: () => controller.sync(),
    focusSourceTabStop: () => controller.focusSourceTabStop(),
    setLabelId(side, id) {
      const { labelIds } = context.state as TransferListView
      if (labelIds[side] !== id) context.set('labelIds', withSide(labelIds, side, id))
    },
    setQuery(side, query) {
      const { queries } = context.state as TransferListView
      context.set('queries', withSide(queries, side, query))
    },
    countEmpty(side, delta) {
      const { empties } = context.state as TransferListView
      const current = empties[side]
      if (delta === 0 && current !== null) return
      context.set('empties', withSide(empties, side, (current ?? 0) + delta))
    },
    setUnnamed(key, unnamed) {
      const current = (context.state as TransferListView).unnamed
      if (current.has(key) === unnamed) return
      const next = new Set(current)
      if (unnamed) next.add(key)
      else next.delete(key)
      context.set('unnamed', next)
    },
  }
}

const apiOf = (part: { api: unknown }) => part.api as TransferListApi

const TRANSFER_LIST_FIELD: GroupFieldKind = {
  value: (instance) => (instance.state as unknown as TransferListView).value,
  registration: (instance, _, disabled) => ({
    enabled: !disabled,
    name: (instance.options as TransferListOptions).name,
  }),
  formValue: (value) => getSelectFieldStringValue(value, true, undefined),
  filled: (value) => hasSelectedValue(value, 'multiple', undefined),
  dirty: (value, initial) => isSelectedValueDirty(value, initial, defaultItemEquality),
  fillsOnMount: true,
  clearsControlId: false,
  errorsName: (instance, field) => field.name ?? (instance.options as TransferListOptions).name,
  control: (instance) => (instance.api as unknown as TransferListApi).controller.getSourceTabStop(),
}

/**
 * A Transfer List's side of its Field (`GroupFieldLink`): the Root registers the value, which its
 * hidden inputs submit; the validation input is the Field's control.
 */
export class TransferListFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    const options = () => instance.options as TransferListOptions
    super(instance, {
      ...TRANSFER_LIST_FIELD,
      formValue: (value) =>
        getSelectFieldStringValue(value, true, options().itemToStringValue ?? defaultItemToString),
      filled: (value) =>
        hasSelectedValue(value, 'multiple', options().itemToStringValue ?? defaultItemToString),
      dirty: (value, initial) => isSelectedValueDirty(value, initial, comparerOf(options())),
    })
  }
}

const STATUS_ATTRS = /* @__PURE__ */ (() => {
  const props = new LiveStatus().getStatusProps()
  return {
    role: String(props.role),
    'aria-live': String(props['aria-live']),
    'aria-atomic': String(props['aria-atomic']),
    style: styleToString(props.style as Record<string, unknown>),
  }
})()

type SideProps = { side?: TransferListSide }
const sideOf = (props: SideProps) => props.side ?? 'source'
const sideProp = () =>
  /* @__PURE__ */ opt.enum(['source', 'target'] as const, { internal: true, default: 'source' })

type FilterProps = SideProps & {
  listId?: string
  value?: string
  defaultValue?: string
  onValueChange?: (
    query: string,
    details: ChangeEventDetails<TransferListQueryChangeReason>,
  ) => void
}
const queryOf = (state: TransferListView, props: FilterProps) =>
  props.value ?? state.queries[sideOf(props)] ?? props.defaultValue ?? ''

type ActionProps = {
  key?: unknown
  action: TransferListActionName
  'aria-label'?: string
  'aria-labelledby'?: string
}
const isActionApplicable = (
  state: TransferListView,
  options: TransferListOptions,
  props: ActionProps,
) => Boolean(transferListSnapshotOf(state, options).applicable[props.action])

const withSide = <T extends Record<TransferListSide, unknown>>(
  record: T,
  side: TransferListSide,
  value: T[TransferListSide],
) => ({ ...record, [side]: value })

/**
 * Transfer List as a primitive (01 · The primitive): a Root that owns the value (the chosen items,
 * in order), a Source and a Target side, each with its Label, Filter and Empty, the Actions that
 * move items between the sides, and the status region. Each side's List is its own instance
 * (`transferListListPrimitive`, the listbox engine) that the renderer gives this instance as
 * `root`. `TransferListController` is the runtime, one per instance, made with the state so the
 * server renders from the options alone; the Root's `bind` mounts it and the renderer calls
 * `sync()` after every commit of the Root. The Root is its Field's control
 * (`TransferListFieldLink`).
 */
export const transferListPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'transfer-list',
  options: transferListOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      value: (state: TransferListView) => state.value,
      disabled: isTransferListDisabled,
    }),
    /* @__PURE__ */ pressable({
      slot: 'action',
      disabled: (state: TransferListView, options: TransferListOptions, props: ActionProps) =>
        !isActionApplicable(state, options, props),
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
        props.focusableWhenDisabled ?? true,
    }),
  ],
  state: () => ({
    snapshot: null as TransferListSnapshot | null,
    box: {
      controller: undefined,
      view: () => ({}) as never,
      live: false,
      initial: undefined,
      lists: {},
      filters: {},
      rendered: {},
    } as TransferListBox,
    labelIds: { source: undefined, target: undefined } as PerSide<string | undefined>,
    empties: { source: null, target: null } as PerSide<number | null>,
    queries: { source: undefined, target: undefined } as PerSide<string | undefined>,
    unnamed: new Set() as ReadonlySet<unknown>,
  }),
  api: (context) => {
    const { instance } = context
    let api = apis.get(instance)
    if (!api) apis.set(instance, (api = createApi(context as never)))
    return api
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        // The Root's `id` is the author's; the target List carries `aria-invalid`.
        id: () => undefined,
        'aria-invalid': () => undefined,
        role: 'group',
        'aria-disabled': (state, options) => aria(isTransferListDisabled(state, options)),
        'data-disabled': (state, options) => flag(isTransferListDisabled(state, options)),
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-required': (_, options) => flag(options.required),
        'data-dragging': (state, options) => flag(transferListSnapshotOf(state, options).dragging),
      },
      on: {
        focusin(_, part) {
          ;(apiOf(part).fieldScope() as FieldLike | undefined)?.setFocused(true)
        },
        focusout(event, part) {
          if (contains(part.el, event.relatedTarget as Element | null)) return
          const field = apiOf(part).fieldScope() as FieldLike | undefined
          if (!field) return
          field.setTouched(true)
          field.setFocused(false)
          if (field.validationMode === 'onBlur') {
            field.validation.commit((part.state as TransferListView).value)
          }
        },
      },
      bind: (el, part) => apiOf(part).attachRoot(el),
      state: (state, options) => ({
        disabled: isTransferListDisabled(state, options),
        readOnly: options.readOnly,
        required: options.required,
        dragging: transferListSnapshotOf(state, options).dragging,
      }),
    }),
    source: slot({
      attrs: sideAttrs(() => 'source'),
      bind: (_, part) => sideBind(part, 'source'),
      state: (state, options) => sideState(state, options, 'source'),
    }),
    target: slot({
      attrs: sideAttrs(() => 'target'),
      bind: (_, part) => sideBind(part, 'target'),
      state: (state, options) => sideState(state, options, 'target'),
    }),
    label: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        side: sideProp(),
      },
      attrs: sideAttrs(sideOf),
      bind: (el, part) => {
        const side = sideOf(part.props as SideProps)
        const api = apiOf(part)
        const id = el.id || undefined
        const stop = api.controller.registerLabel(side, el as HTMLElement)
        api.setLabelId(side, id)
        return () => {
          stop()
          if ((part.state as TransferListView).labelIds[side] === id)
            api.setLabelId(side, undefined)
        }
      },
      state: (state, options, props) => sideState(state, options, sideOf(props as SideProps)),
    }),
    filter: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        side: sideProp(),
        listId: /* @__PURE__ */ opt.string({ internal: true }),
        value: /* @__PURE__ */ opt.string({
          doc: 'The query. Use when controlled.',
        }),
        defaultValue: /* @__PURE__ */ opt.string({
          doc: 'The query when the component is initially rendered. Use when uncontrolled.',
        }),
        onValueChange: /* @__PURE__ */ opt.callback<
          (query: string, details: ChangeEventDetails<TransferListQueryChangeReason>) => void
        >({ doc: 'Event handler called when the query changes.' }),
      },
      attrs: {
        type: 'search',
        autocomplete: 'off',
        'aria-controls': (_, __, props) => props.listId,
        disabled: (state, options) => flag(isTransferListDisabled(state, options)),
        'data-disabled': (state, options) => flag(isTransferListDisabled(state, options)),
        'data-side': (_, __, props) => sideOf(props as SideProps),
        'data-filtered': (state, _, props) => flag(queryOf(state, props as FilterProps) !== ''),
        value: (state, _, props) => queryOf(state, props as FilterProps),
      },
      on: {
        input(event, part) {
          const props = part.props as FilterProps
          const query = (event.target as HTMLInputElement).value
          const handle = (part.state as TransferListView).box.filters[sideOf(props)]
          handle?.setQuery(query, createChangeEventDetails(REASONS.inputChange, event))
          apiOf(part).controller.onQueryChange(sideOf(props))
        },
        keydown(event, part) {
          apiOf(part).controller.filterKeyDown(sideOf(part.props as SideProps), event)
        },
      },
      bind: (el, part) => {
        const props = () => part.props as FilterProps
        const side = sideOf(props())
        const state = () => part.state as TransferListView
        const handle: FilterHandle = {
          query: () => queryOf(state(), props()),
          defaultQuery: props().defaultValue ?? '',
          setQuery(query, details) {
            props().onValueChange?.(query, details)
            if (details.isCanceled) return
            if (props().value === undefined) apiOf(part).setQuery(side, query)
            apiOf(part).sync()
          },
        }
        const { box } = state()
        box.filters[side] = handle
        const { controller } = apiOf(part)
        const stopElement = controller.registerFilter(side, el as HTMLElement)
        let last = props().value
        const controlled = last !== undefined
        let switched = false
        const stopProps = part.watchProps?.(() => {
          if (Object.is(props().value, last)) return
          last = props().value
          if (
            process.env.NODE_ENV !== 'production' &&
            !switched &&
            (last !== undefined) !== controlled
          ) {
            switched = true
            warnControlledSwitch('TransferList.Filter', 'value', controlled)
          }
          apiOf(part).sync()
        })
        return () => {
          stopProps?.()
          stopElement()
          if (box.filters[side] === handle) delete box.filters[side]
        }
      },
      state: (state, options, props) => {
        const side = sideOf(props as SideProps)
        const query = queryOf(state, props as FilterProps)
        state.box.rendered[side] = query
        return {
          disabled: isTransferListDisabled(state, options),
          touched: false,
          dirty: false,
          valid: null,
          filled: query !== '',
          focused: false,
          side,
          filtered: transferListSnapshotOf(state, options).filtered[side],
        }
      },
    }),
    empty: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        side: sideProp(),
        emptyId: /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        id: (_, __, props) => props.emptyId,
        'data-side': (_, __, props) => sideOf(props as SideProps),
        'data-filtered': (state, options, props) => {
          const snapshot = transferListSnapshotOf(state, options)
          const side = sideOf(props as SideProps)
          return flag(snapshot.filtered[side] && snapshot.total[side] > 0)
        },
        'data-disabled': (state, options) => flag(isTransferListDisabled(state, options)),
      },
      present: (state, options, props) =>
        transferListSnapshotOf(state, options).empty[sideOf(props as SideProps)],
      bind: (_, part) => {
        const side = sideOf(part.props as SideProps)
        const api = apiOf(part)
        api.countEmpty(side, 1)
        return () => api.countEmpty(side, -1)
      },
      state: (state, options, props) => {
        const side = sideOf(props as SideProps)
        const snapshot = transferListSnapshotOf(state, options)
        return {
          side,
          empty: snapshot.empty[side],
          filtered: snapshot.filtered[side] && snapshot.total[side] > 0,
          disabled: isTransferListDisabled(state, options),
        }
      },
    }),
    action: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        action: /* @__PURE__ */ opt.enum(TRANSFER_LIST_ACTIONS, {
          doc: 'What the Action does on press.',
        }),
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the button stays focusable while it cannot act.',
        }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
        // A wrapper's `aria-disabled` (a Toolbar.Button) gives way to whether the action applies.
        'aria-disabled': /* @__PURE__ */ opt.value<unknown>({ internal: true }),
      },
      attrs: {
        type: 'button',
        'aria-keyshortcuts': (_, options, props) =>
          getTransferListKeyshortcuts((props as ActionProps).action, options.reorderable),
        'aria-label': (state, options, props) => {
          const own = props as ActionProps
          if (own['aria-label'] || own['aria-labelledby'] || !state.unnamed.has(own.key)) {
            return own['aria-label']
          }
          void transferListSnapshotOf(state, options)
          void options.labels
          void state.labelIds
          return state.box.controller?.getActionLabel(own.action)
        },
        'aria-labelledby': (_, __, props) => (props as ActionProps)['aria-labelledby'],
        'data-action': (_, __, props) => (props as ActionProps).action,
        'data-disabled': (state, options, props) =>
          flag(!isActionApplicable(state, options, props as ActionProps)),
      },
      on: {
        click: (event, part) =>
          apiOf(part).controller.actionClick((part.props as ActionProps).action, event),
      },
      bind: (el, part) => {
        const { controller } = apiOf(part)
        const stop = controller.registerAction()
        const key = (part.props as ActionProps).key
        const api = apiOf(part)
        api.setUnnamed(key, getClipboardTriggerText(el as HTMLElement).trim() === '')
        return () => {
          stop()
          api.setUnnamed(key, false)
        }
      },
      state: (state, options, props) => ({
        action: (props as ActionProps).action,
        disabled: !isActionApplicable(state, options, props as ActionProps),
      }),
    }),
    fieldLabel: slot({ present: () => false }),
    fieldDescription: slot({ present: () => false }),
    status: slot({
      attrs: STATUS_ATTRS,
      bind: (el, part) => {
        const { controller } = apiOf(part)
        controller.setStatusElement(el as HTMLElement)
        return () => controller.setStatusElement(null)
      },
    }),
  }),
})

type TransferListRootDefinition = typeof transferListPrimitive
/** The Root's primitive by name: the List's state links it, and its inferred type is too long to repeat. */
export interface TransferListRootPrimitive extends TransferListRootDefinition {}

function sideBind(part: { api: unknown }, side: TransferListSide) {
  const api = apiOf(part)
  api.countEmpty(side, 0)
  return api.controller.registerSide(side)
}

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const transferListTags = {
  root: 'div',
  source: 'div',
  target: 'div',
  label: 'div',
  filter: 'input',
  empty: 'div',
  action: 'button',
  status: 'div',
} as const

// The List: one listbox per side.

const transferListListOptions = /* @__PURE__ */ defineOptions({
  /** The enclosing Root's instance. */
  root: /* @__PURE__ */ opt.value<AnyInstance | undefined>({ internal: true }),
  side: /* @__PURE__ */ opt.enum(['source', 'target'] as const, {
    internal: true,
    default: 'source',
  }),
  /** The ids the side generated: the List's own (unless the author's) and its Empty's. */
  listId: /* @__PURE__ */ opt.string({ internal: true }),
  emptyId: /* @__PURE__ */ opt.string({ internal: true }),
  /** Whether the author passed `onSelectionChange`, for the read-only controlled warning. */
  hasSelectionChangeHandler: /* @__PURE__ */ opt.boolean({ internal: true }),
  selection: /* @__PURE__ */ opt.value<readonly unknown[], SelectionReason>({
    controlled: true,
    default: NO_ITEMS,
    reasons: SELECTION_REASONS,
    doc: 'The selected items of this List.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['vertical', 'horizontal'] as const, {
    default: 'vertical',
    doc: 'The orientation of the List. Arrow keys follow it.',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether to loop keyboard focus back to the first item when the end of the List is reached\nwhile using the arrow keys.',
  }),
  virtualized: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: "Whether the items are rendered by an external virtualizer, so only some of the side's items\nare mounted.",
  }),
  highlightedValue: /* @__PURE__ */ opt.value<unknown>({
    doc: 'The value of the highlighted item (the one that holds focus).',
  }),
  onHighlightChange: /* @__PURE__ */ opt.callback<(item: unknown) => void>({
    doc: 'Event handler called when the highlighted item changes.',
  }),
  onItemHighlighted: /* @__PURE__ */ opt.callback<
    (item: unknown, details: ListboxHighlightDetails) => void
  >({
    doc: 'Virtualized only: called when keyboard navigation is about to move focus to an item that\nmay not be mounted.',
  }),
})

export type TransferListListFlags = ResolvedOptions<typeof transferListListOptions>

type RootLink = Linked<typeof transferListPrimitive>

export interface TransferListListView {
  readonly selection: readonly unknown[]
  readonly root: RootLink | undefined
  readonly highlighted: { is(value: unknown): boolean }
  readonly selected: { has(value: unknown): boolean }
  readonly tabStop: { is(value: unknown): boolean }
  readonly rtl: boolean
  readonly hostActive: boolean
}

interface ListItemProps {
  readonly key?: unknown
  readonly value?: unknown
  readonly index?: number | undefined
}

const rootView = (state: TransferListListView) =>
  state.root as unknown as
    | { instance: AnyInstance; state: TransferListView; options: TransferListOptions }
    | undefined
const listSideOf = (options: TransferListListFlags) => options.side as TransferListSide
const listComparer = (state: TransferListListView) => {
  const root = rootView(state)
  return root ? comparerOf(root.options) : defaultItemEquality
}
const isListDisabled = (state: TransferListListView) => {
  const root = rootView(state)
  return root ? isTransferListDisabled(root.state, root.options) : false
}
const listSnapshotOf = (state: TransferListListView) => {
  const root = rootView(state)
  return root ? transferListSnapshotOf(root.state, root.options) : undefined
}
const isWindowed = (state: TransferListListView, options: TransferListListFlags) =>
  options.virtualized || state.hostActive
const shownOf = (state: TransferListListView, options: TransferListListFlags) =>
  listSnapshotOf(state)?.shown[listSideOf(options)] ?? NO_ITEMS
const isItemDisabled = (state: TransferListListView, props: ListItemProps) => {
  const root = rootView(state)
  return isListDisabled(state) || Boolean(root?.options.isItemDisabled?.(props.value as never))
}
const isItemSelected = (state: TransferListListView, props: ListItemProps) =>
  isListboxItemSelected(state.selection, props.value ?? null, true, listComparer(state))
const positionOf = (
  state: TransferListListView,
  options: TransferListListFlags,
  props: ListItemProps,
) => {
  if (!isWindowed(state, options)) return { index: undefined, count: undefined }
  const items = shownOf(state, options)
  const comparer = listComparer(state)
  return {
    index:
      props.index ?? items.findIndex((entry) => compareItemEquality(entry, props.value, comparer)),
    count: items.length,
  }
}
const dropTargetOf = (
  state: TransferListListView,
  options: TransferListListFlags,
  props: ListItemProps,
): TransferListDropPosition | null => {
  const target = listSnapshotOf(state)?.dropTarget
  return target?.side === listSideOf(options) &&
    target.position !== null &&
    compareItemEquality(target.item, props.value, listComparer(state))
    ? target.position
    : null
}
const isDragging = (state: TransferListListView, props: ListItemProps) =>
  (listSnapshotOf(state)?.draggingItems ?? NO_ITEMS).some((entry) =>
    compareItemEquality(entry, props.value, listComparer(state)),
  )
const isListDropTarget = (state: TransferListListView, options: TransferListListFlags) => {
  const target = listSnapshotOf(state)?.dropTarget
  return target?.side === listSideOf(options) && target.position === null
}
const rootControllerOf = (state: TransferListListView) => {
  const root = rootView(state)
  return root ? transferListControllerOf(root.state, root.options) : undefined
}
const rootApiOf = (state: TransferListListView) =>
  rootView(state)?.instance.api as unknown as TransferListApi | undefined

export interface TransferListListApi extends RovingFocusRootApi, RovingFocusSlotsApi {
  readonly listbox: import('./listbox-engine').ListboxEngine
  /** The List's Virtualizer registry, which a renderer's Virtualizer host channel shares. */
  readonly virtualizer: VirtualizerRegistry
  setSelection(selection: unknown, reason: SelectionReason, event: Event | undefined): void
  /** Warns, after a tick, while the bound List has no accessible name; returns the stop. */
  checkName(el: Element, side: TransferListSide): () => void
}

const listRegistries = new WeakMap<object, VirtualizerRegistry>()
const listRegistryOf = (instance: object) => {
  let registry = listRegistries.get(instance)
  if (!registry) {
    registry = createVirtualizerRegistry()
    listRegistries.set(instance, registry)
  }
  return registry
}

/** The handle a List gives the Root's controller, live once its api runs. */
function listHandleOf(
  view: () => { state: TransferListListView; options: TransferListListFlags },
  change: () => ((value: unknown[], details: ChangeEventDetails<any>) => void) | undefined,
): TransferListListHandle {
  let initialDefault: readonly unknown[] | undefined
  return {
    selection: () => view().state.selection,
    defaultSelection: () => {
      initialDefault ??=
        (view().options as { defaultSelection?: readonly unknown[] }).defaultSelection ?? NO_ITEMS
      return initialDefault
    },
    setSelection: (selection, details) => change()?.(selection, details),
  }
}

/**
 * A Transfer List's List as a primitive: one side's multi-select listbox on the listbox engine
 * (`listboxRoot`) and a roving focus over its mounted Items, the way `listboxPrimitive` is built.
 * The renderer gives it the Root's instance (`root`), its side and the side's generated ids, and
 * renders an Item per shown item of `transferListShownOf`. It registers its selection with the
 * Root's controller as the instance is made, so the server renders the Actions from it, and its
 * element (the move keys, the drag events) when bound.
 */
export const transferListListPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'transfer-list-list',
  options: transferListListOptions,
  uses: [
    /* @__PURE__ */ listboxRoot({
      params: (
        state: TransferListListView,
        options: TransferListListFlags,
        api: TransferListListApi,
      ) => {
        const root = rootView(state)
        return {
          multiple: true,
          readOnly: Boolean(root?.options.readOnly),
          disabled: isListDisabled(state),
          orientation: options.orientation as ListboxOrientation,
          loopFocus: options.loopFocus,
          direction: state.rtl ? 'rtl' : 'ltr',
          isItemEqualToValue: listComparer(state),
          items: isWindowed(state, options) ? shownOf(state, options) : undefined,
          virtualized: isWindowed(state, options),
          itemToStringLabel: root ? labelOf(root.options) : undefined,
          isItemDisabled: root?.options.isItemDisabled,
          onItemHighlighted: withVirtualizerHighlight(api.virtualizer, options.onItemHighlighted),
          onHighlightChange: options.onHighlightChange,
          commit: (value, reason, event) =>
            api.setSelection(
              value,
              reason === 'pointer' ? REASONS.pointer : REASONS.keyboard,
              event,
            ),
        }
      },
      value: (state: TransferListListView) => state.selection,
      meta: (state: TransferListListView, _: unknown, props: ListItemProps) => {
        const root = rootView(state)
        return {
          value: props.value ?? null,
          disabled: isItemDisabled(state, props),
          label: root ? labelOf(root.options)(props.value) : undefined,
          index: props.index,
        }
      },
    }),
    /* @__PURE__ */ rovingFocusRoot({
      params: (state: TransferListListView, options: TransferListListFlags) => {
        const windowed = isWindowed(state, options)
        return {
          orientation: options.orientation as ListboxOrientation,
          loopFocus: options.loopFocus && !windowed,
          enableHomeAndEndKeys: !windowed,
        }
      },
    }),
    /* @__PURE__ */ rovingFocusSlots({ slots: ['item'] }),
  ],
  state: (options: { root?: AnyInstance; side?: TransferListSide }) => {
    const root = options.root
    const view = {
      current: undefined as
        | (() => { state: TransferListListView; options: TransferListListFlags })
        | undefined,
      change: undefined as
        | ((value: unknown[], details: ChangeEventDetails<any>) => void)
        | undefined,
      handle: undefined as TransferListListHandle | undefined,
    }
    if (root) {
      const box = (root.state as unknown as TransferListView).box
      const handle = listHandleOf(
        () =>
          view.current?.() ?? {
            state: {
              selection:
                (options as { selection?: readonly unknown[] }).selection ??
                (options as { defaultSelection?: readonly unknown[] }).defaultSelection ??
                NO_ITEMS,
            } as TransferListListView,
            options: options as TransferListListFlags,
          },
        () => view.change,
      )
      box.lists[options.side ?? 'source'] = handle
      view.handle = handle
    }
    return {
      root: { ...linked<TransferListRootPrimitive>(), initial: root } as unknown as ReturnType<
        typeof linked<TransferListRootPrimitive>
      >,
      hostActive: false,
      link: view,
    }
  },
  api: (context) => {
    const { instance } = context
    const api = () => instance.api as unknown as TransferListListApi
    const state = () => context.state as TransferListListView & { link: any }
    const options = () => context.options as TransferListListFlags
    const virtualizer = listRegistryOf(instance)
    const syncHost = () => context.set('hostActive', virtualizer.isActive())
    context.own(virtualizer.subscribe(syncHost))
    if (virtualizer.isActive()) syncHost()
    // A selection change refreshes what the Actions read; pruning waits for the Root's sync, so
    // a form reset restores the selection before the query it is pruned against.
    const change = (value: unknown[], details: ChangeEventDetails<any>) => {
      ;(context.change as (key: string, value: unknown, init: object) => unknown)(
        'selection',
        value,
        { reason: details.reason, event: details.event, shared: details },
      )
      rootControllerOf(state())?.notify()
    }
    const link = state().link
    link.current = () => ({ state: state(), options: options() })
    link.change = change
    let highlighted: unknown
    context.own(
      instance.watch((tracker) => {
        const view = instance.view(tracker)
        const next = (view.options as TransferListListFlags).highlightedValue
        const rtl = rootView(view.state as TransferListListView)?.options.direction === 'rtl'
        if (rtl !== (context.state as TransferListListView).rtl) {
          queueMicrotask(() => instance.destroyed || context.set('rtl', rtl))
        }
        if (Object.is(next, highlighted)) return
        highlighted = next
        queueMicrotask(() => instance.destroyed || api().listbox.highlightValue(highlighted))
      }),
    )
    return {
      virtualizer,
      setSelection: (value: unknown, reason: SelectionReason, event: Event | undefined) =>
        change(value as unknown[], createChangeEventDetails(reason, event)),
      checkName(el: Element, listSide: TransferListSide) {
        const check = new ListboxNameCheck()
        const stop = instance.watch((tracker) => {
          const view = instance.view(tracker).state as TransferListListView
          check.check(rootView(view)?.state.labelIds[listSide] || el.getAttribute('aria-label'))
        })
        return () => {
          stop()
          check.dispose()
        }
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'listbox',
        id: (_, options) => options.listId,
        'aria-multiselectable': 'true',
        'aria-orientation': (_, options) => options.orientation,
        'aria-disabled': (state) => aria(isListDisabled(state)),
        'aria-readonly': (state) => aria(rootView(state)?.options.readOnly),
        'aria-required': (state, options) => {
          const root = rootView(state)
          return aria(listSideOf(options) === 'target' && root?.options.required)
        },
        'aria-invalid': (state, options) => {
          const root = rootView(state)
          return aria(
            listSideOf(options) === 'target' &&
              root?.state.field.valid === false &&
              !isTransferListDisabled(root.state, root.options),
          )
        },
        'aria-labelledby': (state, options) => rootView(state)?.state.labelIds[listSideOf(options)],
        'aria-describedby': (state, options) => {
          const root = rootView(state)
          const side = listSideOf(options)
          if (!root || !listSnapshotOf(state)?.empty[side]) return undefined
          return root.state.empties[side] === 0 ? undefined : options.emptyId
        },
        tabindex: (state, options) =>
          listSnapshotOf(state)?.empty[listSideOf(options)]
            ? isListDisabled(state)
              ? '-1'
              : '0'
            : undefined,
        'data-disabled': (state) => flag(isListDisabled(state)),
        'data-readonly': (state) => flag(rootView(state)?.options.readOnly),
        'data-multiple': '',
        'data-orientation': (_, options) => options.orientation,
        'data-side': (_, options) => listSideOf(options),
        'data-empty': (state, options) => flag(listSnapshotOf(state)?.empty[listSideOf(options)]),
        'data-filtered': (state, options) =>
          flag(listSnapshotOf(state)?.filtered[listSideOf(options)]),
        'data-drop-target': (state, options) => flag(isListDropTarget(state, options)),
      },
      on: {
        dragover: (event, part) =>
          rootControllerOf(part.state as TransferListListView)?.listDragOver(
            listSideOf(part.options as TransferListListFlags),
            event,
          ),
        dragleave: (event, part) =>
          rootControllerOf(part.state as TransferListListView)?.listDragLeave(
            listSideOf(part.options as TransferListListFlags),
            event,
          ),
        drop: (event, part) =>
          rootControllerOf(part.state as TransferListListView)?.listDrop(
            listSideOf(part.options as TransferListListFlags),
            event,
          ),
      },
      bind: (el, part) => {
        const state = part.state as TransferListListView & {
          link: { handle?: TransferListListHandle }
        }
        const controller = rootControllerOf(state)
        const options = () => part.options as TransferListListFlags
        const side = listSideOf(options())
        const lists = rootView(state)?.state.box.lists
        const handle = state.link.handle
        if (lists && handle) lists[side] = handle
        const stopName = (part.api as unknown as TransferListListApi).checkName(el, side)
        const stop = controller?.registerList(listSideOf(options()), el as HTMLElement, () => ({
          orientation: options().orientation as 'vertical' | 'horizontal',
          virtualized: options().virtualized,
          selectionControlled: (options() as { selection?: unknown }).selection !== undefined,
          hasSelectionChangeHandler: Boolean(options().hasSelectionChangeHandler),
          onItemHighlighted: options().onItemHighlighted as never,
        }))
        rootApiOf(state)?.sync()
        return () => {
          stopName()
          stop?.()
          if (lists && lists[side] === handle) delete lists[side]
        }
      },
      state: (state, options) => {
        const snapshot = listSnapshotOf(state)
        const side = listSideOf(options)
        const root = rootView(state)
        return {
          disabled: isListDisabled(state),
          readOnly: Boolean(root?.options.readOnly),
          required: false,
          multiple: true,
          orientation: options.orientation as ListboxOrientation,
          side,
          empty: Boolean(snapshot?.empty[side]),
          filtered: Boolean(snapshot?.filtered[side]),
          dropTarget: isListDropTarget(state, options),
        }
      },
    }),
    item: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        value: /* @__PURE__ */ opt.value<any>({ doc: 'The item, one of the Root’s `items`.' }),
        index: /* @__PURE__ */ opt.number({
          doc: 'The position of the item among the side’s shown items, when virtualized.',
        }),
      },
      attrs: {
        role: 'option',
        'aria-selected': (state, _, props) => String(isItemSelected(state, props)),
        'aria-disabled': (state, _, props) => aria(isItemDisabled(state, props)),
        'aria-posinset': (state, options, props) => {
          const { index } = positionOf(state, options, props)
          return index != null ? String(index + 1) : undefined
        },
        'aria-setsize': (state, options, props) => {
          const { count } = positionOf(state, options, props)
          return count != null ? String(count) : undefined
        },
        tabindex: (state, _, props) =>
          !isListDisabled(state) && state.tabStop.is(props.key) ? '0' : '-1',
        [ACTIVE_COMPOSITE_ITEM]: (state, _, props) => flag(isItemSelected(state, props)),
        'data-selected': (state, _, props) => flag(isItemSelected(state, props)),
        'data-highlighted': (state, _, props) => flag(state.highlighted.is(props.value ?? null)),
        'data-disabled': (state, _, props) => flag(isItemDisabled(state, props)),
        'data-side': (_, options) => listSideOf(options),
        draggable: (state, _, props) => {
          void rootView(state)?.options.allowDrag
          return rootControllerOf(state)?.isItemDraggable(props.value) ? 'true' : undefined
        },
        'data-dragging': (state, _, props) => flag(isDragging(state, props)),
        'data-drop-target': (state, options, props) =>
          dropTargetOf(state, options, props) ?? undefined,
      },
      on: {
        click: (event, part) =>
          rootControllerOf(part.state as TransferListListView)?.itemClick(
            listSideOf(part.options as TransferListListFlags),
            (part.props as ListItemProps).value,
            event,
          ),
        dblclick: (event, part) =>
          rootControllerOf(part.state as TransferListListView)?.itemDoubleClick(
            listSideOf(part.options as TransferListListFlags),
            (part.props as ListItemProps).value,
            event,
          ),
        dragstart: (event, part) =>
          rootControllerOf(part.state as TransferListListView)?.itemDragStart(
            listSideOf(part.options as TransferListListFlags),
            (part.props as ListItemProps).value,
            event,
          ),
        dragend: (_, part) => rootControllerOf(part.state as TransferListListView)?.itemDragEnd(),
      },
      bind: (el, part) => {
        const controller = rootControllerOf(part.state as TransferListListView)
        const side = listSideOf(part.options as TransferListListFlags)
        let value = (part.props as ListItemProps).value
        let stop = controller?.registerItem(side, el as HTMLElement, value)
        const stopProps = part.watchProps?.(() => {
          const next = (part.props as ListItemProps).value
          if (Object.is(next, value)) return
          value = next
          stop?.()
          stop = controller?.registerItem(side, el as HTMLElement, value)
        })
        return () => {
          stopProps?.()
          stop?.()
        }
      },
      state: (state, options, props) => ({
        disabled: isItemDisabled(state, props),
        selected: isItemSelected(state, props),
        highlighted: state.highlighted.is(props.value ?? null),
        side: listSideOf(options),
        dragging: isDragging(state, props),
        dropTarget: dropTargetOf(state, options, props),
      }),
    }),
    itemText: slot({}),
    itemIndicator: slot({
      props: {
        value: /* @__PURE__ */ opt.value<any>({ internal: true }),
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to keep the HTML element in the DOM when the item is not selected.',
        }),
        transitionStatus: /* @__PURE__ */ opt.value<'starting' | 'ending' | 'idle' | undefined>({
          internal: true,
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        'data-selected': (state, _, props) => flag(isItemSelected(state, props)),
        'data-starting-style': (_, __, props) => flag(props.transitionStatus === 'starting'),
        'data-ending-style': (_, __, props) => flag(props.transitionStatus === 'ending'),
      },
      present: (state, _, props) => Boolean(props.keepMounted) || isItemSelected(state, props),
      state: (state, _, props) => ({
        selected: isItemSelected(state, props),
        transitionStatus: props.transitionStatus,
      }),
    }),
  }),
})

/** The shown items of a List's side, in order: what the renderer renders an Item for. */
export const transferListShownOf = (state: TransferListListView, options: TransferListListFlags) =>
  shownOf(state, options)

/** Whether the List is disabled and read-only, as its hidden input renders them. */
export const isTransferListListDisabled = (state: TransferListListView) => isListDisabled(state)
export const isTransferListListReadOnly = (state: TransferListListView) =>
  Boolean(rootView(state)?.options.readOnly)

/** Whether `value` is selected in the List, as an ItemIndicator reads it. */
export const isTransferListItemSelected = (state: TransferListListView, value: unknown) =>
  isItemSelected(state, { value })

/** The element each part of a List renders as. */
export const transferListListTags = {
  root: 'div',
  item: 'div',
  itemText: 'div',
  itemIndicator: 'span',
} as const

export { SIDES as TRANSFER_LIST_SIDES }

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const transferListSamples = {
  value: [['Roof rack'], []],
  defaultValue: [undefined, ['Sunroof', 'Roof rack']],
  name: [undefined, 'extras'],
}

const transferListSide = (source: boolean): PartNode => ({
  part: source ? 'Source' : 'Target',
  children: [
    { part: 'Label', children: [source ? 'Available' : 'Chosen'] },
    {
      part: 'Filter',
      when: 'filters',
      props: {
        'aria-label': source ? 'Filter available' : 'Filter chosen',
        ...(source ? { defaultValue: 'seat' } : {}),
      },
    },
    {
      part: 'List',
      bind: source ? { defaultSelection: 'selection' } : {},
      fn: { args: ['$item'] },
      children: [
        {
          part: 'Item',
          bind: { key: '$item', value: '$item' },
          children: [
            { part: 'ItemText', children: [{ read: '$item' }] },
            { part: 'ItemIndicator', children: ['✓'] },
          ],
        },
      ],
    },
    { part: 'Empty', children: [source ? 'None available' : 'None chosen'] },
  ],
})

export const transferListTree: PartTree = {
  component: 'TransferList',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['Extras'] },
      {
        part: 'Root',
        keep: true,
        props: { items: ['Leather seats', 'Front seats heated', 'Sunroof', 'Roof rack'] },
        options: true,
        bind: {
          'aria-label': { when: '!field', value: 'Extras' },
          value: 'value',
          defaultValue: 'defaultValue',
          reorderable: 'reorderable',
        },
        handlers: { onValueChange: 'value?' },
        children: [
          transferListSide(true),
          { part: 'Action', props: { action: 'moveToTarget' }, children: ['Add'] },
          { part: 'Action', props: { action: 'moveAllToTarget' } },
          { part: 'Action', props: { action: 'moveToSource' }, children: ['Remove'] },
          { part: 'Action', props: { action: 'moveAllToSource' } },
          { part: 'Action', when: 'reorderable', props: { action: 'moveUp' }, children: ['Up'] },
          { part: 'Action', when: 'reorderable', props: { action: 'moveDown' } },
          transferListSide(false),
        ],
      },
      { part: 'Field.Description', children: ['Pick the extras'] },
    ],
  },
}
