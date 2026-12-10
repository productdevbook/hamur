'use client'
import * as React from 'react'
import { isToolbarItemDisabled } from '@hamur/ui-dom/toolbar'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { ToolbarRootState } from '../root/ToolbarRoot'
import { useToolbarInstance, useToolbarItem } from '../root/ToolbarRoot'
import { useToolbarGroupContext } from '../root/ToolbarRootContext'

/**
 * A button that can be used as-is or as a trigger for other components.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarButton(componentProps: ToolbarButton.Props) {
  const { render } = componentProps
  const instance = useToolbarInstance()
  const groupDisabled = useToolbarGroupContext()?.disabled
  // A `render` element (another Base UI component, such as Menu.Trigger) gets `disabled` to derive
  // its own disabled state; the default button gets none, so a focusable disabled button stays
  // hoverable (tooltips).
  const props = React.isValidElement(render)
    ? {
        ...componentProps,
        render: React.cloneElement(render, {
          disabled: isToolbarItemDisabled(undefined, instance.options as never, {
            groupDisabled,
            disabled: componentProps.disabled,
          }),
        } as object),
      }
    : componentProps
  return useToolbarItem('button', props, 'button')
}

export interface ToolbarButtonState extends ToolbarRootState {
  /**
   * Whether the component is disabled.
   */
  disabled: boolean
  /**
   * Whether the component remains focusable when disabled.
   */
  focusable: boolean
}

export interface ToolbarButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ToolbarButtonState> {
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
}

export namespace ToolbarButton {
  export type State = ToolbarButtonState
  export type Props = ToolbarButtonProps
}
