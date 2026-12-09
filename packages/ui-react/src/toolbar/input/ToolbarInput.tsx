'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type { ToolbarRootState } from '../root/ToolbarRoot'
import { useToolbarItem } from '../root/ToolbarRoot'

/**
 * A native input element that integrates with Toolbar keyboard navigation.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarInput(componentProps: ToolbarInput.Props) {
  return useToolbarItem('input', componentProps, 'input')
}

export interface ToolbarInputState extends ToolbarRootState {
  /**
   * Whether the component is disabled.
   */
  disabled: boolean
  /**
   * Whether the component remains focusable when disabled.
   */
  focusable: boolean
}

export interface ToolbarInputProps extends BaseUIComponentProps<'input', ToolbarInputState> {
  /**
   * When `true` the item is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * When `true` the item remains focusable when disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  defaultValue?: React.ComponentProps<'input'>['defaultValue'] | undefined
}

export namespace ToolbarInput {
  export type State = ToolbarInputState
  export type Props = ToolbarInputProps
}
