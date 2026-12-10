'use client'
import * as React from 'react'
import type { BaseUIComponentProps, HTMLProps, NativeButtonProps } from '../../internals/types'
import { useButton } from '../../internals/use-button'
import { useRenderElement } from '../../internals/useRenderElement'
import { getFilterDropdownClearProps } from '@hamur/ui-dom/popups/filterDropdown'
import {
  useFilterDropdownRootContext,
  useFilterDropdownValueContext,
} from '../root/FilterDropdownRootContext'

/**
 * @internal
 */
export const FilterDropdownClear = React.forwardRef(function FilterDropdownClear(
  componentProps: FilterDropdownClear.Props,
  forwardedRef: React.ForwardedRef<HTMLButtonElement>,
) {
  const {
    render,
    className,
    style,
    disabled: disabledProp = false,
    nativeButton = true,
    ...elementProps
  } = componentProps

  const context = useFilterDropdownRootContext()
  const value = useFilterDropdownValueContext()

  const disabled = context.disabled || disabledProp
  const visible = value !== ''

  const { buttonRef, getButtonProps } = useButton({ disabled, native: nativeButton })

  // `visible` is deliberately absent from the state: the component renders nothing when it is
  // false, so a `data-visible` attribute would be present on every rendered instance.
  const state: FilterDropdownClearState = {
    disabled,
  }

  return useRenderElement('button', componentProps, {
    enabled: visible,
    state,
    ref: [forwardedRef, buttonRef],
    props: [
      getFilterDropdownClearProps(context) as unknown as HTMLProps,
      elementProps,
      getButtonProps,
    ],
  })
})

export interface FilterDropdownClearState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface FilterDropdownClearProps
  extends NativeButtonProps, BaseUIComponentProps<'button', FilterDropdownClearState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace FilterDropdownClear {
  export type Props = FilterDropdownClearProps
  export type State = FilterDropdownClearState
}
