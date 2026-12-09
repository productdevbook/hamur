'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { listboxParts } from '../root/ListboxRoot'

/**
 * Content shown while the listbox has no items. Renders nothing otherwise.
 * It has no ARIA role, since only options and groups may sit inside a listbox.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export const ListboxEmpty = listboxParts.Empty as unknown as (
  props: ListboxEmpty.Props & React.RefAttributes<HTMLDivElement>,
) => React.JSX.Element

export interface ListboxEmptyState {}

export interface ListboxEmptyProps extends BaseUIComponentProps<'div', ListboxEmptyState> {}

export namespace ListboxEmpty {
  export type State = ListboxEmptyState
  export type Props = ListboxEmptyProps
}
