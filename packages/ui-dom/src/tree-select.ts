import type { PartNode, PartTree } from '@hamur/ui-core/primitive/index'
import {
  REASONS,
  createChangeEventDetails,
  defaultItemEquality,
  getTreeSelectTriggerAriaProps,
  getTreeSelectValueText,
  getTreeSelectedValues,
  isComposingKeyEvent,
  isTreeDirty,
  isTreeFilled,
  shouldTreeSelectCloseOnSelect,
} from '@hamur/ui-core'
import {
  defineOptions,
  definePrimitive,
  fieldControl,
  opt,
  pressable,
} from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Context, PartContext } from '@hamur/ui-core/primitive/index'
import {
  TreeNameCheck,
  createTreeApi,
  getTreeHiddenInputs,
  isTreeDisabled,
  treeControllerOf,
  treeGroupPrimitive,
  treeGroupTags,
  treeOptions,
  treeSlots,
  treeState,
  treeValueOf,
} from './tree'
import type { TreeApi, TreeBox, TreeController, TreeOptions, TreeView } from './tree'
import { getFilter } from './filter'
import { keysAfterRowsOn } from './keys-after-rows'
import type { PickerPopover } from './picker-primitive'
import type { FieldLike } from './primitive/fieldControl'
import { GroupFieldLink } from './primitive/groupField'
import type { GroupFieldInput, GroupFieldKind } from './primitive/groupField'

/**
 * The DOM glue of TreeSelect on top of Tree's controller and the popup shell: the trigger's
 * combobox attributes and its opening keys, the input's key routing (the caret rule of the Menu
 * filter: Left and Right act on the tree only at the text's edge), `aria-activedescendant`, where
 * focus goes on open, and the value text.
 */

/** Whether a key in the popup closes it as focus leaves: Tab, as Select's popup. */
export function isTreeSelectTabOut(event: { key: string; defaultPrevented: boolean }) {
  return !event.defaultPrevented && event.key === 'Tab'
}

/** The text of the selected value, as TreeSelect.Value shows it without a children function. */
export function getTreeSelectValueDisplay(options: {
  controller: TreeController
  value: unknown
  multiple: boolean
  itemToStringLabel?: ((item: any) => string) | undefined
}) {
  const values = getTreeSelectedValues(options.value, options.multiple)
  return getTreeSelectValueText(values, {
    getRegisteredLabel: (value) => options.controller.getItemText(value),
    itemToStringLabel: options.itemToStringLabel,
  })
}

/**
 * Where focus goes when the popup opens without an input: the selected visible item, else the
 * nearest visible ancestor of the selection, else the first item (the tree's first-entry rules).
 */
export function getTreeSelectInitialFocus(controller: TreeController): HTMLElement | null {
  controller.resetFocus()
  return controller.getTabStopElement()
}

/** What a TreeSelect instance keeps beside the tree's box. */
export interface TreeSelectBox extends TreeBox {
  trigger: HTMLElement | null
  input: HTMLInputElement | null
  nameCheck?: TreeNameCheck | undefined
  triggerView?: TriggerView | undefined
}

/** The state as the attributes read it: the tree's, the Input's text and what names the parts. */
export interface TreeSelectView extends Omit<TreeView, 'box'> {
  readonly box: TreeSelectBox
  readonly inputValue: string
  /** Whether a TreeSelect.Input is bound: it filters the tree and keeps focus. */
  readonly hasInput: boolean
  /** The id of the bound TreeSelect.Tree, which the Trigger and the Input control. */
  readonly treeId: string | undefined
  /** The Field label's id. */
  readonly labelledBy: string | undefined
  /** The Field description's id. */
  readonly describedBy: string | undefined
}

type TreeSelectFilterFn = (
  item: any,
  query: string,
  itemToString?: (item: any) => string,
) => boolean

/** The resolved options: the tree's that TreeSelect has, the Popover's open state, the Input's. */
export interface TreeSelectOptions extends TreeOptions {
  readonly open: boolean
  readonly popover?: PickerPopover | undefined
  readonly inputValue: string
  readonly defaultInputValue?: string | undefined
  readonly onInputValueChange?: ((value: string, details: any) => void) | undefined
  readonly filter?: TreeSelectFilterFn | null | undefined
}

/** The api of an instance: the tree's, and the picker's around it. */
export interface TreeSelectApi extends TreeApi {
  /**
   * An open request around the author's handler: a disabled tree select opens no popup (canceled,
   * `notify` not called); closing touches the Field.
   */
  openChange(
    open: boolean,
    details: { reason: string; event?: Event; cancel(): void; readonly isCanceled: boolean },
    notify?: ((open: boolean, details: any) => void) | undefined,
  ): void
  /** The Trigger's element: the Field's control. */
  setTrigger(element: HTMLElement | null): void
  /** A key on the Trigger: Down and Up open the popup; `disabled` is the Trigger's own. */
  triggerKeyDown(event: KeyboardEvent, disabled?: boolean | undefined): void
  /** A key in the Popup, after the author's handlers: Tab closes it. */
  popupKeyDown(event: KeyboardEvent): void
  /** The value is emptied (TreeSelect.Clear). */
  clear(event: Event): void
  setNames(labelledBy: string | undefined, describedBy: string | undefined): void
  /** The Field's setters and validation (`fieldControl`'s api). */
  fieldScope(): unknown
}

const selectFlag = (value: unknown) => (value ? '' : undefined)
const viewOf = (instance: AnyInstance) =>
  [
    instance.state as unknown as TreeSelectView,
    instance.options as unknown as TreeSelectOptions,
  ] as const
const selectApiOf = (part: { api: unknown }) => part.api as TreeSelectApi
const isSelectDisabled = (state: TreeSelectView, options: TreeSelectOptions) =>
  isTreeDisabled(state as unknown as TreeView, options)
const treeSelectValueOf = (state: TreeSelectView, options: TreeSelectOptions) =>
  treeValueOf(state as unknown as TreeView, options)
const controllerOf = (state: TreeSelectView, options: TreeSelectOptions) =>
  treeControllerOf(state as unknown as TreeView, options)

const matchOf = (filter: TreeSelectFilterFn | null | undefined) => {
  if (filter === null) return null
  const contains = filter ?? getFilter().contains
  return (text: string, query: string, value: unknown) => contains(value, query, () => text)
}

/** Whether the Input's query filters the tree: an Input with text, and `filter` not `null`. */
const isFiltering = (state: TreeSelectView, options: TreeSelectOptions) =>
  state.hasInput && state.inputValue !== '' && options.filter !== null

/**
 * The tree's options its controller reads, derived from the tree select's: the focus stays in
 * the Input while one is bound, the Input's text filters the items, and a press on an item closes
 * a single tree select.
 */
function adaptTreeOptions() {
  const adapted = new WeakMap<object, TreeOptions>()
  return (state: TreeView, given: TreeOptions) => {
    let options = adapted.get(given)
    if (!options) {
      const view = state as unknown as TreeSelectView
      const select = given as TreeSelectOptions
      let match: { filter: unknown; fn: ReturnType<typeof matchOf> } | undefined
      const matchFor = (filter: TreeSelectFilterFn | null | undefined) => {
        if (!match || match.filter !== filter) match = { filter, fn: matchOf(filter) }
        return match.fn
      }
      options = Object.create(given, {
        focusMode: { get: () => (view.hasInput ? 'virtual' : 'roving') },
        query: { get: () => (view.hasInput ? [view.inputValue, select.filter] : null) },
        getFilter: {
          value: () =>
            view.hasInput ? { query: view.inputValue, match: matchFor(select.filter) } : null,
        },
        onItemPress: {
          value: (_value: unknown, event: Event) => {
            if (shouldTreeSelectCloseOnSelect({ multiple: Boolean(select.multiple) })) {
              select.popover?.setOpen(false, createChangeEventDetails(REASONS.itemPress, event))
            }
          },
        },
      }) as TreeOptions
      adapted.set(given, options)
    }
    return options
  }
}

/** The text of the selected value, as TreeSelect.Value shows it without children. */
export function treeSelectValueText(state: unknown, options: unknown): string {
  const view = state as TreeSelectView
  const opts = options as TreeSelectOptions
  void view.revision
  return getTreeSelectValueDisplay({
    controller: controllerOf(view, opts),
    value: treeSelectValueOf(view, opts),
    multiple: opts.multiple,
    itemToStringLabel: opts.itemToStringLabel,
  })
}

/** Whether no value is selected, so TreeSelect.Value shows its placeholder. */
export const isTreeSelectEmpty = (state: unknown, options: unknown) =>
  getTreeSelectedValues(
    treeSelectValueOf(state as TreeSelectView, options as TreeSelectOptions),
    (options as TreeSelectOptions).multiple,
  ).length === 0

interface TriggerView {
  readonly open: boolean
  readonly treeId: string | undefined
  readonly labelledBy: string | undefined
  readonly describedBy: string | undefined
  readonly disabled: boolean
  readonly readOnly: boolean
  readonly required: boolean
  readonly invalid: boolean
}

/** What the Trigger reads: the same object while it holds, so a renderer can select it. */
export function treeSelectTriggerView(state: unknown, options: unknown): TriggerView {
  const view = state as TreeSelectView
  const opts = options as TreeSelectOptions
  const { field, box } = view
  const next: TriggerView = {
    open: opts.open,
    treeId: view.treeId,
    labelledBy: view.labelledBy,
    describedBy: view.describedBy,
    disabled: isSelectDisabled(view, opts),
    readOnly: opts.readOnly,
    required: opts.required,
    invalid: field.valid === false && !field.disabled,
  }
  const last = box.triggerView
  if (
    last &&
    (Object.keys(next) as (keyof TriggerView)[]).every((key) => last[key] === next[key])
  ) {
    return last
  }
  box.triggerView = next
  return next
}

/**
 * The Popover Trigger's extra props: a `combobox` whose popup is the tree, named by the Field
 * label, described by the Field description, `aria-invalid` while the Field is, and disabled with
 * the tree select or its own `disabled`.
 */
export function getTreeSelectTriggerAttrs(
  instance: AnyInstance,
  props: { disabled?: boolean | undefined },
  view: readonly [unknown, unknown] = [instance.state, instance.options],
): Record<string, unknown> {
  const trigger = treeSelectTriggerView(view[0], view[1])
  const disabled = trigger.disabled || Boolean(props.disabled)
  return {
    ...getTreeSelectTriggerAriaProps({ ...trigger, disabled }),
    'aria-describedby': trigger.describedBy,
    'aria-invalid': trigger.invalid && !disabled ? true : undefined,
    disabled,
  }
}

/** The Popover Popup's first focus: the Input, else the selected item, else the first item. */
export function getTreeSelectPopupAttrs(
  instance: AnyInstance,
  props: { initialFocus?: unknown },
): Record<string, unknown> {
  return {
    initialFocus:
      props.initialFocus === undefined
        ? () => {
            const [state, options] = viewOf(instance)
            return (
              state.box.input ?? getTreeSelectInitialFocus(controllerOf(state, options)) ?? true
            )
          }
        : props.initialFocus,
  }
}

/** The arrow TreeSelect.Icon shows without children. */
export const TREE_SELECT_ICON = '▼'

function treeSelectFieldKind(instance: AnyInstance): GroupFieldKind {
  const state = () => viewOf(instance)[0]
  const options = () => viewOf(instance)[1]
  return {
    value: () => treeSelectValueOf(state(), options()),
    registration: (_, __, disabled) => ({ enabled: !disabled, name: options().name }),
    formValue: (value) =>
      getTreeHiddenInputs({
        value:
          options().cascade && options().multiple
            ? controllerOf(state(), options()).getFormValue()
            : value,
        multiple: options().multiple,
        name: undefined,
        id: undefined,
        required: options().required,
        itemToStringValue: options().itemToStringValue,
      }).fieldValue,
    filled: (value) => isTreeFilled(value, options().multiple),
    dirty: (value, initialValue) =>
      isTreeDirty(value, initialValue, options().isItemEqualToValue ?? defaultItemEquality),
    fillsOnMount: true,
    clearsControlId: false,
    errorsName: (_, field) => field.name ?? options().name,
    control: () => state().box.trigger,
  }
}

/**
 * The tree select's side of its Field (`GroupFieldLink`): the Trigger is the Field's control,
 * registered under the tree select's id with the value its hidden inputs submit; the Field label
 * names the Trigger and the tree, the Field description describes the Trigger.
 */
export class TreeSelectFieldLink extends GroupFieldLink {
  constructor(instance: AnyInstance) {
    super(instance, treeSelectFieldKind(instance))
  }

  override write(input: GroupFieldInput) {
    super.write(input)
    ;(this.instance.api as unknown as TreeSelectApi).setNames(
      input.labelable.labelId,
      input.labelable.getDescriptionProps({})['aria-describedby'],
    )
  }
}

const pick = <K extends keyof typeof treeOptions>(...keys: K[]) => {
  const picked = {} as Pick<typeof treeOptions, K>
  for (const key of keys) picked[key] = treeOptions[key]
  return picked
}

const treeSelectOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.value<unknown, 'item-press' | 'clear-press' | 'none'>({
    controlled: true,
    reasons: [REASONS.itemPress, REASONS.clearPress, REASONS.none],
    doc: 'The value of the tree select. An array when `multiple` is `true`.',
  }),
  .../* @__PURE__ */ pick(
    'multiple',
    'cascade',
    'cascadeValue',
    'selectable',
    'disallowEmptySelection',
    'expanded',
    'expandOnPress',
    'loadChildren',
    'onLoadChildrenError',
    'items',
    'getItemChildren',
    'virtualized',
    'onItemHighlighted',
    'itemToStringLabel',
    'itemToStringValue',
    'isItemEqualToValue',
    'isItemDisabled',
    'onHighlightChange',
    'loopFocus',
    'disabled',
    'readOnly',
    'required',
    'name',
    'form',
    'labels',
    'direction',
  ),
  /** The Popover's open state. */
  open: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
  /** The Popover around the tree select. */
  popover: /* @__PURE__ */ opt.value<PickerPopover | undefined>({ internal: true }),
  inputValue: /* @__PURE__ */ opt.value<string, 'input-change' | 'input-clear'>({
    controlled: true,
    default: '',
    reasons: [REASONS.inputChange, REASONS.inputClear],
    doc: 'The text of `TreeSelect.Input`.',
  }),
  filter: /* @__PURE__ */ opt.value<TreeSelectFilterFn | null | undefined>({
    doc: "Whether an item matches the Input's text; `null` leaves filtering to the app.",
  }),
  embedded: /* @__PURE__ */ opt.boolean({ default: true, internal: true }),
  pressReason: /* @__PURE__ */ opt.string({ default: REASONS.itemPress, internal: true }),
  orientation: /* @__PURE__ */ opt.enum(['vertical', 'horizontal'] as const, {
    default: 'vertical',
    internal: true,
  }),
  allowMove: /* @__PURE__ */ opt.boolean({ default: false, internal: true }),
  modelScope: /* @__PURE__ */ opt.enum(['all', 'open'] as const, {
    default: 'all',
    internal: true,
  }),
  focusMode: /* @__PURE__ */ opt.enum(['roving', 'virtual'] as const, {
    default: 'roving',
    internal: true,
  }),
})

const treeSelectState = (options: TreeOptions) => {
  const state = treeState(options)
  const box = state.box as TreeSelectBox
  box.adapt = adaptTreeOptions()
  box.trigger = null
  box.input = null
  return {
    ...state,
    hasInput: false,
    treeId: undefined as string | undefined,
    labelledBy: undefined as string | undefined,
    describedBy: undefined as string | undefined,
  }
}

const treeSelectApis = new WeakMap<object, Omit<TreeSelectApi, 'fieldScope'>>()

function touch(instance: AnyInstance) {
  ;(selectApiOf(instance).fieldScope() as FieldLike | undefined)?.setTouched(true)
}

const treeSelectApi = (context: Context<any, any>): Omit<TreeSelectApi, 'fieldScope'> => {
  const { instance } = context
  let api = treeSelectApis.get(instance)
  if (api) return api
  const tree = createTreeApi(context)
  const box = (context.state as TreeSelectView).box
  const options = () => viewOf(instance)[1]
  const setOpen = (open: boolean, reason: string, event: Event) =>
    options().popover?.setOpen(open, createChangeEventDetails(reason as never, event))
  const setInputValue = (next: string, event: Event, reason: 'input-change' | 'input-clear') =>
    (context.change as (key: string, value: unknown, init: object) => boolean)('inputValue', next, {
      reason,
      event,
      shared: createChangeEventDetails(reason, event),
    })
  context.own(() => box.nameCheck?.dispose())
  api = {
    ...tree,
    openChange(open, details, notify) {
      const [state, opts] = viewOf(instance)
      if (open && isSelectDisabled(state, opts)) {
        details.cancel()
        return
      }
      notify?.(open, details)
      if (!details.isCanceled && !open) touch(instance)
    },
    setTrigger(element) {
      box.trigger = element
    },
    triggerKeyDown(event, disabled) {
      const [state, opts] = viewOf(instance)
      if (isSelectDisabled(state, opts) || disabled || opts.readOnly || opts.open) return
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        setOpen(true, REASONS.triggerPress, event)
      }
    },
    popupKeyDown(event) {
      if (isTreeSelectTabOut(event)) setOpen(false, REASONS.focusOut, event)
    },
    clear(event) {
      const [state, opts] = viewOf(instance)
      if (isSelectDisabled(state, opts) || opts.readOnly) return
      tree.setValue(
        opts.multiple ? [] : null,
        createChangeEventDetails(REASONS.clearPress, event) as never,
      )
    },
    setNames(labelledBy, describedBy) {
      context.set('labelledBy' as never, labelledBy as never)
      context.set('describedBy' as never, describedBy as never)
    },
  }
  ;(api as Record<string, unknown>).setInputValue = setInputValue
  ;(api as Record<string, unknown>).setInput = (element: HTMLInputElement | null) => {
    box.input = element
    context.set('hasInput' as never, (element !== null) as never)
  }
  ;(api as Record<string, unknown>).setTreeId = (id: string | undefined) =>
    context.set('treeId' as never, id as never)
  treeSelectApis.set(instance, api)
  return api
}

type AnySlot = Record<string, any>

/** A slot of Tree's with more props, attributes and work on bind. */
function withSlot(base: AnySlot, extra: AnySlot): AnySlot {
  return {
    ...base,
    ...extra,
    props: { ...base.props, ...extra.props },
    attrs: { ...base.attrs, ...extra.attrs },
    bind:
      base.bind && extra.bind
        ? (el: Element, part: PartContext) => {
            const first = base.bind(el, part)
            const second = extra.bind(el, part)
            return () => {
              second?.()
              first?.()
            }
          }
        : (extra.bind ?? base.bind),
  }
}

interface TreeSelectInternalApi {
  setInputValue(next: string, event: Event, reason: 'input-change' | 'input-clear'): boolean
  setInput(element: HTMLInputElement | null): void
  setTreeId(id: string | undefined): void
}
const internalOf = (part: { api: unknown }) => part.api as TreeSelectInternalApi

type TreeProps = {
  id?: string | undefined
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
}

const treeSelectSlots = (slot: any) => {
  const { root, status, empty: _empty, ...tree } = treeSlots(slot) as Record<string, AnySlot>
  return {
    ...tree,
    // TreeSelect.Tree: Tree's root inside the popup, named by the Field label unless the author
    // names it, its id (the author's, else the renderer's) controlled by the Trigger and the Input.
    tree: withSlot(root, {
      props: {
        id: /* @__PURE__ */ opt.string({ internal: true }),
        'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
        'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
      },
      attrs: {
        id: (_: TreeSelectView, __: TreeSelectOptions, props: TreeProps) => props.id,
        'aria-label': (_: TreeSelectView, __: TreeSelectOptions, props: TreeProps) =>
          props['aria-label'],
        'aria-labelledby': (state: TreeSelectView, _: TreeSelectOptions, props: TreeProps) =>
          props['aria-labelledby'] ?? state.labelledBy,
      },
      bind: (_: Element, part: PartContext) => {
        const { box } = part.state as TreeSelectView
        const sync = () => {
          const props = part.props as TreeProps
          internalOf(part).setTreeId(props.id)
          box.nameCheck ??= new TreeNameCheck()
          box.nameCheck.check(
            props['aria-labelledby'] ??
              props['aria-label'] ??
              (part.state as TreeSelectView).labelledBy,
          )
        }
        sync()
        const stop = part.watchProps?.(sync)
        return () => {
          stop?.()
          internalOf(part).setTreeId(undefined)
        }
      },
    }),
    // The tree's live region, rendered after TreeSelect.Tree.
    treeStatus: status,
    trigger: slot({ present: () => false }),
    value: slot({
      props: {
        placeholder: /* @__PURE__ */ opt.value<unknown>({
          doc: 'What to show while no value is selected.',
        }),
      },
      attrs: {
        'data-placeholder': (state: TreeSelectView, options: TreeSelectOptions) =>
          selectFlag(isTreeSelectEmpty(state, options)),
      },
      state: (state: TreeSelectView, options: TreeSelectOptions) => ({
        placeholder: isTreeSelectEmpty(state, options),
      }),
    }),
    icon: slot({
      attrs: {
        'aria-hidden': 'true',
        'data-popup-open': (_: TreeSelectView, options: TreeSelectOptions) =>
          selectFlag(options.open),
      },
      state: (_: TreeSelectView, options: TreeSelectOptions) => ({ open: options.open }),
    }),
    clear: slot({
      props: {
        nativeButton: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the component renders a native `<button>` element when replacing it via the `render` prop.',
        }),
        /** Whether the author gave it content, which names it. */
        hasChildren: /* @__PURE__ */ opt.boolean({ internal: true }),
      },
      attrs: {
        'aria-label': (
          _: TreeSelectView,
          __: TreeSelectOptions,
          props: { hasChildren?: boolean },
        ) => (props.hasChildren ? undefined : 'Clear'),
        'data-disabled': (state: TreeSelectView, options: TreeSelectOptions) =>
          selectFlag(isClearDisabled(state, options)),
      },
      press: (part: PartContext, event: Event) => selectApiOf(part).clear(event),
      state: (state: TreeSelectView, options: TreeSelectOptions) => ({
        disabled: isClearDisabled(state, options),
      }),
    }),
    input: slot({
      attrs: {
        type: 'text',
        value: (state: TreeSelectView) => state.inputValue,
        'aria-autocomplete': 'list',
        'aria-controls': (state: TreeSelectView, options: TreeSelectOptions) =>
          options.open ? state.treeId : undefined,
        'aria-activedescendant': (state: TreeSelectView, options: TreeSelectOptions) =>
          options.open
            ? controllerOf(state, options).getHighlightedElement()?.id || undefined
            : undefined,
        autocomplete: 'off',
        spellcheck: 'false',
        autocorrect: 'off',
        autocapitalize: 'none',
        disabled: (state: TreeSelectView, options: TreeSelectOptions) =>
          selectFlag(isSelectDisabled(state, options)),
        'data-disabled': (state: TreeSelectView, options: TreeSelectOptions) =>
          selectFlag(isSelectDisabled(state, options)),
        'data-open': (_: TreeSelectView, options: TreeSelectOptions) => selectFlag(options.open),
      },
      on: {
        input: (event: Event, part: PartContext) =>
          internalOf(part).setInputValue(
            (part.el as HTMLInputElement).value,
            event,
            REASONS.inputChange,
          ),
        keydown: (event: KeyboardEvent, part: PartContext) => {
          const input = part.el as HTMLInputElement
          const [state, options] = [part.state as TreeSelectView, part.options as TreeSelectOptions]
          if (!options.open || event.key === 'Tab' || isComposingKeyEvent(event)) return
          if (event.key === 'Escape' && input.value !== '') {
            event.preventDefault()
            event.stopPropagation()
            internalOf(part).setInputValue('', event, REASONS.inputClear)
            return
          }
          controllerOf(state, options).onInputKeyDown(event as never, input)
        },
      },
      bind: (el: Element, part: PartContext) => {
        internalOf(part).setInput(el as HTMLInputElement)
        return () => internalOf(part).setInput(null)
      },
      state: (state: TreeSelectView, options: TreeSelectOptions) => ({
        disabled: isSelectDisabled(state, options),
        open: options.open,
      }),
    }),
    empty: slot({
      present: (state: TreeSelectView, options: TreeSelectOptions) => {
        const controller = controllerOf(state, options)
        const filter = isFiltering(state, options) ? controller.getFilter() : null
        return controller.isEmpty(true) || Boolean(filter?.active && filter.count === 0)
      },
      instant: true,
    }),
    status: slot({
      attrs: { role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true' },
    }),
  }
}

const isClearDisabled = (state: TreeSelectView, options: TreeSelectOptions) =>
  isSelectDisabled(state, options) || options.readOnly

/**
 * TreeSelect as a primitive (01 · The primitive): a Trigger that opens a tree in a popup. It is a
 * tree (`treePrimitive`'s state, api and item slots, one engine) whose Root is TreeSelect.Tree
 * (`tree`, inside the popup), with the picker's parts around it. The Root renders no element: the
 * renderer keeps the Popover's Root around it, passes its open state as `open` and its store as
 * `popover` (`pickerPopoverOf`), runs `api.openChange` around the author's `onOpenChange`, and
 * renders the hidden inputs after the Root's children. The Trigger, Portal, Positioner, Popup,
 * Arrow and Backdrop are the Popover's; the Trigger takes `getTreeSelectTriggerAttrs` and the
 * Popup `getTreeSelectPopupAttrs`. The Items, Groups and the parts inside an Item are Tree's.
 */
export const treeSelectPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tree-select',
  options: treeSelectOptions,
  uses: [
    /* @__PURE__ */ fieldControl({
      slot: 'trigger',
      value: treeSelectValueOf as never,
      disabled: isSelectDisabled as never,
    }),
    /* @__PURE__ */ keysAfterRowsOn('tree'),
    /* @__PURE__ */ pressable({
      slot: 'clear',
      disabled: isClearDisabled as never,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton !== false,
    }),
  ],
  state: treeSelectState as never,
  api: treeSelectApi as never,
  slots: treeSelectSlots,
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const treeSelectTags = {
  tree: 'div',
  item: 'div',
  itemContent: 'div',
  itemText: 'span',
  itemToggle: 'span',
  itemIndicator: 'span',
  treeStatus: 'div',
  value: 'span',
  icon: 'span',
  clear: 'button',
  input: 'input',
  empty: 'div',
  status: 'div',
} as const

/** A TreeSelect Group: Tree's group, given the TreeSelect's instance as its `root`. */
export const treeSelectGroupPrimitive = treeGroupPrimitive
export const treeSelectGroupTags = treeGroupTags

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const treeSelectSamples = {
  value: [null, 'a1'],
  defaultValue: [undefined, 'b'],
  name: [undefined, 'file'],
}

const treeSelectNode = (name: string, children?: PartNode[]): PartNode => ({
  part: 'Item',
  props: { value: name },
  children: [
    {
      part: 'ItemContent',
      children: [
        { part: 'ItemToggle', children: ['▸'] },
        { part: 'ItemIndicator', children: ['✓'] },
        { part: 'ItemText', children: [name] },
      ],
    },
    ...(children ? [{ part: 'Group', children } as PartNode] : []),
  ],
})

export const treeSelectTree: PartTree = {
  component: 'TreeSelect',
  root: {
    part: 'Field.Root',
    when: 'field',
    children: [
      { part: 'Field.Label', children: ['File'] },
      {
        part: 'Root',
        keep: true,
        options: true,
        bind: {
          multiple: 'multiple',
          value: { from: 'value', list: ['multiple', '!value=null'] },
          defaultValue: { from: 'defaultValue', list: ['multiple', '!defaultValue=null'] },
        },
        handlers: { onValueChange: 'value?' },
        children: [
          {
            part: 'Trigger',
            bind: { 'aria-label': { when: '!field', value: 'File' } },
            children: [
              { part: 'Value', props: { placeholder: 'Choose a file' } },
              { part: 'Icon' },
            ],
          },
          { part: 'Clear' },
          {
            part: 'Portal',
            when: '!inPlace',
            children: [
              {
                part: 'Positioner',
                keep: true,
                children: [
                  {
                    part: 'Popup',
                    children: [
                      { part: 'Input', props: { 'aria-label': 'Filter' } },
                      {
                        part: 'Tree',
                        props: { 'aria-label': 'Files' },
                        children: [
                          treeSelectNode('a', [treeSelectNode('a1'), treeSelectNode('a2')]),
                          treeSelectNode('b'),
                        ],
                      },
                      { part: 'Empty', children: ['No files'] },
                      { part: 'Status' },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
      { part: 'Field.Description', children: ['Pick a file'] },
    ],
  },
}
