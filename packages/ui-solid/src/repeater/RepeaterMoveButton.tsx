import type { JSX } from '@solidjs/web'
import type {
  RepeaterMoveButtonState as CoreRepeaterMoveButtonState,
  RepeaterMoveTarget,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useRepeaterItemPart } from './context'

/**
 * A button that moves its row one place, or to the start or the end.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export function RepeaterMoveButton(props: RepeaterMoveButtonProps): JSX.Element {
  return useRepeaterItemPart('moveButton', props, 'button')
}

export interface RepeaterMoveButtonState extends CoreRepeaterMoveButtonState {}

export interface RepeaterMoveButtonProps
  extends
    PartProps<RepeaterMoveButtonState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Where the button moves its row.
   */
  to: RepeaterMoveTarget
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

export namespace RepeaterMoveButton {
  export type State = RepeaterMoveButtonState
  export type Props = RepeaterMoveButtonProps
}
