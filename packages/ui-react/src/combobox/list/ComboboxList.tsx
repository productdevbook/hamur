'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { comboboxParts } from '../root/ComboboxRoot'
import { ComboboxCollection } from '../collection/ComboboxCollection'

const List = comboboxParts.List

/**
 * A list container for the items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxList(props: ComboboxList.Props & React.RefAttributes<HTMLDivElement>) {
  const { children } = props
  // A function child is the closed template: an implicit Collection of the filtered items.
  const content = React.useMemo(
    () =>
      typeof children === 'function' ? (
        <ComboboxCollection>{children}</ComboboxCollection>
      ) : (
        children
      ),
    [children],
  )
  return <List {...props}>{content}</List>
}

export interface ComboboxListState {
  /**
   * Whether the list is empty.
   */
  empty: boolean
}

export interface ComboboxListProps extends Omit<
  BaseUIComponentProps<'div', ComboboxListState>,
  'children'
> {
  children?: React.ReactNode | ((item: any, index: number) => React.ReactNode)
}

export namespace ComboboxList {
  export type State = ComboboxListState
  export type Props = ComboboxListProps
}
