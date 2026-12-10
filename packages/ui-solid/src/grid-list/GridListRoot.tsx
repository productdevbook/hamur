import { createComponent, createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { EMPTY_ARRAY } from '@hamur/ui-utils/empty'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  GridListDropPosition,
  GridListLabels,
  GridListLayout,
  GridListMoveDetails,
  GridListOrientation,
} from '@hamur/ui-core'
import { createVirtualizerHost } from '@hamur/ui-dom'
import type { GridListHighlightDetails } from '@hamur/ui-dom'
import { gridListPrimitive, gridListTags } from '@hamur/ui-dom/grid-list'
import type { GridListApi } from '@hamur/ui-dom/grid-list'
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { VirtualizerHostProvider } from '../virtualizer/context'

/**
 * The Root shares its Virtualizer registry with a `Virtualizer` among its children; the status
 * region follows it.
 */
const gridListRoot: RootCapability = (instance, options, props) => {
  const host = createVirtualizerHost({
    componentName: 'GridList',
    itemAria: 'none',
    registry: (instance.api as unknown as GridListApi).virtualizer,
  })
  const state = createMemo(() => ({
    collection: (options.items ?? EMPTY_ARRAY) as readonly unknown[],
    groups: null,
    activeItem: null,
    columns: options.layout === 'grid' ? (options.columns ?? null) : null,
  }))
  return {
    props: merge(omit(props, 'children'), {
      get children() {
        return createComponent(VirtualizerHostProvider, {
          host,
          state,
          get children() {
            return props.children
          },
        })
      },
    }),
    after: () => createComponent(parts.Status, {}),
  }
}

export const parts = createParts(gridListPrimitive, gridListTags, gridListRoot, () => {
  const direction = useDirection()
  return () => ({ direction: direction() })
})

/**
 * Groups all parts of the grid list: a list of rows that hold their own buttons, links and
 * inputs. Renders a `<div>` element, followed by the status region.
 *
 * Documentation: [Base UI Grid List](https://base-ui.com/react/components/grid-list)
 */
export function GridListRoot<Value = any>(props: GridListRootProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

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

export type GridListRootChangeEventReason = 'pointer' | 'keyboard'

export type GridListRootChangeEventDetails = CoreChangeEventDetails<GridListRootChangeEventReason>

export type GridListRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'

export type GridListRootItemMoveEventDetails =
  CoreChangeEventDetails<GridListRootItemMoveEventReason>

export type GridListRootHighlightEventDetails = GridListHighlightDetails

export interface GridListRootProps<Value = any>
  extends
    PartProps<GridListRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value' | 'id'
    > {
  id?: string | undefined
  /**
   * The selected value. Use when controlled.
   * An array when `multiple` is `true`.
   */
  value?: Value | readonly Value[] | null | undefined
  /**
   * The uncontrolled selected value when the list is initially rendered.
   */
  defaultValue?: Value | readonly Value[] | null | undefined
  /**
   * Event handler called when the selection changes, once per gesture.
   */
  onValueChange?: ((value: any, eventDetails: GridListRootChangeEventDetails) => void) | undefined
  /**
   * Whether rows can be selected at all.
   * @default false
   */
  selectable?: boolean | undefined
  /**
   * Whether several rows can be selected.
   * @default false
   */
  multiple?: boolean | undefined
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
  actionsRef?: { current: GridListRootActions | null } | undefined
  /**
   * The texts of the status region. `{name}`, `{count}` and `{target}` are replaced; an empty
   * text is not announced.
   */
  labels?: Partial<GridListLabels> | undefined
}

export namespace GridListRoot {
  export type State = GridListRootState
  export type Props<Value = any> = GridListRootProps<Value>
  export type Actions = GridListRootActions
  export type ChangeEventReason = GridListRootChangeEventReason
  export type ChangeEventDetails = GridListRootChangeEventDetails
  export type ItemMoveEventReason = GridListRootItemMoveEventReason
  export type ItemMoveEventDetails = GridListRootItemMoveEventDetails
  export type HighlightEventDetails = GridListRootHighlightEventDetails
}
