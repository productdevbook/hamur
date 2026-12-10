'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { ComboboxRowContext } from './ComboboxRowContext'

/**
 * Displays a single row of items in a grid list.
 * Enable `grid` on the root component to turn the listbox into a grid.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxRow(props: ComboboxRow.Props & React.RefAttributes<HTMLDivElement>) {
  const element = usePart(useComboboxInstance(), 'row', { ...props, partKey: React.useId() }, 'div')
  return <ComboboxRowContext.Provider value>{element}</ComboboxRowContext.Provider>
}

export interface ComboboxRowState {}

export interface ComboboxRowProps extends BaseUIComponentProps<'div', ComboboxRowState> {}

export namespace ComboboxRow {
  export type State = ComboboxRowState
  export type Props = ComboboxRowProps
}
