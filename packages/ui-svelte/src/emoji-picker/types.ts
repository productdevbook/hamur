import type { Snippet } from 'svelte'
import type {
  EmojiData,
  EmojiPickerCell,
  EmojiPickerDataSource,
  EmojiPickerEmoji,
  EmojiPickerGroup,
  EmojiPickerLabelsInput,
  EmojiPickerRow,
  EmojiPickerSearchEventDetails,
  EmojiPickerSelectEventDetails,
  EmojiPickerSkinTone,
  EmojiPickerSkinToneEventDetails,
  EmojiPickerValueEventDetails,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export interface EmojiPickerRootState {
  /** Whether the data is loading. */
  loading: boolean
  /** Whether no emoji matches the search or the data has none. */
  empty: boolean
  /** Whether a search is active. */
  searching: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** Whether the user should be unable to choose an emoji. */
  readOnly: boolean
  /** The number of emoji shown. */
  count: number
}

export type EmojiPickerRootEmojiSelectEventDetails = EmojiPickerSelectEventDetails
export type EmojiPickerRootValueChangeEventDetails = EmojiPickerValueEventDetails
export type EmojiPickerRootSearchChangeEventDetails = EmojiPickerSearchEventDetails
export type EmojiPickerRootSkinToneChangeEventDetails = EmojiPickerSkinToneEventDetails

export interface EmojiPickerRootProps extends PartProps<EmojiPickerRootState> {
  /**
   * The emoji: an `EmojiData` object, or a function that returns one or a promise of one. The
   * picker holds no emoji of its own.
   */
  data?: EmojiPickerDataSource | undefined
  /**
   * The emoji in each row.
   * @default 8
   */
  columns?: number | undefined
  /**
   * The skin tone applied to every emoji that has variants. Use when controlled.
   * @default 'none'
   */
  skinTone?: EmojiPickerSkinTone | undefined
  /**
   * The skin tone when the picker is initially rendered. Use when uncontrolled.
   * @default 'none'
   */
  defaultSkinTone?: EmojiPickerSkinTone | undefined
  /** Event handler called when the skin tone changes. */
  onSkinToneChange?:
    | ((skinTone: EmojiPickerSkinTone, eventDetails: EmojiPickerSkinToneEventDetails) => void)
    | undefined
  /**
   * The search text. Use when controlled.
   * @default ''
   */
  search?: string | undefined
  /**
   * The search text when the picker is initially rendered. Use when uncontrolled.
   * @default ''
   */
  defaultSearch?: string | undefined
  /** Event handler called when the search text changes. */
  onSearchChange?:
    | ((search: string, eventDetails: EmojiPickerSearchEventDetails) => void)
    | undefined
  /** Event handler called when an emoji is chosen. Cancel the details to stop the `value` change. */
  onEmojiSelect?:
    | ((emoji: EmojiPickerEmoji, eventDetails: EmojiPickerRootEmojiSelectEventDetails) => void)
    | undefined
  /**
   * Whether the chosen emoji is the picker's value: turns on `value`, `aria-selected` and the form
   * value.
   * @default false
   */
  selectable?: boolean | undefined
  /**
   * The chosen emoji: its glyph, or a custom emoji's `id`. Use when controlled; only with
   * `selectable`.
   */
  value?: string | null | undefined
  /** The chosen emoji when the picker is initially rendered. Use when uncontrolled. */
  defaultValue?: string | null | undefined
  /** Event handler called when the chosen emoji changes. */
  onValueChange?:
    | ((value: string | null, eventDetails: EmojiPickerRootValueChangeEventDetails) => void)
    | undefined
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /** The id of the form the hidden input belongs to. */
  form?: string | undefined
  /**
   * Whether the user must choose an emoji before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to choose an emoji or change the skin tone.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * The recently chosen emoji, newest first, as `EmojiPickerEmoji.value`. Shown as the first group
   * while there is no search. Keep the list with `addRecent`.
   */
  recent?: readonly string[] | undefined
  /** The ids of the groups to show, in order. All groups of the data by default. */
  groups?: readonly string[] | undefined
  /**
   * The highest Emoji version shown. `auto` hides what the platform cannot draw once mounted; a
   * number turns the detection off.
   * @default 'auto'
   */
  emojiVersion?: number | 'auto' | undefined
  /** Replaces the search match. Results keep the data order. */
  filter?: ((emoji: EmojiData['emojis'][number], query: string) => boolean) | undefined
  /**
   * Whether focus stays in the search field: it becomes a combobox that points at the highlighted
   * emoji.
   * @default false
   */
  keepSearchFocus?: boolean | undefined
  /**
   * Whether only the rows near the scroll position are rendered.
   * @default true
   */
  virtualized?: boolean | undefined
  /** The texts the picker adds. */
  labels?: EmojiPickerLabelsInput | undefined
  /** A ref to access the hidden `<input>` element. Its `current` is set while the input is mounted. */
  inputRef?:
    | { current: HTMLInputElement | null }
    | ((element: HTMLInputElement | null) => void)
    | undefined
}

export interface EmojiPickerSearchState {
  /** Whether a search is active. */
  searching: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}
export interface EmojiPickerSearchProps extends PartProps<EmojiPickerSearchState> {}

export interface EmojiPickerSearchClearState {
  /** Whether the button should ignore user interaction. */
  disabled: boolean
  /** Whether a search is active. */
  searching: boolean
}
export interface EmojiPickerSearchClearProps extends PartProps<EmojiPickerSearchClearState> {}

export interface EmojiPickerCategoriesState {}
export interface EmojiPickerCategoriesProps extends PartProps<EmojiPickerCategoriesState> {}

export interface EmojiPickerCategoryState {}
export interface EmojiPickerCategoryProps extends PartProps<EmojiPickerCategoryState> {
  /** The id of the group the button scrolls to. */
  value: string
}

export interface EmojiPickerViewportState {}
export interface EmojiPickerViewportProps extends PartProps<EmojiPickerViewportState> {}

export interface EmojiPickerLoadingState {}
export interface EmojiPickerLoadingProps extends PartProps<EmojiPickerLoadingState> {}

export interface EmojiPickerErrorState {}
export interface EmojiPickerErrorProps extends PartProps<EmojiPickerErrorState> {}

export interface EmojiPickerEmptyState {}
export interface EmojiPickerEmptyProps extends PartProps<EmojiPickerEmptyState> {}

export interface EmojiPickerListState {}

export interface EmojiPickerListData {
  /** The groups to render, with the rows of the window. */
  groups: EmojiPickerGroup[]
  /** The number of emoji shown. */
  count: number
}

export interface EmojiPickerListProps extends Omit<PartProps<EmojiPickerListState>, 'children'> {
  /** The groups to render. Called with the groups of the window and the count. */
  children?: Snippet<[list: EmojiPickerListData]> | undefined
}

export interface EmojiPickerGroupState {}

export interface EmojiPickerGroupProps extends Omit<PartProps<EmojiPickerGroupState>, 'children'> {
  /** The group to render, from the `List` children snippet. */
  group: EmojiPickerGroup
  /** The label and rows of the group, given the group and its rows. */
  children?: Snippet<[data: { group: EmojiPickerGroup; rows: EmojiPickerRow[] }]> | undefined
}

export interface EmojiPickerGroupLabelState {}

export interface EmojiPickerGroupLabelProps extends Omit<
  PartProps<EmojiPickerGroupLabelState>,
  'children'
> {
  /** The group the label names, from the `List` children snippet. */
  group: EmojiPickerGroup
  children?: Snippet<[data: { group: EmojiPickerGroup }]> | undefined
}

export interface EmojiPickerRowState {}

export interface EmojiPickerRowProps extends Omit<PartProps<EmojiPickerRowState>, 'children'> {
  /** The row to render, from the `List` children snippet. */
  row: EmojiPickerRow
  children?: Snippet<[data: { row: EmojiPickerRow; cells: EmojiPickerCell[] }]> | undefined
}

export interface EmojiPickerItemState {
  /** Whether the emoji is highlighted. */
  highlighted: boolean
  /** Whether the emoji is the value. */
  selected: boolean
  /** Whether the emoji is a custom image. */
  custom: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface EmojiPickerItemProps extends Omit<PartProps<EmojiPickerItemState>, 'children'> {
  /** The emoji to render, from the `List` children snippet. */
  cell: EmojiPickerCell
  children?: Snippet<[data: EmojiPickerItemState & { cell: EmojiPickerCell }]> | undefined
}

export interface EmojiPickerActiveEmojiState {
  /** Whether an emoji is highlighted. */
  active: boolean
  /** The glyph of the highlighted emoji. */
  emoji: string
  /** The name of the highlighted emoji. */
  name: string
  /** The value of the highlighted emoji. */
  value: string
  /** Whether the highlighted emoji is a custom image. */
  custom: boolean
  /** The image of a custom emoji. */
  src: string | null
}
export interface EmojiPickerActiveEmojiProps extends PartProps<EmojiPickerActiveEmojiState> {}

export interface EmojiPickerSkinToneState {}
export interface EmojiPickerSkinToneProps extends PartProps<EmojiPickerSkinToneState> {}

export interface EmojiPickerSkinToneItemState {
  /** Whether the skin tone is chosen. */
  checked: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  /** The skin tone the radio chooses. */
  tone: EmojiPickerSkinTone
}
export interface EmojiPickerSkinToneItemProps extends PartProps<EmojiPickerSkinToneItemState> {
  /**
   * The skin tone the radio chooses.
   * @default 'none'
   */
  value?: EmojiPickerSkinTone | undefined
}
