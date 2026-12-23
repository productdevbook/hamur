import type { JSX } from '@solidjs/web'
import type { RepeaterHandleState as CoreRepeaterHandleState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useRepeaterItemPart } from './context'

/**
 * The button that picks its row up: Space or Enter, a click, or a pointer drag.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export function RepeaterHandle(props: RepeaterHandleProps): JSX.Element {
  return useRepeaterItemPart('handle', props, 'button')
}

export interface RepeaterHandleState extends CoreRepeaterHandleState {}

export interface RepeaterHandleProps
  extends
    PartProps<RepeaterHandleState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the button stays focusable while it cannot move its row.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace RepeaterHandle {
  export type State = RepeaterHandleState
  export type Props = RepeaterHandleProps
}
