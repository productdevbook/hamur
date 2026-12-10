import { unref } from 'vue'
import type { PropType as VuePropType } from 'vue'
import type { Ref } from 'vue'
import { error } from '@hamur/ui-utils/error'
import type { WithProps } from '../primitive'
import type { ChangeEventDetails } from '@hamur/ui-core'
import {
  createCollatorItemFilter,
  createItemCollection,
  createSingleSelectionCollatorFilter,
} from '@hamur/ui-core'
import { getFilter } from '@hamur/ui-dom'
import type { Filter, GetFilterParameters } from '@hamur/ui-dom'
import { comboboxPrimitive, comboboxTags } from '@hamur/ui-dom/combobox-primitive'
import { listSeparator } from '../valuePopup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import { useComboboxDerivedItemsContext } from './adapter'
import { comboboxRootCapability } from './capability'
import {
  ComboboxCollection,
  ComboboxValue,
  chipLife,
  chipRemoveLife,
  clearLife,
  emptyLife,
  groupLabelLife,
  groupLife,
  iconLife,
  indicatorLife,
  inputLife,
  itemLife,
  labelLife,
  liveLife,
  listLife,
  rowLife,
  separatorLife,
  stateLife,
  triggerLife,
} from './lives'

export type { ComboboxChangeEventDetails, ComboboxOpenChangeEventDetails } from './types'

inputLife.props = { id: { type: String, default: undefined } }
itemLife.props = { index: { type: Number, default: undefined } }
groupLife.props = { items: { type: Array as VuePropType<readonly any[]>, default: undefined } }

export const comboboxParts = anchoredPopupParts(
  comboboxPrimitive,
  comboboxTags,
  'Combobox',
  {},
  {
    capability: comboboxRootCapability,
    bounded: true,
    stateSlots: true,
    commits: true,
    bindFirst: true,
    lives: {
      input: inputLife,
      trigger: triggerLife,
      label: labelLife,
      icon: iconLife,
      clear: clearLife,
      empty: emptyLife,
      status: liveLife,
      backdrop: stateLife,
      arrow: stateLife,
      list: listLife,
      item: itemLife,
      itemIndicator: indicatorLife,
      group: groupLife,
      groupLabel: groupLabelLife,
      row: rowLife,
      separator: separatorLife,
      chip: chipLife,
      chipRemove: chipRemoveLife,
    },
  },
)

export {
  useComboboxDerivedItemsContext,
  useComboboxGroupContext,
  useComboboxItemContext,
  useComboboxPortalContext,
  useComboboxPositionerContext,
  useComboboxRootContext,
} from './adapter'
export type { ComboboxStore } from './adapter'

export const ComboboxRoot: WithProps<
  typeof comboboxParts.Root,
  {
    onInputValueChange?: ((value: string, eventDetails: ChangeEventDetails) => void) | undefined
  }
> = comboboxParts.Root as never
export const ComboboxLabel = comboboxParts.Label
export { ComboboxValue }
export const ComboboxInput = comboboxParts.Input
export const ComboboxInputGroup = comboboxParts.InputGroup
export const ComboboxTrigger = comboboxParts.Trigger
export const ComboboxList = comboboxParts.List
export const ComboboxStatus = comboboxParts.Status
export const ComboboxPortal = comboboxParts.Portal
export const ComboboxBackdrop = comboboxParts.Backdrop
export const ComboboxPositioner = comboboxParts.Positioner
export const ComboboxPopup = comboboxParts.Popup
export const ComboboxArrow = comboboxParts.Arrow
export const ComboboxIcon = comboboxParts.Icon
export const ComboboxGroup = comboboxParts.Group
export const ComboboxGroupLabel = comboboxParts.GroupLabel
export const ComboboxItem = comboboxParts.Item
export const ComboboxItemIndicator = comboboxParts.ItemIndicator
export const ComboboxChips = comboboxParts.Chips
export const ComboboxChip = comboboxParts.Chip
export const ComboboxChipRemove = comboboxParts.ChipRemove
export const ComboboxRow = comboboxParts.Row
export { ComboboxCollection }
export const ComboboxEmpty = comboboxParts.Empty
export const ComboboxClear = comboboxParts.Clear

/**
 * A separator between items: the `separator` slot of the Combobox it is in, a plain element outside
 * one. Renders a `<div>` element.
 */
export const ComboboxSeparator = listSeparator(
  'ComboboxSeparator',
  comboboxPrimitive,
  () => comboboxParts.Separator,
)

export const ComboboxSeparatorDataAttributes = { orientation: 'data-orientation' } as const

type MaybeGetter<T> = T | Ref<T> | (() => T)

export interface UseComboboxFilterOptions extends GetFilterParameters {
  multiple?: boolean | undefined
  value?: any
}

/**
 * Matches items against a query with the locale-aware matchers, keeping a single selection's label
 * from filtering the list down to the selected item. The options can be a value, a ref or a
 * getter; they are read each time a matcher runs.
 */
export function useComboboxFilter(options: MaybeGetter<UseComboboxFilterOptions> = {}): Filter {
  const read = () => {
    const resolved = typeof options === 'function' ? options() : unref(options)
    return resolved ?? {}
  }
  const collator = () => {
    const { multiple: _multiple, value: _value, ...collatorOptions } = read()
    return getFilter(collatorOptions)
  }
  return {
    contains(item: any, query: string, itemToString?: (item: any) => string) {
      const { multiple = false, value } = read()
      const coreFilter = collator()
      if (multiple) {
        return createCollatorItemFilter(coreFilter, itemToString)(item, query)
      }
      return createSingleSelectionCollatorFilter(coreFilter, itemToString, value)(item, query)
    },
    startsWith: (...args: Parameters<Filter['startsWith']>) => collator().startsWith(...args),
    endsWith: (...args: Parameters<Filter['endsWith']>) => collator().endsWith(...args),
  } as Filter
}

/**
 * The items after filtering. Call it in the render function of a component below
 * `Combobox.Root` (where it tracks the list): setup runs once, so a call there is the list at that
 * moment.
 */
export function useFilteredItems<T = any>() {
  return useComboboxDerivedItemsContext().value.filteredItems as T[]
}

/**
 * Creates a collection for the root's `items` prop: values and labels are derived from the items
 * by `getValue` and `getLabel`.
 */
export function createComboboxItems<Item, Value>(
  data: readonly Item[] | readonly { items: readonly Item[] }[] | undefined,
  options: { getValue: (item: Item) => Value; getLabel: (item: Item) => string },
) {
  const { getValue, getLabel } = options
  return createItemCollection<Item, Value>(data as any, {
    getValue,
    getLabel,
    onDuplicateValue(derivedValue) {
      if (process.env.NODE_ENV !== 'production') {
        error(
          `Two items passed to createItems() derived the value ${String(derivedValue)}, so selection and label ` +
            'resolution cannot tell them apart: the first item wins the label and every item ' +
            'carrying the value renders as selected. Return a unique value from `getValue`.',
        )
      }
    },
  })
}

export const Combobox: {
  Root: typeof ComboboxRoot
  Label: typeof ComboboxLabel
  Value: typeof ComboboxValue
  Input: typeof ComboboxInput
  InputGroup: typeof ComboboxInputGroup
  Trigger: typeof ComboboxTrigger
  List: typeof ComboboxList
  Status: typeof ComboboxStatus
  Portal: typeof ComboboxPortal
  Backdrop: typeof ComboboxBackdrop
  Positioner: typeof ComboboxPositioner
  Popup: typeof ComboboxPopup
  Arrow: typeof ComboboxArrow
  Icon: typeof ComboboxIcon
  Group: typeof ComboboxGroup
  GroupLabel: typeof ComboboxGroupLabel
  Item: typeof ComboboxItem
  ItemIndicator: typeof ComboboxItemIndicator
  Chips: typeof ComboboxChips
  Chip: typeof ComboboxChip
  ChipRemove: typeof ComboboxChipRemove
  Row: typeof ComboboxRow
  Collection: typeof ComboboxCollection
  Empty: typeof ComboboxEmpty
  Clear: typeof ComboboxClear
  Separator: typeof ComboboxSeparator
  useFilter: typeof useComboboxFilter
  useFilteredItems: typeof useFilteredItems
  createItems: typeof createComboboxItems
} = {
  Root: ComboboxRoot,
  Label: ComboboxLabel,
  Value: ComboboxValue,
  Input: ComboboxInput,
  InputGroup: ComboboxInputGroup,
  Trigger: ComboboxTrigger,
  List: ComboboxList,
  Status: ComboboxStatus,
  Portal: ComboboxPortal,
  Backdrop: ComboboxBackdrop,
  Positioner: ComboboxPositioner,
  Popup: ComboboxPopup,
  Arrow: ComboboxArrow,
  Icon: ComboboxIcon,
  Group: ComboboxGroup,
  GroupLabel: ComboboxGroupLabel,
  Item: ComboboxItem,
  ItemIndicator: ComboboxItemIndicator,
  Chips: ComboboxChips,
  Chip: ComboboxChip,
  ChipRemove: ComboboxChipRemove,
  Row: ComboboxRow,
  Collection: ComboboxCollection,
  Empty: ComboboxEmpty,
  Clear: ComboboxClear,
  Separator: ComboboxSeparator,
  useFilter: useComboboxFilter,
  useFilteredItems,
  createItems: createComboboxItems,
}

export const ComboboxInputDataAttributes = {
  popupSide: 'data-popup-side',
  listEmpty: 'data-list-empty',
} as const
