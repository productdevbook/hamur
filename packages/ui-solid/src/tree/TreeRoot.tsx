import {
  createComponent,
  createEffect,
  createMemo,
  createRenderEffect,
  For,
  merge,
  omit,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { EMPTY_ARRAY, NOOP } from '@hamur/ui-utils/empty'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { handleHiddenInputInvalid } from '@hamur/ui-core'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  FieldRootState,
  TreeCascadeValue,
  TreeDropPosition,
  TreeLabels,
  TreeMoveDetails,
  TreeOrientation,
} from '@hamur/ui-core'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  TreeFieldLink,
  TreeNameCheck,
  getTreeHiddenInputs,
  treePrimitive,
  treeTags,
  treeValueOf,
} from '@hamur/ui-dom/tree'
import type { TreeApi, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import { useDirection } from '../direction-provider'
import { useFieldsetContext } from '../fieldset/context'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { getHiddenInputType } from '../internals/popups/valuePopup'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { toSolidProps } from '../internals/props'
import { applyRefs } from '../internals/refs'
import type { RefInput } from '../internals/refs'
import { VirtualizerHostProvider } from '../virtualizer/context'

const selectValue = (state: TreeView, options: TreeOptions) => treeValueOf(state, options)
const selectRevision = (state: TreeView) => state.revision
const selectExpanded = (state: TreeView) => state.expanded
const selectHostActive = (state: TreeView) => state.hostActive
const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

const hosts = new WeakMap<AnyInstance, Map<string, ReturnType<typeof createVirtualizerHost>>>()

/** The Virtualizer host channel of a tree instance, under the component's name. */
export function treeHostOf(instance: AnyInstance, componentName: string) {
  let named = hosts.get(instance)
  if (!named) hosts.set(instance, (named = new Map()))
  let host = named.get(componentName)
  if (!host) {
    host = createVirtualizerHost({
      componentName,
      itemAria: 'none',
      registry: (instance.api as unknown as TreeApi).virtualizer,
      getItemKey,
    })
    named.set(componentName, host)
  }
  return host
}

/** The rows a Virtualizer renders: the visible rows while one is active and `items` given. */
export function useTreeRows(instance: AnyInstance, items: () => readonly unknown[] | undefined) {
  const revision = useSelect(instance, selectRevision)
  const expanded = useSelect(instance, selectExpanded)
  const active = useSelect(instance, selectHostActive)
  return createMemo(() => {
    revision()
    expanded()
    return active() && items()
      ? (instance.api as unknown as TreeApi).controller.getRows()
      : (EMPTY_ARRAY as readonly unknown[])
  })
}

/**
 * The tree is its Field's control (`TreeFieldLink`); the Root shares its Virtualizer registry with
 * a `Virtualizer` among its children and renders the status region, the hidden input and the form
 * inputs after its element.
 */
const treeRoot: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const { validation } = field
  const id = useBaseUiId(() => props.id)
  const value = useSelect(instance, selectValue)
  const revision = useSelect(instance, selectRevision)
  const api = instance.api as unknown as TreeApi
  const link = new TreeFieldLink(instance)
  const input = {
    field,
    form,
    labelable,
    scope: undefined,
    get id() {
      return id()
    },
    get legendId() {
      return fieldset?.legendId
    },
  }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id(), undefined),
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    write,
    { defer: true },
  )

  let inputElement: HTMLInputElement | null = null
  const nameCheck = new TreeNameCheck()
  onCleanup(() => nameCheck.dispose())
  const accessibleName = () =>
    labelable.labelId ?? fieldset?.legendId ?? props['aria-labelledby'] ?? props['aria-label']
  const disabled = () => Boolean(field.disabled || options.disabled)
  const name = () => field.name ?? options.name
  const hidden = createMemo(() => {
    revision()
    return getTreeHiddenInputs({
      value: options.cascade && options.multiple ? api.controller.getFormValue() : value(),
      multiple: Boolean(options.multiple),
      name: name(),
      id: id(),
      required: Boolean(options.required),
      itemToStringValue: options.itemToStringValue,
    })
  })
  createEffect(
    () =>
      [
        id(),
        value(),
        revision(),
        options.disabled,
        options.name,
        options.form,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
        accessibleName(),
      ] as const,
    () =>
      untrack(() => {
        link.sync(input)
        api.controller.syncForm(inputElement)
        nameCheck.check(accessibleName())
      }),
  )
  onCleanup(() => api.controller.syncForm(null))

  const setHiddenInput = (element: HTMLInputElement | null) => {
    inputElement = element
    validation.inputRef.current = element
    applyRefs(
      untrack(() => options.inputRef),
      element,
    )
  }
  const hiddenInputProps = createMemo(() =>
    toSolidProps({
      ...validation.getValidationProps(disabled(), {
        onFocus: () => api.controller.focusTabStop(),
      }),
      ...hidden().input,
      form: options.form,
      type: getHiddenInputType(
        field.provided,
        name(),
        undefined,
        Boolean(options.required),
        options.inputRef,
      ),
      disabled: disabled(),
      readOnly: Boolean(options.readOnly),
      style: (name() ? visuallyHiddenInput : visuallyHiddenInputPinned) as Record<string, unknown>,
      onInvalid: handleHiddenInputInvalid,
      tabIndex: -1,
      'aria-hidden': true,
    }),
  )

  const rows = useTreeRows(instance, () => options.items)
  const state = createMemo(() => ({
    collection: rows(),
    groups: null,
    activeItem: null,
    columns: null,
  }))
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return createComponent(VirtualizerHostProvider, {
          host: treeHostOf(instance, 'Tree'),
          state,
          get children() {
            return props.children
          },
        })
      },
    }),
    after: () => [
      createComponent(parts.Status, {}),
      <input {...hiddenInputProps()} ref={setHiddenInput} onChange={NOOP} />,
      <For each={hidden().entries}>
        {(entry) => (
          <input
            type="hidden"
            form={options.form}
            name={entry.name}
            value={entry.value}
            disabled={disabled()}
          />
        )}
      </For>,
    ],
  }
}

export const parts = createParts(treePrimitive, treeTags, treeRoot, () => {
  const direction = useDirection()
  return () => ({ direction: direction() })
})

/**
 * Groups all parts of the tree: a hierarchical list whose parents expand and collapse.
 * Renders a `<div>` element, followed by the status region and the form inputs.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeRoot<Value = any>(props: TreeRootProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface TreeRootState extends FieldRootState {
  /**
   * Whether the user should be unable to change the selection.
   */
  readOnly: boolean
  /**
   * Whether the user must choose a value before submitting a form.
   */
  required: boolean
  /**
   * Whether multiple items can be selected.
   */
  multiple: boolean
  /**
   * Whether checking an item checks its descendants.
   */
  cascade: boolean
  /**
   * The orientation of the tree.
   */
  orientation: TreeOrientation
  /**
   * Whether the tree has no items.
   */
  empty: boolean
  /**
   * Whether a keyboard move is pending.
   */
  moving: boolean
}

export interface TreeRootActions {
  /** Starts a move of the selected items, or of the focused one. */
  startMove(): void
  /** Drops the moving items at the target; `null` with `inside` is the top level. */
  completeMove(target: unknown, position: TreeDropPosition): boolean
  /** Cancels a pending move. */
  cancelMove(): void
}

export type TreeRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'
export type TreeRootItemMoveEventDetails = CoreChangeEventDetails<TreeRootItemMoveEventReason>

export interface TreeRootHighlightEventDetails {
  /** `keyboard` for a key press, `none` for `highlightedValue`. */
  reason: 'keyboard' | 'none'
  /** The position of the row among the visible rows. */
  index: number
  event: Event | undefined
}

export type TreeRootChangeEventReason = 'pointer' | 'keyboard' | 'none'

export type TreeRootChangeEventDetails = CoreChangeEventDetails<TreeRootChangeEventReason> & {
  /** The pressed or focused item's value. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}

export type TreeRootExpandedChangeEventReason = 'pointer' | 'keyboard' | 'none'

export type TreeRootExpandedChangeEventDetails =
  CoreChangeEventDetails<TreeRootExpandedChangeEventReason> & {
    /** The item one toggle opened or closed. */
    item?: unknown
    /** Whether that item opens. */
    open?: boolean | undefined
    /** The items `*` or find-in-page opened together. */
    items?: unknown[] | undefined
  }

export interface TreeRootProps<Value = any>
  extends
    PartProps<TreeRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value' | 'id' | 'form'
    > {
  id?: string | undefined
  /**
   * The value of the tree. Use when controlled.
   * An array when `multiple` is `true`; with `cascade`, in the `cascadeValue` form.
   */
  value?: Value | readonly Value[] | null | undefined
  /**
   * The uncontrolled value of the tree when it's initially rendered.
   */
  defaultValue?: Value | readonly Value[] | null | undefined
  /**
   * Event handler called when the value changes.
   */
  onValueChange?: ((value: any, eventDetails: TreeRootChangeEventDetails) => void) | undefined
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: boolean | undefined
  /**
   * With `multiple`: checking an item checks its enabled descendants, a parent shows checked,
   * unchecked or mixed, and items carry `aria-checked` instead of `aria-selected`.
   * @default false
   */
  cascade?: boolean | undefined
  /**
   * What the value holds under `cascade`: every checked item (`'all'`), only the topmost
   * checked items (`'parents'`), or only checked leaves (`'leaves'`).
   * @default 'all'
   */
  cascadeValue?: TreeCascadeValue | undefined
  /**
   * Whether items can be selected. With `false`, Enter and Space only act (toggle a parent,
   * follow a link). An item's own `selectable` overrides it.
   * @default true
   */
  selectable?: boolean | undefined
  /**
   * Whether the last selected item of a `multiple` tree cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * The values of the open items. Use when controlled.
   */
  expanded?: readonly Value[] | undefined
  /**
   * The values of the items open when the tree is initially rendered.
   */
  defaultExpanded?: readonly Value[] | undefined
  /**
   * Event handler called when items open or close.
   */
  onExpandedChange?:
    | ((expanded: Value[], eventDetails: TreeRootExpandedChangeEventDetails) => void)
    | undefined
  /**
   * Whether a press on a parent's row toggles it as well as selecting it. A press with
   * Ctrl/Cmd or Shift in a `multiple` tree never toggles.
   * @default true
   */
  expandOnPress?: boolean | undefined
  /**
   * Called when an item whose children are not loaded is expanded (an `expandable` item without
   * a Group, or one `getItemChildren` returns `null` for). The item opens when the promise
   * resolves; return the children so the tree can announce their count. Aborted on collapse or
   * unmount.
   */
  loadChildren?:
    | ((item: Value, options: { signal: AbortSignal }) => Promise<readonly Value[] | void>)
    | undefined
  /**
   * Called when `loadChildren` rejects. The item stays collapsed and the next expand retries.
   */
  onLoadChildrenError?: ((item: Value, error: unknown) => void) | undefined
  /**
   * The whole tree as data, mounted or not. Required with `virtualized`; otherwise it lets the
   * tree know items inside collapsed, unmounted branches.
   */
  items?: readonly Value[] | undefined
  /**
   * The children of an item of `items`: an array (a parent, possibly empty), `null` (a parent
   * not loaded yet) or `undefined` (a leaf).
   */
  getItemChildren?: ((item: Value) => readonly Value[] | null | undefined) | undefined
  /**
   * Whether the app renders only some rows (a virtualizer): the visible rows of `items` as a
   * flat list of `Tree.Item`s with their `index`, directly inside the root.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Virtualized only: called when navigation is about to move focus to the row at
   * `details.index`, which may not be mounted. Scroll it into view; focus follows.
   */
  onItemHighlighted?:
    | ((item: Value, eventDetails: TreeRootHighlightEventDetails) => void)
    | undefined
  /**
   * Converts an item to its text, for typeahead and items that are not mounted.
   */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /**
   * Converts an item value to a string for form submission.
   */
  itemToStringValue?: ((item: Value) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item value matches the current value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * Whether an item of `items` is disabled, for items that are not mounted.
   */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * The value of the focused item. When it changes while focus is inside the tree, focus moves
   * to that item. It never moves focus into the tree.
   */
  highlightedValue?: Value | null | undefined
  /**
   * Event handler called when the focused item changes. `null` when focus leaves the tree.
   */
  onHighlightChange?: ((value: Value | null) => void) | undefined
  /**
   * The orientation of the tree. `horizontal` swaps Down/Right and Up/Left.
   * @default 'vertical'
   */
  orientation?: TreeOrientation | undefined
  /**
   * Whether Down on the last item moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether items can be moved by dragging their row, or with Ctrl/Cmd+X and Ctrl/Cmd+V.
   * The app applies the move in `onItemMove`.
   * @default false
   */
  allowMove?: boolean | undefined
  /**
   * Whether a move may happen. A move into a moved item's own subtree, onto a disabled item or
   * of a disabled item is refused before this is asked.
   */
  canMove?: ((details: TreeMoveDetails<Value>) => boolean) | undefined
  /**
   * Called with a move, in terms of the tree after it. Apply it to the data.
   */
  onItemMove?:
    | ((details: TreeMoveDetails<Value>, eventDetails: TreeRootItemMoveEventDetails) => void)
    | undefined
  /**
   * A ref to start, complete and cancel a move from the app (a context menu).
   */
  actionsRef?: { current: TreeRootActions | null } | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to change the selection.
   * Focus, expansion and typeahead still work.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden inputs.
   */
  form?: string | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: RefInput<HTMLInputElement>
  /**
   * The texts of the status region. `{name}`, `{count}` and `{target}` are replaced.
   * `expanded`, `collapsed`, `selected` and `deselected` are empty, so not announced.
   */
  labels?: Partial<TreeLabels> | undefined
}

export namespace TreeRoot {
  export type State = TreeRootState
  export type Props<Value = any> = TreeRootProps<Value>
  export type Actions = TreeRootActions
  export type ChangeEventReason = TreeRootChangeEventReason
  export type ChangeEventDetails = TreeRootChangeEventDetails
  export type ExpandedChangeEventReason = TreeRootExpandedChangeEventReason
  export type ExpandedChangeEventDetails = TreeRootExpandedChangeEventDetails
  export type ItemMoveEventReason = TreeRootItemMoveEventReason
  export type ItemMoveEventDetails = TreeRootItemMoveEventDetails
  export type HighlightEventDetails = TreeRootHighlightEventDetails
}
