import { computed, inject, provide, useId } from 'vue'
import type { ComputedRef, InjectionKey } from 'vue'
import type {
  ChangeEventDetails,
  GridListDropPosition,
  GridListLayout,
  GridListOrientation,
} from '@hamur/ui-core'
import { getGridListRowInfo, gridListPrimitive, gridListTags } from '@hamur/ui-dom/grid-list'
import type {
  GridListActionDetails,
  GridListApi,
  GridListHighlightDetails,
  GridListRow,
} from '@hamur/ui-dom/grid-list'
import { createVirtualizerHost } from '@hamur/ui-dom/virtualizer-host'
import { useDirection } from '../direction'
import { hideLabelling, readLabelling } from '../labelledLife'
import { withProps, withState } from '../listbox/lives'
import { createParts, usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { useSelect } from '../primitive-form'
import { useMountTransition } from '../valuePopup'
import { provideVirtualizerHost, useVirtualizerItem } from '../virtualizer/host'

export interface GridListRootState {
  /** How the rows are laid out. */
  layout: GridListLayout
  /** The orientation of the list layout. */
  orientation: GridListOrientation
  /** Whether several rows can be selected. */
  multiple: boolean
  /** Whether rows can be selected. */
  selectable: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the list has no rows. */
  empty: boolean
  /** Whether a move is pending. */
  moving: boolean
}

export interface GridListItemState {
  /** Whether the row is selected. */
  selected: boolean
  /** Whether focus is on the row or inside it. */
  highlighted: boolean
  /** Whether the row should ignore user interaction. */
  disabled: boolean
  /** Whether the row is being moved. */
  moving: boolean
  /** Where a dragged row would land relative to this one. */
  dropTarget: GridListDropPosition | null
  /** Whether the row is being dragged. */
  dragging: boolean
}
export interface GridListItemContentState extends GridListItemState {}
export interface GridListItemTextState {}
export interface GridListItemDescriptionState {}
export interface GridListItemIndicatorState {
  /** Whether the row is selected. */
  selected: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}
export interface GridListItemHandleState {
  /** Whether the row is being dragged. */
  dragging: boolean
  /** Whether the row is disabled. */
  disabled: boolean
}
export interface GridListGroupState {
  /** Whether the list is disabled. */
  disabled: boolean
}
export interface GridListGroupLabelState {}
export interface GridListEmptyState {}

export interface GridListRootActions {
  /** Starts a move of the selected rows, or of the focused one. */
  startMove(): void
  /** Drops the moving rows before or after the target; returns whether the move happened. */
  completeMove(target: unknown, position: GridListDropPosition): boolean
  /** Cancels a pending move. */
  cancelMove(): void
}

export type GridListRootChangeEventReason = 'pointer' | 'keyboard'
export type GridListRootChangeEventDetails = ChangeEventDetails<GridListRootChangeEventReason>
export type GridListRootItemMoveEventReason = 'drop' | 'keyboard' | 'none'
export type GridListRootItemMoveEventDetails = ChangeEventDetails<GridListRootItemMoveEventReason>
export type GridListRootHighlightEventDetails = GridListHighlightDetails
export type GridListItemActionDetails = GridListActionDetails

export const GridListRootDataAttributes = {
  layout: 'data-layout',
  orientation: 'data-orientation',
  multiple: 'data-multiple',
  selectable: 'data-selectable',
  disabled: 'data-disabled',
  empty: 'data-empty',
  moving: 'data-moving',
} as const

export const GridListItemDataAttributes = {
  selected: 'data-selected',
  highlighted: 'data-highlighted',
  disabled: 'data-disabled',
  moving: 'data-moving',
  dropTarget: 'data-drop-target',
  dragging: 'data-dragging',
} as const

const RowKey: InjectionKey<ComputedRef<GridListRow>> = Symbol('GridListItem')
const GroupKey: InjectionKey<string> = Symbol('GridListGroup')
/**
 * The Root takes the text direction from `useDirection()`, reads its name from the author's
 * `aria-label` and `aria-labelledby`, shares its Virtualizer registry with a `Virtualizer`
 * among its children, binds once mounted (its rows have registered) and renders the status
 * region as its next sibling, so its `$el` is the grid.
 */
const root: RootCapability = {
  props: {},
  late: true,
  before() {
    const direction = useDirection()
    return () => ({ direction: direction.value })
  },
  setup(instance, props, attrs, expose) {
    const status = usePart(instance, 'status', 'div')
    const api = instance.api as unknown as GridListApi
    let element: Element | undefined
    expose({
      get $el() {
        return element ?? null
      },
    })
    provideVirtualizerHost(
      createVirtualizerHost({
        componentName: 'GridList',
        itemAria: 'none',
        registry: api.virtualizer,
      }),
      () => ({
        collection: (props.items as unknown[]) ?? [],
        groups: null,
        activeItem: null,
        columns: props.layout === 'grid' ? ((props.columns as number | undefined) ?? null) : null,
      }),
    )
    return {
      attrs: hideLabelling,
      props: (own) => readLabelling(own, attrs),
      element: (next) => void (element = next),
      after: () => [status({}, {})],
    }
  },
}

const outsideItem = () =>
  new Error(
    'Base UI: GridListItemContext is missing. GridList item parts must be placed within <GridList.Item>.',
  )

/** A row: its own key, its row's index inside a Virtualizer, and the row its parts read. */
const itemLife: PartLife = (_instance, props) => {
  const key = useId()
  const virtualRow = useVirtualizerItem()
  const row = computed<GridListRow>(() => ({
    key,
    value: props.value,
    disabled: Boolean(props.disabled ?? false),
    selectable: Boolean(props.selectable ?? true),
  }))
  provide(RowKey, row)
  return {
    props: withProps(props, {
      partKey: () => key,
      index: () => props.index ?? virtualRow.channel?.index,
    }),
  }
}

/** A part placed in a row: its own key and the row. */
const rowPartLife: PartLife = (_instance, props) => {
  const row = inject(RowKey, undefined)
  if (!row) throw outsideItem()
  const key = useId()
  return { props: withProps(props, { partKey: () => key, row: () => row.value }) }
}

/** A part placed in a row whose default slot is given its state. */
const statedRowPartLife: PartLife = (instance, props, attrs, element, expose) => ({
  ...rowPartLife(instance, props, attrs, element, expose)!,
  children: (slot) => slot && withState(slot),
})

/** The indicator: mounted while its row is selected, and until its exit animation ends. */
const indicatorLife: PartLife = (instance, props, _attrs, element) => {
  const row = inject(RowKey, undefined)
  if (!row) throw outsideItem()
  const key = useId()
  const selected = useSelect(
    instance,
    (view) => getGridListRowInfo(view.state, view.options, row.value).selected,
  )
  const { mounted, transitionStatus } = useMountTransition(
    () => selected.value,
    () => (element() as HTMLElement | undefined) ?? null,
  )
  return {
    props: withProps(props, {
      partKey: () => key,
      row: () => row.value,
      keepMounted: () => Boolean(props.keepMounted) || mounted.value,
      transitionStatus: () => transitionStatus.value,
    }),
    children: (slot) => slot && withState(slot),
  }
}

/** A group: its own key, which its label names. */
const groupLife: PartLife = (_instance, props) => {
  const key = useId()
  provide(GroupKey, key)
  return { props: withProps(props, { partKey: () => key }) }
}

/** A group's label: its own key and the key of the group it names. */
const groupLabelLife: PartLife = (_instance, props) => {
  const group = inject(GroupKey, undefined)
  if (!group) {
    throw new Error(
      'Base UI: GridListGroupContext is missing. GridListGroup parts must be placed within <GridList.Group>.',
    )
  }
  const key = useId()
  return { props: withProps(props, { partKey: () => key, group: () => group }) }
}

const parts = createParts(gridListPrimitive, gridListTags, root, {
  item: itemLife,
  itemContent: rowPartLife,
  itemText: rowPartLife,
  itemDescription: rowPartLife,
  itemIndicator: indicatorLife,
  itemHandle: statedRowPartLife,
  group: groupLife,
  groupLabel: groupLabelLife,
})

/**
 * Groups all parts of the grid list: a list of rows that hold their own buttons, links and
 * inputs. Renders a `<div>` element, followed by the status region.
 */
export const GridListRoot = parts.Root

/**
 * A row of the grid list, with its one cell (`GridList.ItemContent`).
 * Renders a `<div>` element.
 */
export const GridListItem = parts.Item

/**
 * The one cell of a row: its text, description, indicator and controls.
 * Renders a `<div>` element.
 */
export const GridListItemContent = parts.ItemContent

/**
 * The text of a row: it names the row, and typeahead matches it.
 * Renders a `<span>` element.
 */
export const GridListItemText = parts.ItemText

/**
 * A description of a row, read after its name.
 * Renders a `<span>` element.
 */
export const GridListItemDescription = parts.ItemDescription

/**
 * Shows whether the row is selected. A press toggles the row's selection.
 * Renders a `<span>` element.
 */
export const GridListItemIndicator = parts.ItemIndicator

/**
 * The part of a row a drag starts from. While it is mounted, the rest of the row does not
 * start a drag. Renders a `<span>` element.
 */
export const GridListItemHandle = parts.ItemHandle

/** Groups related rows with the corresponding label. Renders a `<div>` element. */
export const GridListGroup = parts.Group

/**
 * A label that names its group. Hidden from assistive technology, which reads it as the
 * group's name. Renders a `<div>` element.
 */
export const GridListGroupLabel = parts.GroupLabel

/**
 * Content shown while the list has no rows. Renders nothing otherwise. It has no ARIA role.
 * Renders a `<div>` element.
 */
export const GridListEmpty = parts.Empty

export const GridList: {
  Root: typeof GridListRoot
  Item: typeof GridListItem
  ItemContent: typeof GridListItemContent
  ItemText: typeof GridListItemText
  ItemDescription: typeof GridListItemDescription
  ItemIndicator: typeof GridListItemIndicator
  ItemHandle: typeof GridListItemHandle
  Group: typeof GridListGroup
  GroupLabel: typeof GridListGroupLabel
  Empty: typeof GridListEmpty
} = {
  Root: GridListRoot,
  Item: GridListItem,
  ItemContent: GridListItemContent,
  ItemText: GridListItemText,
  ItemDescription: GridListItemDescription,
  ItemIndicator: GridListItemIndicator,
  ItemHandle: GridListItemHandle,
  Group: GridListGroup,
  GroupLabel: GridListGroupLabel,
  Empty: GridListEmpty,
}
