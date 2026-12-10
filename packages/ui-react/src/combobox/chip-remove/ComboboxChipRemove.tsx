'use client'
import * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { useComboboxChipContext } from '../chip/ComboboxChipContext'

/**
 * A button to remove a chip.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxChipRemove(
  props: ComboboxChipRemove.Props & React.RefAttributes<HTMLButtonElement>,
) {
  useComboboxChipContext()
  return usePart(
    useComboboxInstance(),
    'chipRemove',
    { ...props, partKey: React.useId() },
    'button',
  )
}

export interface ComboboxChipRemoveState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface ComboboxChipRemoveProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ComboboxChipRemoveState> {}

export namespace ComboboxChipRemove {
  export type State = ComboboxChipRemoveState
  export type Props = ComboboxChipRemoveProps
}
