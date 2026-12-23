import type { JSX } from '@solidjs/web'
import type { RepeaterButtonState as CoreRepeaterButtonState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useRepeaterItemPart } from './context'

/**
 * Removes its row.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export function RepeaterRemove(props: RepeaterRemoveProps): JSX.Element {
  return useRepeaterItemPart('remove', props, 'button')
}

export interface RepeaterRemoveState extends CoreRepeaterButtonState {}

export interface RepeaterRemoveProps
  extends
    PartProps<RepeaterRemoveState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the row cannot be removed.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace RepeaterRemove {
  export type State = RepeaterRemoveState
  export type Props = RepeaterRemoveProps
}
