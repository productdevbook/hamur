'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { ToolbarRootState } from '../root/ToolbarRoot'
import { useToolbarInstance } from '../root/ToolbarRoot'
import { ToolbarGroupContext } from '../root/ToolbarRootContext'

/**
 * Groups several toolbar items or toggles.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarGroup(componentProps: ToolbarGroup.Props) {
  const instance = useToolbarInstance()
  const disabled = Boolean(instance.options.disabled || componentProps.disabled)
  const context = React.useMemo(() => ({ disabled }), [disabled])
  return (
    <ToolbarGroupContext.Provider value={context}>
      {usePart(instance, 'group', componentProps as UsePartProps, 'div')}
    </ToolbarGroupContext.Provider>
  )
}

export interface ToolbarGroupState extends ToolbarRootState {}

export interface ToolbarGroupProps extends BaseUIComponentProps<'div', ToolbarGroupState> {
  /**
   * Disables the buttons and inputs in the group. Links remain usable.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace ToolbarGroup {
  export type State = ToolbarGroupState
  export type Props = ToolbarGroupProps
}
