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
import type { TokenFieldPartProps } from './context'

export type TokenFieldPortalState = ComboboxPortalState
export type TokenFieldPortalProps = TokenFieldPartProps<ComboboxPortalProps, TokenFieldPortalState>
export const TokenFieldPortal: (props: TokenFieldPortalProps) => any = ComboboxPortal as never

export type TokenFieldPopupState = ComboboxPopupState
export type TokenFieldPopupProps = TokenFieldPartProps<ComboboxPopupProps, TokenFieldPopupState>
export const TokenFieldPopup: (props: TokenFieldPopupProps) => any = ComboboxPopup as never

export type TokenFieldArrowState = ComboboxArrowState
export type TokenFieldArrowProps = TokenFieldPartProps<ComboboxArrowProps, TokenFieldArrowState>
export const TokenFieldArrow: (props: TokenFieldArrowProps) => any = ComboboxArrow as never

export type TokenFieldListState = ComboboxListState
export type TokenFieldListProps = TokenFieldPartProps<ComboboxListProps, TokenFieldListState>
export const TokenFieldList: (props: TokenFieldListProps) => any = ComboboxList as never

export type TokenFieldItemState = ComboboxItemState
export type TokenFieldItemProps = TokenFieldPartProps<ComboboxItemProps, TokenFieldItemState>
export const TokenFieldItem: (props: TokenFieldItemProps) => any = ComboboxItem as never

export type TokenFieldEmptyState = ComboboxEmptyState
export type TokenFieldEmptyProps = TokenFieldPartProps<ComboboxEmptyProps, TokenFieldEmptyState>
export const TokenFieldEmpty: (props: TokenFieldEmptyProps) => any = ComboboxEmpty as never

export type TokenFieldGroupState = ComboboxGroupState
export type TokenFieldGroupProps = TokenFieldPartProps<ComboboxGroupProps, TokenFieldGroupState>
export const TokenFieldGroup: (props: TokenFieldGroupProps) => any = ComboboxGroup as never

export type TokenFieldGroupLabelState = ComboboxGroupLabelState
export type TokenFieldGroupLabelProps = TokenFieldPartProps<
  ComboboxGroupLabelProps,
  TokenFieldGroupLabelState
>
export const TokenFieldGroupLabel: (props: TokenFieldGroupLabelProps) => any =
  ComboboxGroupLabel as never

export type TokenFieldRowState = ComboboxRowState
export type TokenFieldRowProps = TokenFieldPartProps<ComboboxRowProps, TokenFieldRowState>
export const TokenFieldRow: (props: TokenFieldRowProps) => any = ComboboxRow as never

export type TokenFieldSeparatorState = ListboxSeparatorState
export type TokenFieldSeparatorProps = TokenFieldPartProps<
  ListboxSeparatorProps,
  TokenFieldSeparatorState
>
export const TokenFieldSeparator: (props: TokenFieldSeparatorProps) => any =
  ComboboxSeparator as never
