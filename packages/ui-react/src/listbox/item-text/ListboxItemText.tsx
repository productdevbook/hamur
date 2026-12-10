'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { listboxParts } from '../root/ListboxRoot'

/**
 * A text label of the listbox item.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export const ListboxItemText = listboxParts.ItemText as unknown as (
  props: ListboxItemText.Props & React.RefAttributes<HTMLDivElement>,
) => React.JSX.Element

export interface ListboxItemTextState {}

export interface ListboxItemTextProps extends BaseUIComponentProps<'div', ListboxItemTextState> {}

export namespace ListboxItemText {
  export type State = ListboxItemTextState
  export type Props = ListboxItemTextProps
}
