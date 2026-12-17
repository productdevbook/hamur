'use client'
import * as React from 'react'
import type { DataTableSort, TreeCascadeValue, TreeRow, TreegridLabels } from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { getTreegridRows, treegridPrimitive, treegridTags } from '@hamur/ui-dom/treegrid-primitive'
import type {
  TreegridApi,
  TreegridOptions,
  TreegridRowPart,
  TreegridView,
} from '@hamur/ui-dom/treegrid-primitive'
import type {
  TreegridExpandedChangeExtra,
  TreegridHighlightDetails,
  TreegridLoadChildrenOptions,
} from '@hamur/ui-dom/treegrid'
import { createVirtualizerHost, getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import {
  createParts,
  instanceContext,
  memo,
  usePart,
  useRootInstance,
  useSelect,
} from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'
import { useTreegridRowContext } from '../row/TreegridRowContext'

const getItemKey = (row: { value: unknown }, index: number) =>
  getVirtualizerValueKey(row.value, index)

const hostOf = memo((instance: AnyInstance) =>
  createVirtualizerHost({
    componentName: 'Treegrid',
    itemAria: 'none',
    layout: 'table',
    registry: (instance.api as unknown as TreegridApi).virtualizer,
    getItemKey,
  }),
)

const selectRevision = (state: TreegridView) => state.revision
const selectExpanded = (state: TreegridView) => state.expanded

/** The visible rows, in order: what the Body renders and a Virtualizer windows. */
export function useTreegridRows(instance: AnyInstance): readonly TreeRow[] {
  useSelect(instance, selectRevision)
  useSelect(instance, selectExpanded)
  return getTreegridRows(
    instance.state as unknown as TreegridView,
    instance.options as unknown as TreegridOptions,
  )
}

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

function Host(props: { instance: AnyInstance; children: React.ReactNode }) {
  const rows = useTreegridRows(props.instance)
  const state = React.useMemo(
    () => ({ collection: rows, groups: null, activeItem: null, columns: null }),
    [rows],
  )
  return (
    <VirtualizerHostProvider host={hostOf(props.instance)} state={state}>
      {props.children}
    </VirtualizerHostProvider>
  )
}

const treegridRoot: RootCapability = (instance, _options, props) => ({
  props: {
    ...props,
    children: <Host instance={instance}>{props.children as React.ReactNode}</Host>,
  },
  after: <Status instance={instance} />,
  commit: () => (instance.api as unknown as TreegridApi).sync(),
  // The props are new on each render: the treegrid syncs after every commit of the Root.
  deps: [props],
})

export const treegridParts = createParts(treegridPrimitive, treegridTags, treegridRoot)
const Root = treegridParts.Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(treegridPrimitive)

/** The instance of the enclosing Treegrid.Root. */
export const useTreegridInstance = () => useRootInstance(InstanceContext, 'Treegrid')

/** A part with a key of its own, which may be rendered any number of times. */
export function useTreegridKeyedPart(slot: string, props: object, tag: string) {
  const instance = useTreegridInstance()
  const partKey = React.useId()
  return usePart(
    instance,
    slot,
    { partKey, ...(props as Record<string, unknown>) } as UsePartProps,
    tag,
  )
}

/** A part placed in a Row (or the Empty row), whose `row` it reads. */
export function useTreegridCellPart(
  slot: string,
  part: string,
  props: object,
  tag: string,
  row?: TreegridRowPart,
) {
  const instance = useTreegridInstance()
  const own = useTreegridRowContext(part)
  const partKey = React.useId()
  return usePart(
    instance,
    slot,
    { partKey, ...(props as Record<string, unknown>), row: row ?? own } as UsePartProps,
    tag,
  )
}

/**
 * Groups all parts of the treegrid: a table whose body rows are the visible rows of a tree, with
 * row and cell focus. Renders a `<table>` element, followed by the status region.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export const TreegridRoot = function TreegridRoot(
  props: TreegridRoot.Props<any, boolean | undefined>,
) {
  return <Root {...(props as object)} direction={useDirection()} />
} as <Item, Multiple extends boolean | undefined = false>(
  props: TreegridRoot.Props<Item, Multiple> & { ref?: React.Ref<HTMLTableElement> | undefined },
) => React.JSX.Element

type TreegridInputValue<Item, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Item[]
  : Item

type TreegridOutputValue<Item, Multiple extends boolean | undefined> = Multiple extends true
  ? Item[]
  : Item

export interface TreegridRootState {
  /**
   * Whether rows can be selected.
   */
  selectable: boolean
  /**
   * Whether several rows can be selected.
   */
  multiple: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether there are no rows.
   */
  empty: boolean
  /**
   * Whether a sort is set.
   */
  sorted: boolean
}

export type TreegridRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type TreegridRootChangeEventDetails = BaseUIChangeEventDetails<TreegridRootChangeEventReason>

export type TreegridRootExpandedChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type TreegridRootExpandedChangeEventDetails =
  BaseUIChangeEventDetails<TreegridRootExpandedChangeEventReason> & TreegridExpandedChangeExtra

export type TreegridRootSortChangeEventReason = typeof REASONS.triggerPress

export type TreegridRootSortChangeEventDetails =
  BaseUIChangeEventDetails<TreegridRootSortChangeEventReason>

export type TreegridRootHighlightEventDetails = TreegridHighlightDetails

export interface TreegridRootProps<Item, Multiple extends boolean | undefined = false> extends Omit<
  BaseUIComponentProps<'table', TreegridRootState>,
  'value' | 'defaultValue'
> {
  /**
   * The top-level items of the tree.
   */
  items: readonly Item[]
  /**
   * The children of an item: an array, `null` when they are not loaded yet (`loadChildren` loads
   * them), or `undefined` for a leaf.
   */
  getItemChildren?: ((item: Item) => readonly Item[] | null | undefined) | undefined
  /**
   * The name of an item, for typeahead and the announcements when its row header has no text.
   */
  itemToStringLabel?: ((item: Item) => string) | undefined
  /**
   * The string form of an item, which keys the rows `Treegrid.Body` renders.
   */
  itemToStringValue?: ((item: Item) => string) | undefined
  /**
   * Custom comparison logic used to determine if an item matches a selected or expanded value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((item: Item, value: Item) => boolean) | undefined
  /**
   * Whether an item is disabled; its descendants are too. A disabled row takes focus and moves,
   * and does not expand, select or act.
   */
  isItemDisabled?: ((item: Item) => boolean) | undefined
  /**
   * Whether an item can be selected, in a treegrid that is `selectable`.
   */
  isItemSelectable?: ((item: Item) => boolean) | undefined
  /**
   * The expanded items. Use when controlled.
   */
  expanded?: readonly Item[] | undefined
  /**
   * The uncontrolled expanded items when the treegrid is initially rendered.
   */
  defaultExpanded?: readonly Item[] | undefined
  /**
   * Event handler called when a row expands or collapses.
   */
  onExpandedChange?:
    | ((expanded: Item[], eventDetails: TreegridRootExpandedChangeEventDetails) => void)
    | undefined
  /**
   * Whether a press on a parent row outside its controls toggles it.
   * @default false
   */
  expandOnPress?: boolean | undefined
  /**
   * Loads the children of an item whose `getItemChildren` is `null`, when it is first expanded.
   * The row is busy meanwhile; a collapse aborts the load through `signal`.
   */
  loadChildren?:
    | ((item: Item, options: TreegridLoadChildrenOptions) => Promise<readonly Item[] | void>)
    | undefined
  /**
   * Called when `loadChildren` fails.
   */
  onLoadChildrenError?: ((item: Item, error: unknown) => void) | undefined
  /**
   * The selected items. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: TreegridInputValue<Item, Multiple> | null | undefined
  /**
   * The uncontrolled selected items when the treegrid is initially rendered.
   */
  defaultValue?: TreegridInputValue<Item, Multiple> | null | undefined
  /**
   * Event handler called when the selection changes, once per gesture.
   */
  onValueChange?:
    | ((
        value: TreegridOutputValue<Item, Multiple>,
        eventDetails: TreegridRootChangeEventDetails,
      ) => void)
    | undefined
  /**
   * Whether rows can be selected at all.
   * @default false
   */
  selectable?: boolean | undefined
  /**
   * Whether several rows can be selected.
   * @default false
   */
  multiple?: Multiple | undefined
  /**
   * Whether a press on a selectable row outside its controls selects it. Otherwise a press runs
   * the row's `onAction`.
   * @default true
   */
  selectOnPress?: boolean | undefined
  /**
   * Whether the gesture that would clear the last selected row is refused.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * With `multiple`: whether checking a parent checks its descendants, and a parent whose
   * descendants are partly checked shows mixed. A row is selected only when fully checked.
   * @default false
   */
  cascade?: boolean | undefined
  /**
   * With `cascade`: which checked items the value holds.
   * @default 'all'
   */
  cascadeValue?: TreeCascadeValue | undefined
  /**
   * The current sort: a column and its direction, or `null`. Use when controlled.
   */
  sort?: DataTableSort | undefined
  /**
   * The uncontrolled sort when the treegrid is initially rendered.
   */
  defaultSort?: DataTableSort | undefined
  /**
   * Event handler called when a `Treegrid.SortTrigger` is pressed. The app orders its items.
   */
  onSortChange?:
    | ((sort: DataTableSort, eventDetails: TreegridRootSortChangeEventDetails) => void)
    | undefined
  /**
   * Whether the app renders only some visible rows (a virtualizer), each with its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Virtualized only: called when a key targets a row that is not rendered. Scroll it into view;
   * focus lands on it once it mounts.
   */
  onRowHighlighted?:
    | ((item: Item, eventDetails: TreegridRootHighlightEventDetails) => void)
    | undefined
  /**
   * The number of columns the treegrid has, rendered or not. Writes `aria-colcount`, and
   * `aria-colindex` from each cell's `columnIndex`.
   */
  columnCount?: number | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The texts of the status region and the checkboxes. `{name}`, `{column}` and `{count}` are
   * replaced; an empty text is not announced.
   */
  labels?: Partial<TreegridLabels> | undefined
}

export namespace TreegridRoot {
  export type State = TreegridRootState
  export type Props<Item, Multiple extends boolean | undefined = false> = TreegridRootProps<
    Item,
    Multiple
  >
  export type ChangeEventReason = TreegridRootChangeEventReason
  export type ChangeEventDetails = TreegridRootChangeEventDetails
  export type ExpandedChangeEventReason = TreegridRootExpandedChangeEventReason
  export type ExpandedChangeEventDetails = TreegridRootExpandedChangeEventDetails
  export type SortChangeEventReason = TreegridRootSortChangeEventReason
  export type SortChangeEventDetails = TreegridRootSortChangeEventDetails
  export type HighlightEventDetails = TreegridRootHighlightEventDetails
}
