'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { ComboboxChipContext } from './ComboboxChipContext'

/**
 * An individual chip that represents a value in a multiselectable input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxChip(props: ComboboxChip.Props & React.RefAttributes<HTMLDivElement>) {
  const element = usePart(
    useComboboxInstance(),
    'chip',
    { ...props, partKey: React.useId() },
    'div',
  )
  return <ComboboxChipContext.Provider value>{element}</ComboboxChipContext.Provider>
}

export interface ComboboxChipState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface ComboboxChipProps extends BaseUIComponentProps<'div', ComboboxChipState> {}

export namespace ComboboxChip {
  export type State = ComboboxChipState
  export type Props = ComboboxChipProps
}
