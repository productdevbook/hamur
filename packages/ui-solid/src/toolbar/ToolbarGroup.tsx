import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { PartProps } from '../internals/Element'
import { ToolbarGroupContextProvider } from './context'
import type { ToolbarGroupContext } from './context'
import { useToolbarInstance } from './ToolbarRoot'
import type { ToolbarRootState } from './ToolbarRoot'

/**
 * Groups several toolbar items or toggles.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarGroup(props: ToolbarGroupProps): JSX.Element {
  const instance = useToolbarInstance()
  const root = useSelect(instance, (_, options) => Boolean(options.disabled))
  const context: ToolbarGroupContext = {
    get disabled() {
      return root() || Boolean(props.disabled)
    },
  }
  return createComponent(ToolbarGroupContextProvider, {
    value: context,
    get children() {
      return usePart(instance, 'group', props as UsePartProps, 'div')
    },
  })
}

export interface ToolbarGroupState extends ToolbarRootState {}

export interface ToolbarGroupProps
  extends
    PartProps<ToolbarGroupState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
