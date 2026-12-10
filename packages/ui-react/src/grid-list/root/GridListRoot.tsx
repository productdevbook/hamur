'use client'
import * as React from 'react'
import type {
  GridListDropPosition,
  GridListLabels,
  GridListLayout,
  GridListMoveDetails,
  GridListOrientation,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { gridListPrimitive, gridListTags } from '@hamur/ui-dom/grid-list'
import type {
  GridListApi,
  GridListHighlightDetails,
  GridListOptions,
  GridListRow,
} from '@hamur/ui-dom/grid-list'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { EMPTY_ARRAY } from '@hamur/ui-utils/empty'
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
} from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'

const hostOf = memo((instance: AnyInstance) =>
  createVirtualizerHost({
    componentName: 'GridList',
    itemAria: 'none',
    registry: (instance.api as unknown as GridListApi).virtualizer,
  }),
)

function Status(props: { instance: AnyInstance }) {
  return usePart(props.instance, 'status', {}, 'div')
}

/**
 * The Root shares its Virtualizer registry with a `Virtualizer` among its children; the status
 * region follows it.
 */
const gridListRoot: RootCapability = (instance, options, props) => {
  const { items, layout, columns } = options as Partial<GridListOptions>
  const state = React.useMemo(
    () => ({
      collection: items ?? EMPTY_ARRAY,
      groups: null,
      activeItem: null,
      columns: layout === 'grid' ? (columns ?? null) : null,
    }),
    [items, layout, columns],
  )
  const children = (
    <VirtualizerHostProvider host={hostOf(instance)} state={state}>
      {props.children as React.ReactNode}
    </VirtualizerHostProvider>
  )
  return { props: { ...props, children }, after: <Status instance={instance} /> }
}

export const gridListParts = createParts(gridListPrimitive, gridListTags, gridListRoot)
const Root = gridListParts.Root as unknown as React.FC<Record<string, unknown>>
const InstanceContext = instanceContext(gridListPrimitive)

/** The instance of the enclosing GridList.Root. */
export const useGridListInstance = () => useRootInstance(InstanceContext, 'GridList')

/** The row an Item gives the parts inside it. */
export const GridListItemContext = React.createContext<GridListRow | undefined>(undefined)

export function useGridListItemContext() {
  const row = React.useContext(GridListItemContext)
  if (row === undefined) {
    throw new Error(
      'Base UI: GridListItemContext is missing. GridList item parts must be placed within <GridList.Item>.',
    )
  }
  return row
}

/** A part placed in an Item: the Item's row as its `row` prop. */
export function useGridListItemPart(slot: string, props: object, tag: string) {
  const instance = useGridListInstance()
  const row = useGridListItemContext()
  return usePart(
    instance,
    slot,
    { ...(props as Record<string, unknown>), partKey: React.useId(), row },
    tag,
  )
}

/**
 * Groups all parts of the grid list: a list of rows that hold their own buttons, links and
 * inputs. Renders a `<div>` element, followed by the status region.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export const GridListRoot = function GridListRoot(
  props: GridListRoot.Props<any, boolean | undefined>,
) {
  return <Root {...(props as object)} direction={useDirection()} />
} as <Value, Multiple extends boolean | undefined = false>(
  props: GridListRoot.Props<Value, Multiple> & { ref?: React.Ref<HTMLDivElement> | undefined },
) => React.JSX.Element

type GridListInputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? readonly Value[]
  : Value

type GridListOutputValue<Value, Multiple extends boolean | undefined> = Multiple extends true
  ? Value[]
  : Value

export interface GridListRootState {
  /**
   * How the rows are laid out.
   */
  layout: GridListLayout
  /**
   * The orientation of the list layout.
   */
  orientation: GridListOrientation
  /**
   * Whether several rows can be selected.
   */
  multiple: boolean
  /**
   * Whether rows can be selected.
   */
  selectable: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the list has no rows.
   */
  empty: boolean
  /**
   * Whether a move is pending.
   */
  moving: boolean
}

export interface GridListRootActions {
  /** Starts a move of the selected rows, or of the focused one. */
  startMove(): void
  /** Drops the moving rows before or after the target; returns whether the move happened. */
  completeMove(target: unknown, position: GridListDropPosition): boolean
  /** Cancels a pending move. */
  cancelMove(): void
}

export type GridListRootChangeEventReason = typeof REASONS.pointer | typeof REASONS.keyboard

export type GridListRootChangeEventDetails = BaseUIChangeEventDetails<GridListRootChangeEventReason>

export type GridListRootItemMoveEventReason = 'drop' | typeof REASONS.keyboard | typeof REASONS.none

export type GridListRootItemMoveEventDetails =
  BaseUIChangeEventDetails<GridListRootItemMoveEventReason>

export type GridListRootHighlightEventDetails = GridListHighlightDetails

export interface GridListRootProps<
  Value,
  Multiple extends boolean | undefined = false,
> extends Omit<BaseUIComponentProps<'div', GridListRootState>, 'value' | 'defaultValue'> {
  /**
   * The selected value. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: GridListInputValue<Value, Multiple> | null | undefined
  /**
   * The uncontrolled selected value when the list is initially rendered.
   */
  defaultValue?: GridListInputValue<Value, Multiple> | null | undefined
  /**
   * Event handler called when the selection changes, once per gesture.
   */
  onValueChange?:
    | ((
        value: GridListOutputValue<Value, Multiple>,
        eventDetails: GridListRootChangeEventDetails,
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
   * Whether the last selected row of a `multiple` list cannot be deselected.
   * @default false
   */
  disallowEmptySelection?: boolean | undefined
  /**
   * Whether a press on a selectable row selects it. With `false`, a press runs the row's
   * `onAction`, and selection is left to the indicator, Space and the keyboard.
   * @default true
   */
  selectOnPress?: boolean | undefined
  /**
   * Custom comparison logic used to determine if an item value matches the current value.
   * Defaults to `Object.is` comparison.
   */
  isItemEqualToValue?: ((itemValue: Value, value: Value) => boolean) | undefined
  /**
   * How the rows are laid out: one row per line along `orientation` (`'list'`), or wrapped
   * into columns (`'grid'`).
   * @default 'list'
   */
  layout?: GridListLayout | undefined
  /**
   * The orientation of `layout="list"`. It is not set as `aria-orientation`, which a grid does
   * not take.
   * @default 'vertical'
   */
  orientation?: GridListOrientation | undefined
  /**
   * The column count of `layout="grid"`. Measured from the rendered rows when omitted;
   * required with `virtualized`.
   */
  columns?: number | undefined
  /**
   * Whether the arrow keys wrap from the last row to the first and back.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The value of the focused row. When it changes while focus is inside the list, focus moves
   * to that row. It never moves focus into the list.
   */
  highlightedValue?: Value | null | undefined
  /**
   * Event handler called when the current row changes (focus on a row or inside it).
   * `null` when focus leaves the list.
   */
  onHighlightChange?: ((value: Value | null) => void) | undefined
  /**
   * Every item of the list in order, mounted or not. Required with `virtualized`.
   */
  items?: readonly Value[] | undefined
  /**
   * Whether the app renders only some rows (a virtualizer), each with its `index`.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Converts an item of `items` to its typeahead text.
   */
  itemToStringLabel?: ((item: Value) => string) | undefined
  /**
   * Whether an item of `items` is disabled, for rows that are not mounted.
   */
  isItemDisabled?: ((item: Value) => boolean) | undefined
  /**
   * Virtualized only: called when keyboard navigation (or `highlightedValue`) targets a row that
   * is not mounted. Scroll it into view; focus follows when it mounts.
   */
  onItemHighlighted?:
    | ((item: Value, eventDetails: GridListRootHighlightEventDetails) => void)
    | undefined
  /**
   * Whether rows can be moved by dragging, with Ctrl/Cmd+X and Ctrl/Cmd+V, and through
   * `actionsRef`. The app applies the move in `onItemMove`.
   * @default false
   */
  allowMove?: boolean | undefined
  /**
   * Whether a move may happen. A move of a disabled row, onto a disabled row or onto a moved
   * row is refused before this is asked.
   */
  canMove?: ((details: GridListMoveDetails<Value>) => boolean) | undefined
  /**
   * Called with a move. Reorder the data; the list does not reorder itself.
   */
  onItemMove?:
    | ((
        details: GridListMoveDetails<Value>,
        eventDetails: GridListRootItemMoveEventDetails,
      ) => void)
    | undefined
  /**
   * A ref to start, complete and cancel a move from the app (a context menu's "Move").
   */
  actionsRef?: React.RefObject<GridListRootActions | null> | undefined
  /**
   * The texts of the status region. `{name}`, `{count}` and `{target}` are replaced; an empty
   * text is not announced.
   */
  labels?: Partial<GridListLabels> | undefined
}

export namespace GridListRoot {
  export type State = GridListRootState
  export type Props<Value, Multiple extends boolean | undefined = false> = GridListRootProps<
    Value,
    Multiple
  >
  export type Actions = GridListRootActions
  export type ChangeEventReason = GridListRootChangeEventReason
  export type ChangeEventDetails = GridListRootChangeEventDetails
  export type ItemMoveEventReason = GridListRootItemMoveEventReason
  export type ItemMoveEventDetails = GridListRootItemMoveEventDetails
  export type HighlightEventDetails = GridListRootHighlightEventDetails
}
