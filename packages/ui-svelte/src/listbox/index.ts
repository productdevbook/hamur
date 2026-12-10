export * as Listbox from './parts/index.parts'
export type {
  ListboxRootProps,
  ListboxRootState,
  ListboxChangeEventReason,
  ListboxChangeEventDetails,
  ListboxItemProps,
  ListboxItemState,
  ListboxItemIndicatorProps,
  ListboxItemIndicatorState,
  ListboxItemTextProps,
  ListboxEmptyProps,
  ListboxGroupProps,
  ListboxGroupLabelProps,
  ListboxSeparatorProps,
  ListboxSeparatorState,
} from './types'

export const ListboxRootDataAttributes = {
  disabled: 'data-disabled',
  readOnly: 'data-readonly',
  required: 'data-required',
  multiple: 'data-multiple',
  orientation: 'data-orientation',
} as const
export const ListboxItemDataAttributes = {
  selected: 'data-selected',
  highlighted: 'data-highlighted',
  disabled: 'data-disabled',
} as const
export const ListboxSeparatorDataAttributes = { orientation: 'data-orientation' } as const
