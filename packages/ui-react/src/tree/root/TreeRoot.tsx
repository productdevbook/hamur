'use client'
import * as React from 'react'
import type {
  TreeCascadeValue,
  TreeDropPosition,
  TreeLabels,
  TreeMoveDetails,
  TreeOrientation,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  TreeFieldLink,
  TreeNameCheck,
  getTreeHiddenInputs,
  getTreeRowInfo,
  treePrimitive,
  treeTags,
  treeValueOf,
} from '@hamur/ui-dom/tree'
import type { TreeApi, TreeItemRow, TreeOptions, TreeView } from '@hamur/ui-dom/tree'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import { visuallyHiddenInput, visuallyHiddenInputPinned } from '@hamur/ui-utils/visuallyHidden'
import { useMergedRefs } from '@hamur/ui-utils/useMergedRefs'
import { EMPTY_ARRAY } from '@hamur/ui-utils/empty'
import {
  createParts,
  holdWrites,
  instanceContext,
  memo,
  rootId,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import type { FieldRootState } from '../../field/root/FieldRoot'
import { useFieldsetRootContext } from '../../fieldset/root/FieldsetRootContext'
import { useFormContext } from '../../internals/form-context/FormContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { getHiddenInputType } from '../../internals/getHiddenInputType'
import { handleHiddenInputInvalid } from '../../internals/handleHiddenInputInvalid'
import { NOOP } from '../../internals/noop'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'

const linkOf = memo((instance: AnyInstance) => new TreeFieldLink(instance))
const nameCheckOf = memo((instance: AnyInstance) => {
  const check = new TreeNameCheck()
  instance.own(() => check.dispose())
  return check
})
const hostsOf = memo(
  (_instance: AnyInstance) => new Map<string, ReturnType<typeof createVirtualizerHost>>(),
)
const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

/** The Virtualizer host channel of a tree instance, under the component's name. */
export function treeHostOf(instance: AnyInstance, componentName: string) {
  const hosts = hostsOf(instance)
  let host = hosts.get(componentName)
  if (!host) {
    host = createVirtualizerHost({
      componentName,
      itemAria: 'none',
      registry: (instance.api as unknown as TreeApi).virtualizer,
      getItemKey,
    })
    hosts.set(componentName, host)
  }
  return host
}

const selectValue = (state: TreeView, options: TreeOptions) => treeValueOf(state, options)
const selectRevision = (state: TreeView) => state.revision
const selectExpanded = (state: TreeView) => state.expanded
const selectHostActive = (state: TreeView) => state.hostActive

/** The rows a Virtualizer renders: the visible rows while one is active and `items` given. */
export function useTreeRows(instance: AnyInstance, items: readonly unknown[] | undefined) {
  useSelect(instance, selectRevision)
  useSelect(instance, selectExpanded)
  const active = useSelect(instance, selectHostActive)
  return active && items ? (instance.api as unknown as TreeApi).controller.getRows() : EMPTY_ARRAY
}

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/** The status region a tree renders after its element. */
export const TreeStatus = Status

const treeRoot: RootCapability = (instance, options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const value = useSelect(instance, selectValue)
  const revision = useSelect(instance, selectRevision)
  const {
    multiple = false,
    cascade = false,
    required = false,
    readOnly = false,
    disabled: own = false,
  } = options as Partial<TreeOptions>
  const { form: formId, inputRef, items, itemToStringValue } = options as Partial<TreeOptions>
  const api = instance.api as unknown as TreeApi
  const link = linkOf(instance)
  const id = (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`
  const input = { id, field, form, labelable, scope: undefined, legendId: fieldset?.legendId }
  holdWrites(instance, () => link.write(input))
  const disabled = Boolean(field.disabled || own)
  const name = field.name ?? (options.name as string | undefined)
  const { validation } = field
  const inputElementRef = React.useRef<HTMLInputElement | null>(null)
  const ref = useMergedRefs(
    inputRef as React.Ref<HTMLInputElement>,
    validation.inputRef,
    inputElementRef,
  )
  const hidden = getTreeHiddenInputs({
    value: cascade && multiple ? api.controller.getFormValue() : value,
    multiple,
    name,
    id,
    required,
    itemToStringValue,
  })
  const accessibleName =
    labelable.labelId ?? fieldset?.legendId ?? props['aria-labelledby'] ?? props['aria-label']
  const rows = useTreeRows(instance, items)
  const state = React.useMemo(
    () => ({ collection: rows, groups: null, activeItem: null, columns: null }),
    [rows],
  )
  const children = (
    <VirtualizerHostProvider host={treeHostOf(instance, 'Tree')} state={state}>
      {props.children as React.ReactNode}
    </VirtualizerHostProvider>
  )
  const after = (
    <React.Fragment>
      <Status instance={instance} />
      <input
        {...validation.getValidationProps(disabled, {
          // Moves focus to the item that holds the tab stop when the hidden input is focused.
          onFocus: () => api.controller.focusTabStop(),
          // The input only mirrors the value; the controlled `value` needs a handler.
          onChange: NOOP,
        })}
        id={hidden.input.id}
        form={formId}
        name={hidden.input.name}
        type={getHiddenInputType(
          field.setValidityData !== NOOP,
          name,
          undefined,
          required,
          inputRef as React.Ref<HTMLInputElement> | undefined,
        )}
        value={hidden.input.value}
        disabled={disabled}
        required={hidden.input.required}
        readOnly={readOnly}
        ref={ref}
        style={name ? visuallyHiddenInput : visuallyHiddenInputPinned}
        onInvalid={handleHiddenInputInvalid}
        tabIndex={-1}
        aria-hidden
        suppressHydrationWarning
      />
      {hidden.entries.map((entry) => (
        <input
          key={entry.key}
          type="hidden"
          form={formId}
          name={entry.name}
          value={entry.value}
          disabled={disabled}
        />
      ))}
    </React.Fragment>
  )
  return {
    props: { ...props, children },
    after,
    commit: () => {
      link.sync(input)
      api.controller.syncForm(inputElementRef.current)
      nameCheckOf(instance).check(accessibleName)
    },
    deps: [id, value, revision, field, form, labelable, fieldset?.legendId, accessibleName],
  }
}

export const treeParts = createParts(treePrimitive, treeTags, treeRoot)
const Root = treeParts.Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(treePrimitive)

export const useTreeInstance = () => useRootInstance(InstanceContext, 'Tree')

/** The Item a part is placed in. */
export const TreeItemRowContext = React.createContext<TreeItemRow | undefined>(undefined)

export function useTreeItemRow() {
  const row = React.useContext(TreeItemRowContext)
  if (row === undefined) {
    throw new Error(
      'Base UI: TreeItemContext is missing. Tree item parts must be placed within <Tree.Item>.',
    )
  }
  return row
}

/** A part placed in an Item: the tree's instance and the Item's row. */
export function useTreeItemPart(slot: string, props: object, tag: string) {
  const instance = useTreeInstance()
  const row = useTreeItemRow()
  return usePart(
    instance,
    slot,
    { ...(props as Record<string, unknown>), partKey: React.useId(), row } as UsePartProps,
    tag,
  )
}

/** Whether the Item a part is placed in is expanded. */
export function useTreeItemExpanded(row: TreeItemRow | undefined) {
  const instance = useTreeInstance()
  return useSelect(instance, (state: TreeView, options: TreeOptions) =>
    row ? getTreeRowInfo(state, options, row).expanded : false,
  )
}

/**
 * Groups all parts of the tree: a hierarchical list whose parents expand and collapse.
 * Renders a `<div>` element, followed by the status region and the form inputs.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export const TreeRoot = function TreeRoot(props: TreeRoot.Props<any, boolean | undefined>) {
  return <Root {...(props as object)} direction={useDirection()} />
} as <Value, Multiple extends boolean | undefined = false>(
  props: TreeRoot.Props<Value, Multiple> & { ref?: React.Ref<HTMLDivElement> | undefined },
) => React.JSX.Element

type TreeInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type TreeOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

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

export type TreeRootItemMoveEventDetails = BaseUIChangeEventDetails<TreeRootItemMoveEventReason>

export type TreeRootItemMoveEventReason = 'drop' | typeof REASONS.keyboard | typeof REASONS.none

export interface TreeRootHighlightEventDetails {
  /** `keyboard` for a key press, `none` for `highlightedValue`. */
  reason: 'keyboard' | 'none'
  /** The position of the row among the visible rows. */
  index: number
  event: Event | undefined
}

export type TreeRootChangeEventReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.none

export type TreeRootChangeEventDetails = BaseUIChangeEventDetails<TreeRootChangeEventReason> & {
  /** The pressed or focused item's value. */
  item: unknown
  /** With `cascade`, what the change checked and unchecked. */
  changed?: { checked: unknown[]; unchecked: unknown[] } | undefined
}

export type TreeRootExpandedChangeEventReason =
  | typeof REASONS.pointer
  | typeof REASONS.keyboard
  | typeof REASONS.none

export type TreeRootExpandedChangeEventDetails =
  BaseUIChangeEventDetails<TreeRootExpandedChangeEventReason> & {
    /** The item one toggle opened or closed. */
    item?: unknown
    /** Whether that item opens. */
    open?: boolean | undefined
    /** The items `*` or find-in-page opened together. */
    items?: unknown[] | undefined
  }

export interface TreeRootProps<Value, Multiple extends boolean | undefined = false> extends Omit<
  BaseUIComponentProps<'div', TreeRootState>,
  'value' | 'defaultValue'
> {
  /**
   * The value of the tree. Use when controlled.
   * An array when `multiple` is `true`; with `cascade`, in the `cascadeValue` form.
   */
  value?: TreeInputValue<Value, Multiple> | null | undefined
  /**
   * The uncontrolled value of the tree when it's initially rendered.
   */
  defaultValue?: TreeInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the value changes.
   */
  onValueChange?:
    | ((value: TreeOutputValue<Value, Multiple>, eventDetails: TreeRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether multiple items can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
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
  actionsRef?: React.RefObject<TreeRootActions | null> | undefined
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
  inputRef?: React.Ref<HTMLInputElement> | undefined
  /**
   * The texts of the status region. `{name}`, `{count}` and `{target}` are replaced.
   * `expanded`, `collapsed`, `selected` and `deselected` are empty, so not announced.
   */
  labels?: Partial<TreeLabels> | undefined
}

export namespace TreeRoot {
  export type State = TreeRootState
  export type Props<Value, Multiple extends boolean | undefined = false> = TreeRootProps<
    Value,
    Multiple
  >
  export type Actions = TreeRootActions
  export type ChangeEventReason = TreeRootChangeEventReason
  export type ChangeEventDetails = TreeRootChangeEventDetails
  export type ExpandedChangeEventReason = TreeRootExpandedChangeEventReason
  export type ExpandedChangeEventDetails = TreeRootExpandedChangeEventDetails
  export type ItemMoveEventReason = TreeRootItemMoveEventReason
  export type ItemMoveEventDetails = TreeRootItemMoveEventDetails
  export type HighlightEventDetails = TreeRootHighlightEventDetails
}
