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
import type { TokenFieldPartProps } from '../utils/TokenFieldPartProps'

export type TokenFieldPortalState = ComboboxPortalState
export type TokenFieldPortalProps = TokenFieldPartProps<ComboboxPortalProps, TokenFieldPortalState>
export const TokenFieldPortal = ComboboxPortal as unknown as React.ForwardRefExoticComponent<
  TokenFieldPortalProps & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldPopupState = ComboboxPopupState
export type TokenFieldPopupProps = TokenFieldPartProps<ComboboxPopupProps, TokenFieldPopupState>
export const TokenFieldPopup = ComboboxPopup as unknown as React.ForwardRefExoticComponent<
  TokenFieldPopupProps & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldArrowState = ComboboxArrowState
export type TokenFieldArrowProps = TokenFieldPartProps<ComboboxArrowProps, TokenFieldArrowState>
export const TokenFieldArrow = ComboboxArrow as unknown as React.ForwardRefExoticComponent<
  TokenFieldArrowProps & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldListState = ComboboxListState
export type TokenFieldListProps = TokenFieldPartProps<ComboboxListProps, TokenFieldListState>
export const TokenFieldList = ComboboxList as unknown as React.ForwardRefExoticComponent<
  TokenFieldListProps & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldItemState = AutocompleteItemState
export type TokenFieldItemProps = TokenFieldPartProps<AutocompleteItemProps, TokenFieldItemState>
export const TokenFieldItem = AutocompleteItem as unknown as React.ForwardRefExoticComponent<
  TokenFieldItemProps & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldEmptyState = ComboboxEmptyState
export type TokenFieldEmptyProps = TokenFieldPartProps<ComboboxEmptyProps, TokenFieldEmptyState>
export const TokenFieldEmpty = ComboboxEmpty as unknown as React.ForwardRefExoticComponent<
  TokenFieldEmptyProps & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldGroupState = ComboboxGroupState
export type TokenFieldGroupProps = TokenFieldPartProps<ComboboxGroupProps, TokenFieldGroupState>
export const TokenFieldGroup = ComboboxGroup as unknown as React.ForwardRefExoticComponent<
  TokenFieldGroupProps & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldGroupLabelState = ComboboxGroupLabelState
export type TokenFieldGroupLabelProps = TokenFieldPartProps<
  ComboboxGroupLabelProps,
  TokenFieldGroupLabelState
>
export const TokenFieldGroupLabel =
  ComboboxGroupLabel as unknown as React.ForwardRefExoticComponent<
    TokenFieldGroupLabelProps & React.RefAttributes<HTMLDivElement>
  >

export type TokenFieldRowState = ComboboxRowState
export type TokenFieldRowProps = TokenFieldPartProps<ComboboxRowProps, TokenFieldRowState>
export const TokenFieldRow = ComboboxRow as unknown as React.ForwardRefExoticComponent<
  TokenFieldRowProps & React.RefAttributes<HTMLDivElement>
>

export type TokenFieldSeparatorState = AutocompleteSeparatorState
export type TokenFieldSeparatorProps = TokenFieldPartProps<
  AutocompleteSeparatorProps,
  TokenFieldSeparatorState
>
export const TokenFieldSeparator =
  AutocompleteSeparator as unknown as React.ForwardRefExoticComponent<
    TokenFieldSeparatorProps & React.RefAttributes<HTMLDivElement>
  >
