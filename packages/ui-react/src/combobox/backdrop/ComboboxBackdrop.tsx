'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useComboboxInstance } from '../root/useComboboxInstance'
import type { TransitionStatus } from '../../internals/useTransitionStatus'

/**
 * An overlay displayed beneath the popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxBackdrop(
  props: ComboboxBackdrop.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useComboboxInstance(), 'backdrop', { ...props }, 'div')
}

export interface ComboboxBackdropProps extends BaseUIComponentProps<'div', ComboboxBackdropState> {}

export interface ComboboxBackdropState {
  /**
   * Whether the popup is currently open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export namespace ComboboxBackdrop {
  export type Props = ComboboxBackdropProps
  export type State = ComboboxBackdropState
}
