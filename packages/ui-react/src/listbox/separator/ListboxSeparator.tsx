'use client'
import type * as React from 'react'
import { listboxParts } from '../root/ListboxRoot'
import type { BaseUIComponentProps, Orientation } from '../../internals/types'

export interface ListboxSeparatorState {
  /**
   * The orientation of the separator.
   */
  orientation: Orientation
}

export interface ListboxSeparatorProps extends BaseUIComponentProps<'div', ListboxSeparatorState> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
}

/**
 * A visual separator between items or groups.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export const ListboxSeparator = listboxParts.Separator as unknown as (
  props: ListboxSeparatorProps & React.RefAttributes<HTMLDivElement>,
) => React.JSX.Element

export namespace ListboxSeparator {
  export type Props = ListboxSeparatorProps
  export type State = ListboxSeparatorState
}
