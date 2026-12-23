import {
  REASONS,
  compareItemEquality,
  createChangeEventDetails,
  defaultItemEquality,
  getListboxAriaProps,
  getSelectFieldStringValue,
  hasSelectedValue,
  isListboxEmpty,
  isListboxItemSelected,
  isSelectedValueDirty,
  stringifyAsValue,
  getListboxItemAriaProps,
} from '@hamur/ui-core'
import type { ItemEqualityComparer, ListboxOrientation, Props } from '@hamur/ui-core'
import { definePrimitive, defineOptions, fieldControl, opt } from '@hamur/ui-core/primitive/index'
import type {
  AnyInstance,
  FieldState,
  Keyed,
  ResolvedOptions,
} from '@hamur/ui-core/primitive/index'
import { contains } from '@hamur/ui-utils/shadowDom'
import { ACTIVE_COMPOSITE_ITEM } from './popups/compositeRoot'
import { warn } from '@hamur/ui-utils/warn'
import { Timeout } from './popups/timeout'
import { eventsAfterParts } from './keys-after-rows'
import { ListboxEngine, listboxRoot } from './listbox-engine'
import type {
  ListboxCommitReason,
  ListboxEngineParams,
  ListboxHighlightDetails,
  ListboxRootApi,
} from './listbox-engine'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldKind } from './primitive/groupField'
import { rovingFocusRoot, rovingFocusSlots } from './roving-focus'
import type { RovingFocusRootApi, RovingFocusSlotsApi } from './roving-focus'
import { createVirtualizerRegistry, withVirtualizerHighlight } from './virtualizer-host'
import type { VirtualizerRegistry } from './virtualizer-host'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export * from './listbox-engine'

/** The listbox engine under the name the renderers not yet on the primitive use. */
export const ListboxController = ListboxEngine
export type ListboxController = ListboxEngine
export type ListboxControllerParams = ListboxEngineParams

export interface ListboxRootPropsOptions {
  controller: ListboxController
  id: string | undefined
  labelledBy: string | undefined
  multiple: boolean
  orientation: ListboxOrientation
  disabled: boolean | undefined
  readOnly: boolean | undefined
  required: boolean | undefined
  /** Whether Field validates on blur. */
  validateOnBlur: boolean
  value: unknown
  setFieldTouched(touched: boolean): void
  setFieldFocused(focused: boolean): void
  commitValidation(value: unknown): void
}

/** The props of the root element: ARIA attributes, keyboard handling and Field touched/focus. */
export function getListboxRootProps(options: ListboxRootPropsOptions): Props {
  const { controller } = options
  return {
    ...getListboxAriaProps(options),
    onKeyDown: controller.onKeyDown,
    onFocus() {
      options.setFieldFocused(true)
    },
    onBlur(event: any) {
      if (!contains(event.currentTarget, event.relatedTarget)) {
        controller.onBlur(event)
        options.setFieldTouched(true)
        options.setFieldFocused(false)

        if (options.validateOnBlur) {
          options.commitValidation(options.value)
        }
      }
    },
  }
}

export interface ListboxItemPropsOptions {
  controller: ListboxController
  id: string | undefined
  selected: boolean
  disabled: boolean
  /** Whether the whole listbox is disabled: no item holds a tab stop then. */
  rootDisabled: boolean
  /** The item's value: a virtualized list finds its position in `items` by it. */
  value?: unknown
  /** The zero-based position in the full list when only some items are rendered. */
  index?: number | undefined
  /** The size of the full list when only some items are rendered. */
  count?: number | undefined
  setHighlighted(highlighted: boolean): void
}

/**
 * The props of an item. `tabIndex` and the focus handler that moves the tab stop come from the
 * composite item, which skips a disabled item through `aria-disabled`.
 */
export function getListboxItemProps(options: ListboxItemPropsOptions): Props {
  const { controller, selected, disabled } = options
  return {
    ...getListboxItemAriaProps({
      id: options.id,
      selected,
      disabled,
      ...controller.getItemPosition(options.value, options.index, options.count),
    }),
    // A selected item holds the tab stop when the listbox is first reached.
    [ACTIVE_COMPOSITE_ITEM]: selected ? '' : undefined,
    ...(options.rootDisabled ? { tabIndex: -1 } : {}),
    onClick(event: any) {
      controller.pressItem(event.currentTarget, event.nativeEvent ?? event)
    },
    onFocus(event: any) {
      controller.onItemFocus(event.currentTarget)
      options.setHighlighted(true)
    },
    onBlur() {
      options.setHighlighted(false)
    },
  }
}

/**
 * What the root renders for forms: the nameless hidden input that carries the value (single) or
 * native `required` validation, and one `<input type="hidden">` per value (multiple). The
 * adapter only spreads these onto elements.
 */
export function getListboxHiddenInputs(options: {
  value: unknown
  multiple: boolean
  /** The Field's name, else the `name` prop. */
  name: string | undefined
  /** The generated or given id of the root. */
  id: string | undefined
  required: boolean
  itemToStringValue: ((itemValue: any) => string) | undefined
}) {
  const { value, multiple, name, id, required, itemToStringValue } = options
  const filled = hasSelectedValue(value, multiple ? 'multiple' : 'single', itemToStringValue)
  const inputName = multiple ? undefined : name
  return {
    /** The shared input: `name` only when single. */
    input: {
      id: id && inputName == null ? `${id}-hidden-input` : undefined,
      name: inputName,
      value: multiple ? '' : stringifyAsValue(value, itemToStringValue),
      required: required && !(multiple && filled),
    },
    /** One entry per selected value when multiple and named. */
    entries:
      multiple && Array.isArray(value) && name
        ? value.map((entry) => {
            const serialized = stringifyAsValue(entry, itemToStringValue)
            return { key: serialized, name, value: serialized }
          })
        : [],
    /** What the Field reads as the control's value. */
    fieldValue: getSelectFieldStringValue(value, multiple, itemToStringValue),
    /** Whether the Field counts the listbox as filled. */
    filled,
  }
}

const NAME_WARNING =
  'A Listbox has no accessible name. Add `aria-label` or `aria-labelledby` to <Listbox.Root>, ' +
  'or render it inside <Field.Root> with a <Field.Label>, so screen readers can announce it.'

/**
 * The development warning for a listbox without an accessible name. A Field.Label registers its
 * id after the first commit, so the warning waits a tick and is dropped if a name shows up.
 */
export class ListboxNameCheck {
  private timeout = new Timeout()

  /** Call after every commit with whatever names the listbox (label id, legend id, aria-*). */
  check(accessibleName: unknown) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (accessibleName) {
      this.timeout.clear()
      return
    }
    this.timeout.start(0, () => warn(NAME_WARNING))
  }

  dispose() {
    this.timeout.clear()
  }
}

/** The event details of a value change: `pointer` for a click, `keyboard` for a key. */
export function createListboxChangeDetails(reason: ListboxCommitReason, event: Event) {
  return createChangeEventDetails(reason === 'pointer' ? REASONS.pointer : REASONS.keyboard, event)
}

const listboxOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown, ListboxReason>({
    controlled: true,
    reasons: [REASONS.pointer, REASONS.keyboard],
    doc: 'The value of the listbox. Use when controlled.\nAn array when `multiple` is `true`.',
  }),
  multiple: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether multiple items can be selected.',
  }),
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the component should ignore user interaction.',
  }),
  readOnly: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user should be unable to change the selection.\nItems can still be focused and navigated.',
  }),
  required: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the user must choose a value before submitting a form.',
  }),
  disallowEmptySelection: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the last selected item of a `multiple` listbox cannot be deselected, so the listbox\nis never empty once an item is selected. Select All then does not clear the selection either.\nOnly has an effect with `multiple`: a single listbox never deselects on a repeated press, like\na native `<select>`.',
  }),
  highlightedValue: /* @__PURE__ */ opt.value<unknown>({
    doc: 'The value of the highlighted item (the one that holds focus). When it changes while focus is\ninside the listbox, focus moves to that item. It never moves focus into the listbox.',
  }),
  onHighlightChange: /* @__PURE__ */ opt.callback<(value: unknown) => void>({
    doc: 'Event handler called when the highlighted item changes. `null` when focus leaves the listbox.',
  }),
  name: /* @__PURE__ */ opt.string({ doc: 'Identifies the field when a form is submitted.' }),
  form: /* @__PURE__ */ opt.string({
    doc: 'Identifies the form that owns the hidden input.\nUseful when the listbox is rendered outside the form.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'vertical',
    doc: 'The orientation of the listbox. Arrow keys follow it.',
  }),
  loopFocus: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether to loop keyboard focus back to the first item when the end of the list is reached\nwhile using the arrow keys.',
  }),
  isItemEqualToValue: /* @__PURE__ */ opt.callback<ItemEqualityComparer>({
    doc: 'Custom comparison logic used to determine if an item value matches the current value.\nUseful when item values are objects without matching referentially.\nDefaults to `Object.is` comparison.',
  }),
  itemToStringValue: /* @__PURE__ */ opt.callback<(itemValue: any) => string>({
    doc: 'When the item values are objects, this function converts the object value to a string\nrepresentation for form submission.',
  }),
  items: /* @__PURE__ */ opt.value<readonly unknown[]>({
    doc: 'Every item of the list, mounted or not. Read when `virtualized`: Home, End, Page Up, Page\nDown, `loopFocus`, typeahead, Shift ranges and Select All then work on `items` by index.\nItems are the item `value`s (strings, numbers or objects).',
  }),
  virtualized: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the items are rendered by an external virtualizer, so only some of `items` are\nmounted. Needs `items`. Give each `Listbox.Item` its `index`; `aria-posinset` and\n`aria-setsize` follow from it.',
  }),
  itemToStringLabel: /* @__PURE__ */ opt.callback<(itemValue: any) => string>({
    doc: 'When the items are objects, converts an item to the text typeahead matches. Strings and\nnumbers are matched as they are. Only used with `virtualized`.',
  }),
  isItemDisabled: /* @__PURE__ */ opt.callback<(itemValue: any) => boolean>({
    doc: 'Whether an item of `items` is disabled, for items that are not mounted. A mounted\n`Listbox.Item` uses its own `disabled`. Only used with `virtualized`.',
  }),
  onItemHighlighted: /* @__PURE__ */ opt.callback<
    (itemValue: unknown, eventDetails: ListboxHighlightDetails) => void
  >({
    doc: 'Virtualized only: called when keyboard navigation (or `highlightedValue`) is about to move\nfocus to the item at `details.index`, which may not be mounted. Scroll it into view; focus\nmoves to it as soon as its `Listbox.Item` mounts. Works like `onItemHighlighted` of Combobox.',
  }),
  inputRef: /* @__PURE__ */ opt.value<unknown>({
    doc: 'A ref to access the hidden input element.',
  }),
})

type ListboxReason = typeof REASONS.pointer | typeof REASONS.keyboard
type ListboxTransitionStatus = 'starting' | 'ending' | 'idle' | undefined

export type ListboxFlags = ResolvedOptions<typeof listboxOptions>
export interface ListboxView {
  readonly value: unknown
  readonly field: FieldState
  readonly highlighted: Keyed<unknown>
  readonly selected: Keyed<unknown>
  readonly tabStop: Keyed<unknown>
  readonly rtl: boolean
  /** The number of mounted items, `null` until they had a chance to register. */
  readonly itemCount: number | null
  /** Whether an enabled Virtualizer is registered with the list. */
  readonly hostActive: boolean
}

export interface ListboxApi extends ListboxRootApi, RovingFocusRootApi, RovingFocusSlotsApi {
  /** The list's Virtualizer registry, which a renderer's Virtualizer host channel shares. */
  readonly virtualizer: VirtualizerRegistry
  /** Moves focus to the item that holds the tab stop (the hidden input's focus). */
  focusTabStop(): void
  setItemCount(count: number): void
  setValue(value: unknown, reason: ListboxReason, event: Event): void
}

/** The value as the parts read it: `null`, or an empty list when multiple, while unset. */
export const listboxValueOf = (state: ListboxView, options: ListboxFlags) =>
  // One empty list, so a reader that compares values sees no change.
  state.value ?? (options.multiple ? NO_VALUES : null)
const NO_VALUES: readonly unknown[] = []
const valueOf = listboxValueOf
/** Whether the listbox, or its Field, is disabled. */
export const isListboxDisabled = (state: ListboxView, options: ListboxFlags) =>
  Boolean(state.field.disabled || options.disabled)
/** Whether the list works on `items` by index (a virtualized list). */
const isWindowed = (state: ListboxView, options: ListboxFlags) =>
  (options.virtualized || state.hostActive) && options.items != null
const comparerOf = (options: ListboxFlags) => options.isItemEqualToValue ?? defaultItemEquality
// A renderer holds the registry its Virtualizer registers with, so an api built again after a
// StrictMode destroy and keep keeps it.
const registries = new WeakMap<object, VirtualizerRegistry>()
const registryOf = (instance: object) => {
  let registry = registries.get(instance)
  if (!registry) {
    registry = createVirtualizerRegistry()
    registries.set(instance, registry)
  }
  return registry
}

interface ListboxItemProps {
  readonly key?: unknown
  readonly value?: unknown
  readonly label?: string | undefined
  readonly index?: number | undefined
  readonly count?: number | undefined
  readonly disabled?: boolean | undefined
}

/** Whether the item with these props is selected: a keyed read unless `isItemEqualToValue` is set. */
const isItemSelected = (state: ListboxView, options: ListboxFlags, props: ListboxItemProps) =>
  options.isItemEqualToValue
    ? isListboxItemSelected(
        valueOf(state, options),
        props.value ?? null,
        options.multiple,
        comparerOf(options),
      )
    : state.selected.has(props.value ?? null)
/** Whether the item of `value` is selected, read as an item part reads it. */
export const isListboxValueSelected = (
  _state: ListboxView,
  options: ListboxFlags,
  value: unknown,
  selected: unknown,
) => isListboxItemSelected(selected, value ?? null, options.multiple, comparerOf(options))
const isItemDisabled = (state: ListboxView, options: ListboxFlags, props: ListboxItemProps) =>
  isListboxDisabled(state, options) || Boolean(props.disabled)
const positionOf = (state: ListboxView, options: ListboxFlags, props: ListboxItemProps) => {
  if (!isWindowed(state, options)) return { index: props.index, count: props.count }
  const items = options.items!
  const comparer = comparerOf(options)
  return {
    index:
      props.index ?? items.findIndex((entry) => compareItemEquality(entry, props.value, comparer)),
    count: props.count ?? items.length,
  }
}
const isEmpty = (state: ListboxView, options: ListboxFlags) =>
  isListboxEmpty({
    virtualized: options.virtualized || state.hostActive,
    items: options.items,
    itemCount: state.itemCount,
  })

const flag = (value: boolean | undefined) => (value ? '' : undefined)
const aria = (value: boolean | undefined) => (value ? 'true' : undefined)

type ListboxField = Pick<FieldLike, 'setTouched' | 'setFocused' | 'validationMode' | 'validation'>

function listboxFieldKind(instance: AnyInstance): GroupFieldKind {
  const state = () => instance.state as unknown as ListboxView
  const options = () => instance.options as unknown as ListboxFlags
  return {
    value: () => valueOf(state(), options()),
    registration: (_, __, disabled) => ({ enabled: !disabled, name: options().name }),
    formValue: (value) =>
      getSelectFieldStringValue(value, options().multiple, options().itemToStringValue),
    filled: (value) =>
      hasSelectedValue(
        value,
        options().multiple ? 'multiple' : 'single',
        options().itemToStringValue,
      ),
    dirty: (value, initialValue) =>
      isSelectedValueDirty(value, initialValue, comparerOf(options())),
    fillsOnMount: true,
    clearsControlId: false,
    errorsName: (_, field) => field.name ?? options().name,
  }
}

/** A Listbox's side of its Field (`GroupFieldLink`): the list is the Field's control. */
export class ListboxFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, listboxFieldKind(instance))
  }
}

/**
 * Listbox as a primitive (01 · The primitive): an always visible list of options on the listbox
 * engine (BN-451) and a roving focus over its mounted items. The items are repeated slots told
 * apart by their `key`; each reads its selection and highlight as `.has(value)` and `.is(value)`,
 * so a highlight move renders the two items whose answer changed. A virtualized list (`items`
 * with `virtualized`, or an enabled Virtualizer) navigates `items` by index. The list is its
 * Field's control (`ListboxFieldLink`).
 */
export const listboxPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'listbox',
  options: listboxOptions,
  uses: [
    /* @__PURE__ */ listboxRoot({
      params: (state: ListboxView, options: ListboxFlags, api: ListboxApi) => ({
        multiple: options.multiple,
        readOnly: options.readOnly,
        disabled: isListboxDisabled(state, options),
        orientation: options.orientation,
        loopFocus: options.loopFocus,
        direction: state.rtl ? 'rtl' : 'ltr',
        isItemEqualToValue: comparerOf(options),
        disallowEmptySelection: options.disallowEmptySelection,
        items: options.items,
        virtualized: options.virtualized || state.hostActive,
        itemToStringLabel: options.itemToStringLabel,
        isItemDisabled: options.isItemDisabled,
        onItemHighlighted: withVirtualizerHighlight(api.virtualizer, options.onItemHighlighted),
        onHighlightChange: options.onHighlightChange,
        onItemsChange: (count) => api.setItemCount(count),
        commit: (value, reason, event) =>
          api.setValue(value, reason === 'pointer' ? REASONS.pointer : REASONS.keyboard, event),
      }),
      value: valueOf,
      meta: (state: ListboxView, options: ListboxFlags, props: ListboxItemProps) => ({
        value: props.value ?? null,
        disabled: isItemDisabled(state, options, props),
        label: props.label,
        index: props.index,
      }),
    }),
    /* @__PURE__ */ rovingFocusRoot({
      params: (state: ListboxView, options: ListboxFlags) => {
        const windowed = isWindowed(state, options)
        return {
          orientation: options.orientation,
          // A virtualized list navigates by index in the engine; the group knows the mounted rows.
          loopFocus: options.loopFocus && !windowed,
          enableHomeAndEndKeys: !windowed,
        }
      },
    }),
    /* @__PURE__ */ rovingFocusSlots({ slots: ['item'] }),
    // The list moves its own roving focus: an item's handler that prevents a key stops the list's.
    /* @__PURE__ */ eventsAfterParts({ root: ['keydown'] }),
    /* @__PURE__ */ fieldControl({
      formReset: true,
      value: valueOf,
      disabled: isListboxDisabled,
    }),
  ],
  state: () => ({ itemCount: null as number | null, hostActive: false }),
  api: (context) => {
    const { instance } = context
    const api = () => instance.api as unknown as ListboxApi
    const virtualizer = registryOf(instance)
    const syncHost = () => context.set('hostActive', virtualizer.isActive())
    context.own(virtualizer.subscribe(syncHost))
    if (virtualizer.isActive()) syncHost()
    let highlighted: unknown
    context.own(
      instance.watch((tracker) => {
        const next = (instance.view(tracker).options as ListboxFlags).highlightedValue
        if (Object.is(next, highlighted)) return
        highlighted = next
        // Items register while the tree commits; the move waits for them.
        queueMicrotask(() => instance.destroyed || api().listbox.highlightValue(highlighted))
      }),
    )
    return {
      virtualizer,
      setItemCount: (count: number) => context.set('itemCount', count),
      setValue: (value: unknown, reason: ListboxReason, event: Event) =>
        void context.change('value', value, { reason, event }),
      focusTabStop: () => api().listbox.focusTabStop(),
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'listbox',
        // The list's `id` is the author's.
        id: () => undefined,
        'aria-multiselectable': (_, options) => aria(options.multiple),
        'aria-orientation': (_, options) => options.orientation,
        'aria-disabled': (state, options) => aria(isListboxDisabled(state, options)),
        'aria-readonly': (_, options) => aria(options.readOnly),
        'aria-required': (_, options) => aria(options.required),
        'data-disabled': (state, options) => flag(isListboxDisabled(state, options)),
        'data-readonly': (_, options) => flag(options.readOnly),
        'data-required': (_, options) => flag(options.required),
        'data-multiple': (_, options) => flag(options.multiple),
        'data-orientation': (_, options) => options.orientation,
        'data-empty': (state, options) => flag(isEmpty(state, options)),
      },
      // The items registered while the tree committed, before the list's element.
      bind: (_, { api }) => api.setItemCount(api.listbox.size),
      on: {
        focusin(_, { api }) {
          ;(api.fieldScope() as ListboxField | undefined)?.setFocused(true)
        },
        focusout(event, { el, api, state, options }) {
          if (contains(el, event.relatedTarget as Element | null)) return
          const field = api.fieldScope() as ListboxField | undefined
          field?.setTouched(true)
          field?.setFocused(false)
          if (field?.validationMode === 'onBlur') field.validation.commit(valueOf(state, options))
        },
      },
      state: (state, options) => ({
        disabled: isListboxDisabled(state, options),
        readOnly: options.readOnly,
        required: options.required,
        multiple: options.multiple,
        orientation: options.orientation as ListboxOrientation,
        empty: isEmpty(state, options),
      }),
    }),
    item: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        value: /* @__PURE__ */ opt.value<any>({
          default: null,
          doc: 'A unique value that identifies this item. Compared with the listbox value.',
        }),
        label: /* @__PURE__ */ opt.string({
          doc: "Overrides the text that typeahead matches. By default the item's text content.",
        }),
        index: /* @__PURE__ */ opt.number({
          doc: 'The zero-based position of the item in the full list. Set it when only some items are\nrendered (a virtualized list): it becomes `aria-posinset` and tells the listbox which item\nthis is. Without it a virtualized list finds the position by value in `items`.',
        }),
        count: /* @__PURE__ */ opt.number({
          doc: 'The size of the full list, for `aria-setsize`. A virtualized list takes it from `items`.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the component should ignore user interaction.',
        }),
      },
      attrs: {
        role: 'option',
        'aria-selected': (state, options, props) => String(isItemSelected(state, options, props)),
        'aria-disabled': (state, options, props) => aria(isItemDisabled(state, options, props)),
        'aria-posinset': (state, options, props) => {
          const { index } = positionOf(state, options, props)
          return index != null ? String(index + 1) : undefined
        },
        'aria-setsize': (state, options, props) => {
          const { count } = positionOf(state, options, props)
          return count != null ? String(count) : undefined
        },
        tabindex: (state, options, props) =>
          !isListboxDisabled(state, options) && state.tabStop.is(props.key) ? '0' : '-1',
        // A selected item holds the tab stop when the listbox is first reached.
        [ACTIVE_COMPOSITE_ITEM]: (state, options, props) =>
          flag(isItemSelected(state, options, props)),
        'data-selected': (state, options, props) => flag(isItemSelected(state, options, props)),
        'data-highlighted': (state, _, props) => flag(state.highlighted.is(props.value ?? null)),
        'data-disabled': (state, options, props) => flag(isItemDisabled(state, options, props)),
      },
      state: (state, options, props) => ({
        disabled: isItemDisabled(state, options, props),
        selected: isItemSelected(state, options, props),
        highlighted: state.highlighted.is(props.value ?? null),
      }),
    }),
    itemIndicator: slot({
      props: {
        value: /* @__PURE__ */ opt.value<any>({
          internal: true,
          doc: "The item's value (the renderer fills it).",
        }),
        keepMounted: /* @__PURE__ */ opt.boolean({
          doc: 'Whether to keep the HTML element in the DOM when the item is not selected.',
        }),
        transitionStatus: /* @__PURE__ */ opt.value<ListboxTransitionStatus>({
          internal: true,
          doc: "The indicator's enter or exit (the renderer fills it and keeps it mounted meanwhile).",
        }),
      },
      attrs: {
        'aria-hidden': 'true',
        'data-selected': (state, options, props) => flag(isItemSelected(state, options, props)),
        'data-starting-style': (_, __, props) => flag(props.transitionStatus === 'starting'),
        'data-ending-style': (_, __, props) => flag(props.transitionStatus === 'ending'),
      },
      present: (state, options, props) =>
        Boolean(props.keepMounted) || isItemSelected(state, options, props),
      state: (state, options, props) => ({
        selected: isItemSelected(state, options, props),
        transitionStatus: props.transitionStatus,
      }),
    }),
    itemText: slot({}),
    group: slot({
      props: {
        labelId: /* @__PURE__ */ opt.string({
          internal: true,
          doc: "The id of the group's label (the renderer fills it).",
        }),
      },
      attrs: { role: 'group', 'aria-labelledby': (_, __, props) => props.labelId },
    }),
    groupLabel: slot({ attrs: { 'aria-hidden': 'true' } }),
    separator: slot({
      props: {
        orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
          default: 'horizontal',
          doc: 'The orientation of the separator.',
        }),
      },
      attrs: {
        role: 'presentation',
        'data-orientation': (_, __, props) => props.orientation,
      },
      state: (_, __, props) => ({ orientation: props.orientation as ListboxOrientation }),
    }),
    empty: slot({ present: isEmpty }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const listboxTags = {
  root: 'div',
  item: 'div',
  itemIndicator: 'span',
  itemText: 'div',
  group: 'div',
  groupLabel: 'div',
  separator: 'div',
  empty: 'div',
} as const

const FIELD_ATTRIBUTES = [
  'data-touched',
  'data-dirty',
  'data-filled',
  'data-focused',
  'data-valid',
  'data-invalid',
]
const CHILDREN = { children: { type: 'React.ReactNode', description: '' } }
const VALUE_FN = '((itemValue: Value) => string)'

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const listboxDocs = {
  component: 'Listbox',
  source: 'packages/ui-dom/src/listbox.ts',
  parts: {
    Empty: {
      slot: 'empty',
      export: 'ListboxEmpty',
      description:
        'Content shown while the listbox has no items. Renders nothing otherwise.\nIt has no ARIA role, since only options and groups may sit inside a listbox.\nRenders a `<div>` element.',
    },
    Group: {
      slot: 'group',
      export: 'ListboxGroup',
      description:
        'Groups related listbox items with the corresponding label.\nRenders a `<div>` element.',
    },
    GroupLabel: {
      slot: 'groupLabel',
      export: 'ListboxGroupLabel',
      description:
        'An accessible label that is automatically associated with its parent group.\nRenders a `<div>` element.',
      accepted: ['id'],
    },
    Item: {
      slot: 'item',
      export: 'ListboxItem',
      description: 'An individual option in the listbox.\nRenders a `<div>` element.',
      props: { ...CHILDREN, value: { type: 'any' } },
      attributes: {
        'data-selected': 'Present when the listbox item is selected.',
        'data-highlighted': 'Present when the listbox item is highlighted (holds focus).',
        'data-disabled': 'Present when the listbox item is disabled.',
      },
      internal: ['data-composite-item-active'],
      accepted: ['id'],
    },
    ItemIndicator: {
      internal: ['data-selected'],
      slot: 'itemIndicator',
      export: 'ListboxItemIndicator',
      description: 'Indicates whether the listbox item is selected.\nRenders a `<span>` element.',
      props: CHILDREN,
      helper: ['data-starting-style', 'data-ending-style'],
      attributes: {
        'data-starting-style': 'Present when the indicator begins animating in.',
        'data-ending-style': 'Present when the indicator is animating out.',
      },
    },
    ItemText: {
      slot: 'itemText',
      export: 'ListboxItemText',
      description: 'A text label of the listbox item.\nRenders a `<div>` element.',
    },
    Root: {
      slot: 'root',
      export: 'ListboxRoot',
      description:
        'Groups all parts of an always visible list of options.\nRenders a `<div>` element.',
      options: true,
      props: {
        value: { type: 'ListboxInputValue<Value, Multiple> | null' },
        defaultValue: {
          type: 'ListboxInputValue<Value, Multiple> | null',
          description: "The uncontrolled value of the listbox when it's initially rendered.",
        },
        onValueChange: {
          type: '((value: ListboxOutputValue<Value, Multiple>, eventDetails: ListboxRootChangeEventDetails) => void)',
          description: 'Event handler called when the value changes.',
        },
        multiple: { type: 'Multiple' },
        highlightedValue: { type: 'Value | null' },
        onHighlightChange: { type: '((value: Value | null) => void)' },
        orientation: { type: 'Orientation' },
        isItemEqualToValue: { type: '((itemValue: Value, value: Value) => boolean)' },
        itemToStringValue: { type: VALUE_FN },
        items: { type: 'readonly Value[]' },
        itemToStringLabel: { type: VALUE_FN },
        isItemDisabled: { type: '((itemValue: Value) => boolean)' },
        onItemHighlighted: {
          type: '((itemValue: Value, eventDetails: ListboxRootHighlightEventDetails) => void)',
        },
        inputRef: { type: 'React.Ref<HTMLInputElement>' },
      },
      attributes: {
        'data-disabled': 'Present when the listbox is disabled.',
        'data-readonly': 'Present when the listbox does not allow changing the selection.',
        'data-required': 'Present when the listbox is required.',
        'data-multiple': 'Present when the listbox allows multiple selected items.',
        'data-orientation': 'Indicates the orientation of the listbox.',
        'data-empty': 'Present when the listbox has no items.',
      },
      internal: FIELD_ATTRIBUTES,
      accepted: ['id'],
    },
    Separator: {
      slot: 'separator',
      export: 'ListboxSeparator',
      description: 'A visual separator between items or groups.\nRenders a `<div>` element.',
      props: { orientation: { type: 'Orientation' } },
      attributes: { 'data-orientation': 'Indicates the orientation of the separator.' },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const listboxSamples = {
  value: ['a', 'c'],
  defaultValue: [undefined, 'b'],
  name: [undefined, 'letter'],
}

export const listboxTree: PartTree = {
  component: 'Listbox',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'Item',
        props: { value: 'a' },
        children: [
          { part: 'ItemText', children: ['a'] },
          { part: 'ItemIndicator', bind: { keepMounted: 'keepMounted' } },
        ],
      },
      {
        part: 'Item',
        props: { value: 'b' },
        bind: { disabled: 'itemDisabled' },
        children: [
          { part: 'ItemText', children: ['b'] },
          { part: 'ItemIndicator', bind: { keepMounted: 'keepMounted' } },
        ],
      },
      {
        part: 'Group',
        children: [
          { part: 'GroupLabel', children: ['More'] },
          {
            part: 'Item',
            props: { value: 'c' },
            children: [{ part: 'ItemText', children: ['c'] }],
          },
        ],
      },
      { part: 'Separator' },
      { part: 'Empty', children: ['None'] },
    ],
  },
}
