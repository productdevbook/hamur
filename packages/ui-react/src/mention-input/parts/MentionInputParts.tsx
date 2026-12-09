'use client'
import type * as React from 'react'
import { ComboboxArrow } from '../../combobox/arrow/ComboboxArrow'
import type { ComboboxArrowProps, ComboboxArrowState } from '../../combobox/arrow/ComboboxArrow'
import { ComboboxEmpty } from '../../combobox/empty/ComboboxEmpty'
import type { ComboboxEmptyProps, ComboboxEmptyState } from '../../combobox/empty/ComboboxEmpty'
import { ComboboxGroup } from '../../combobox/group/ComboboxGroup'
import type { ComboboxGroupProps, ComboboxGroupState } from '../../combobox/group/ComboboxGroup'
import { ComboboxGroupLabel } from '../../combobox/group-label/ComboboxGroupLabel'
import type {
  ComboboxGroupLabelProps,
  ComboboxGroupLabelState,
} from '../../combobox/group-label/ComboboxGroupLabel'
import { ComboboxList } from '../../combobox/list/ComboboxList'
import type { ComboboxListProps, ComboboxListState } from '../../combobox/list/ComboboxList'
import { ComboboxPopup } from '../../combobox/popup/ComboboxPopup'
import type { ComboboxPopupProps, ComboboxPopupState } from '../../combobox/popup/ComboboxPopup'
import { ComboboxPortal } from '../../combobox/portal/ComboboxPortal'
import type { ComboboxPortalProps, ComboboxPortalState } from '../../combobox/portal/ComboboxPortal'
import { ComboboxRow } from '../../combobox/row/ComboboxRow'
import type { ComboboxRowProps, ComboboxRowState } from '../../combobox/row/ComboboxRow'
import { AutocompleteItem } from '../../autocomplete/item/AutocompleteItem'
import type {
  AutocompleteItemProps,
  AutocompleteItemState,
} from '../../autocomplete/item/AutocompleteItem'
import { AutocompleteSeparator } from '../../autocomplete/separator/AutocompleteSeparator'
import type {
  AutocompleteSeparatorProps,
  AutocompleteSeparatorState,
} from '../../autocomplete/separator/AutocompleteSeparator'
import type { MentionInputPartProps } from '../utils/MentionInputPartProps'

export type MentionInputPortalState = ComboboxPortalState
export type MentionInputPortalProps = MentionInputPartProps<
  ComboboxPortalProps,
  MentionInputPortalState
>
export const MentionInputPortal = ComboboxPortal as unknown as React.ForwardRefExoticComponent<
  MentionInputPortalProps & React.RefAttributes<HTMLDivElement>
>

export type MentionInputPopupState = ComboboxPopupState
export type MentionInputPopupProps = MentionInputPartProps<
  ComboboxPopupProps,
  MentionInputPopupState
>
export const MentionInputPopup = ComboboxPopup as unknown as React.ForwardRefExoticComponent<
  MentionInputPopupProps & React.RefAttributes<HTMLDivElement>
>

export type MentionInputArrowState = ComboboxArrowState
export type MentionInputArrowProps = MentionInputPartProps<
  ComboboxArrowProps,
  MentionInputArrowState
>
export const MentionInputArrow = ComboboxArrow as unknown as React.ForwardRefExoticComponent<
  MentionInputArrowProps & React.RefAttributes<HTMLDivElement>
>

export type MentionInputListState = ComboboxListState
export type MentionInputListProps = MentionInputPartProps<ComboboxListProps, MentionInputListState>
export const MentionInputList = ComboboxList as unknown as React.ForwardRefExoticComponent<
  MentionInputListProps & React.RefAttributes<HTMLDivElement>
>

export type MentionInputItemState = AutocompleteItemState
export type MentionInputItemProps = MentionInputPartProps<
  AutocompleteItemProps,
  MentionInputItemState
>
export const MentionInputItem = AutocompleteItem as unknown as React.ForwardRefExoticComponent<
  MentionInputItemProps & React.RefAttributes<HTMLDivElement>
>

export type MentionInputEmptyState = ComboboxEmptyState
export type MentionInputEmptyProps = MentionInputPartProps<
  ComboboxEmptyProps,
  MentionInputEmptyState
>
export const MentionInputEmpty = ComboboxEmpty as unknown as React.ForwardRefExoticComponent<
  MentionInputEmptyProps & React.RefAttributes<HTMLDivElement>
>

export type MentionInputGroupState = ComboboxGroupState
export type MentionInputGroupProps = MentionInputPartProps<
  ComboboxGroupProps,
  MentionInputGroupState
>
export const MentionInputGroup = ComboboxGroup as unknown as React.ForwardRefExoticComponent<
  MentionInputGroupProps & React.RefAttributes<HTMLDivElement>
>

export type MentionInputGroupLabelState = ComboboxGroupLabelState
export type MentionInputGroupLabelProps = MentionInputPartProps<
  ComboboxGroupLabelProps,
  MentionInputGroupLabelState
>
export const MentionInputGroupLabel =
  ComboboxGroupLabel as unknown as React.ForwardRefExoticComponent<
    MentionInputGroupLabelProps & React.RefAttributes<HTMLDivElement>
  >

export type MentionInputRowState = ComboboxRowState
export type MentionInputRowProps = MentionInputPartProps<ComboboxRowProps, MentionInputRowState>
export const MentionInputRow = ComboboxRow as unknown as React.ForwardRefExoticComponent<
  MentionInputRowProps & React.RefAttributes<HTMLDivElement>
>

export type MentionInputSeparatorState = AutocompleteSeparatorState
export type MentionInputSeparatorProps = MentionInputPartProps<
  AutocompleteSeparatorProps,
  MentionInputSeparatorState
>
export const MentionInputSeparator =
  AutocompleteSeparator as unknown as React.ForwardRefExoticComponent<
    MentionInputSeparatorProps & React.RefAttributes<HTMLDivElement>
  >
