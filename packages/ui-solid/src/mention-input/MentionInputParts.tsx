import { ComboboxPortal } from '../combobox/ComboboxPortal'
import type { ComboboxPortalProps, ComboboxPortalState } from '../combobox/ComboboxPortal'
import { ComboboxPopup } from '../combobox/ComboboxPopup'
import type { ComboboxPopupProps, ComboboxPopupState } from '../combobox/ComboboxPopup'
import { ComboboxArrow } from '../combobox/ComboboxArrow'
import type { ComboboxArrowProps, ComboboxArrowState } from '../combobox/ComboboxArrow'
import { ComboboxList } from '../combobox/ComboboxList'
import type { ComboboxListProps, ComboboxListState } from '../combobox/ComboboxList'
import { ComboboxItem } from '../combobox/ComboboxItem'
import type { ComboboxItemProps, ComboboxItemState } from '../combobox/ComboboxItem'
import { ComboboxEmpty } from '../combobox/ComboboxEmpty'
import type { ComboboxEmptyProps, ComboboxEmptyState } from '../combobox/ComboboxEmpty'
import { ComboboxGroup } from '../combobox/ComboboxGroup'
import type { ComboboxGroupProps, ComboboxGroupState } from '../combobox/ComboboxGroup'
import { ComboboxGroupLabel } from '../combobox/ComboboxGroupLabel'
import type {
  ComboboxGroupLabelProps,
  ComboboxGroupLabelState,
} from '../combobox/ComboboxGroupLabel'
import { ComboboxRow } from '../combobox/ComboboxRow'
import type { ComboboxRowProps, ComboboxRowState } from '../combobox/ComboboxRow'
import { ComboboxSeparator } from '../combobox/ComboboxSeparator'
import type { ListboxSeparatorProps, ListboxSeparatorState } from '../internals/ListboxSeparator'
import type { MentionInputPartProps } from './context'

export type MentionInputPortalState = ComboboxPortalState
export type MentionInputPortalProps = MentionInputPartProps<
  ComboboxPortalProps,
  MentionInputPortalState
>
export const MentionInputPortal: (props: MentionInputPortalProps) => any = ComboboxPortal as never

export type MentionInputPopupState = ComboboxPopupState
export type MentionInputPopupProps = MentionInputPartProps<
  ComboboxPopupProps,
  MentionInputPopupState
>
export const MentionInputPopup: (props: MentionInputPopupProps) => any = ComboboxPopup as never

export type MentionInputArrowState = ComboboxArrowState
export type MentionInputArrowProps = MentionInputPartProps<
  ComboboxArrowProps,
  MentionInputArrowState
>
export const MentionInputArrow: (props: MentionInputArrowProps) => any = ComboboxArrow as never

export type MentionInputListState = ComboboxListState
export type MentionInputListProps = MentionInputPartProps<ComboboxListProps, MentionInputListState>
export const MentionInputList: (props: MentionInputListProps) => any = ComboboxList as never

export type MentionInputItemState = ComboboxItemState
export type MentionInputItemProps = MentionInputPartProps<ComboboxItemProps, MentionInputItemState>
export const MentionInputItem: (props: MentionInputItemProps) => any = ComboboxItem as never

export type MentionInputEmptyState = ComboboxEmptyState
export type MentionInputEmptyProps = MentionInputPartProps<
  ComboboxEmptyProps,
  MentionInputEmptyState
>
export const MentionInputEmpty: (props: MentionInputEmptyProps) => any = ComboboxEmpty as never

export type MentionInputGroupState = ComboboxGroupState
export type MentionInputGroupProps = MentionInputPartProps<
  ComboboxGroupProps,
  MentionInputGroupState
>
export const MentionInputGroup: (props: MentionInputGroupProps) => any = ComboboxGroup as never

export type MentionInputGroupLabelState = ComboboxGroupLabelState
export type MentionInputGroupLabelProps = MentionInputPartProps<
  ComboboxGroupLabelProps,
  MentionInputGroupLabelState
>
export const MentionInputGroupLabel: (props: MentionInputGroupLabelProps) => any =
  ComboboxGroupLabel as never

export type MentionInputRowState = ComboboxRowState
export type MentionInputRowProps = MentionInputPartProps<ComboboxRowProps, MentionInputRowState>
export const MentionInputRow: (props: MentionInputRowProps) => any = ComboboxRow as never

export type MentionInputSeparatorState = ListboxSeparatorState
export type MentionInputSeparatorProps = MentionInputPartProps<
  ListboxSeparatorProps,
  MentionInputSeparatorState
>
export const MentionInputSeparator: (props: MentionInputSeparatorProps) => any =
  ComboboxSeparator as never
