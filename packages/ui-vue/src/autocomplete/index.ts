import { Fragment, defineComponent, h } from 'vue'
import type { VNode } from 'vue'
import {
  autocompleteKind,
  autocompletePrimitive,
  autocompleteTags,
} from '@hamur/ui-dom/autocomplete'
import { getFilter } from '@hamur/ui-dom'
import { useOption } from '../primitive'
import type { WithProps } from '../primitive'
import type { ChangeEventDetails } from '@hamur/ui-core'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import { autocompleteRootCapability } from '../combobox/capability'
import { rootInstance } from '../combobox/lives'
import {
  ComboboxArrow,
  ComboboxBackdrop,
  ComboboxClear,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxIcon,
  ComboboxInput,
  ComboboxInputGroup,
  ComboboxItem,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxRow,
  ComboboxSeparator,
  ComboboxSeparatorDataAttributes,
  ComboboxStatus,
  ComboboxTrigger,
  useFilteredItems,
} from '../combobox'

const parts = anchoredPopupParts(
  autocompletePrimitive,
  autocompleteTags,
  'Autocomplete',
  {},
  { capability: autocompleteRootCapability, commits: true, bindFirst: true },
)

const inputOf = (state: any, options: any) => autocompleteKind.input(state, options)

/**
 * A text label of the current input value. Renders no element of its own; the default slot is
 * called with the value.
 */
export const AutocompleteValue = /* @__PURE__ */ defineComponent({
  name: 'AutocompleteValue',
  inheritAttrs: false,
  setup(_, { slots }) {
    const input = useOption(rootInstance(), inputOf)
    return () => {
      const value = slots.default ? slots.default(String(input.value)) : input.value
      return h(
        Fragment,
        value == null ? [] : Array.isArray(value) ? (value as VNode[]) : [String(value)],
      )
    }
  },
})

/**
 * Groups all parts of the autocomplete.
 * Doesn't render its own HTML element.
 */
export const AutocompleteRoot: WithProps<
  typeof parts.Root,
  {
    onValueChange?: ((value: string, eventDetails: ChangeEventDetails) => void) | undefined
  }
> = parts.Root as never

export const AutocompleteSeparatorDataAttributes = ComboboxSeparatorDataAttributes

export {
  ComboboxArrow as AutocompleteArrow,
  ComboboxBackdrop as AutocompleteBackdrop,
  ComboboxClear as AutocompleteClear,
  ComboboxCollection as AutocompleteCollection,
  ComboboxEmpty as AutocompleteEmpty,
  ComboboxGroup as AutocompleteGroup,
  ComboboxGroupLabel as AutocompleteGroupLabel,
  ComboboxIcon as AutocompleteIcon,
  ComboboxInput as AutocompleteInput,
  ComboboxInputGroup as AutocompleteInputGroup,
  ComboboxItem as AutocompleteItem,
  ComboboxList as AutocompleteList,
  ComboboxPopup as AutocompletePopup,
  ComboboxPortal as AutocompletePortal,
  ComboboxPositioner as AutocompletePositioner,
  ComboboxRow as AutocompleteRow,
  ComboboxSeparator as AutocompleteSeparator,
  ComboboxStatus as AutocompleteStatus,
  ComboboxTrigger as AutocompleteTrigger,
}

export const Autocomplete: {
  Root: typeof AutocompleteRoot
  Value: typeof AutocompleteValue
  Trigger: typeof ComboboxTrigger
  Input: typeof ComboboxInput
  InputGroup: typeof ComboboxInputGroup
  Icon: typeof ComboboxIcon
  Clear: typeof ComboboxClear
  List: typeof ComboboxList
  Status: typeof ComboboxStatus
  Portal: typeof ComboboxPortal
  Backdrop: typeof ComboboxBackdrop
  Positioner: typeof ComboboxPositioner
  Popup: typeof ComboboxPopup
  Arrow: typeof ComboboxArrow
  Group: typeof ComboboxGroup
  GroupLabel: typeof ComboboxGroupLabel
  Item: typeof ComboboxItem
  Row: typeof ComboboxRow
  Collection: typeof ComboboxCollection
  Empty: typeof ComboboxEmpty
  Separator: typeof ComboboxSeparator
  useFilter: typeof getFilter
  useFilteredItems: typeof useFilteredItems
} = {
  Root: AutocompleteRoot,
  Value: AutocompleteValue,
  Trigger: ComboboxTrigger,
  Input: ComboboxInput,
  InputGroup: ComboboxInputGroup,
  Icon: ComboboxIcon,
  Clear: ComboboxClear,
  List: ComboboxList,
  Status: ComboboxStatus,
  Portal: ComboboxPortal,
  Backdrop: ComboboxBackdrop,
  Positioner: ComboboxPositioner,
  Popup: ComboboxPopup,
  Arrow: ComboboxArrow,
  Group: ComboboxGroup,
  GroupLabel: ComboboxGroupLabel,
  Item: ComboboxItem,
  Row: ComboboxRow,
  Collection: ComboboxCollection,
  Empty: ComboboxEmpty,
  Separator: ComboboxSeparator,
  useFilter: getFilter,
  useFilteredItems,
}
