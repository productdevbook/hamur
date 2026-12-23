import type { JSX } from '@solidjs/web'
import type { RepeaterButtonState as CoreRepeaterButtonState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createComponent } from 'solid-js'
import { parts } from './RepeaterRoot'

/**
 * Adds a row at the end and moves focus to its first field.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export function RepeaterAdd(props: RepeaterAddProps): JSX.Element {
  return createComponent(parts.Add, props as never)
}

export interface RepeaterAddState extends CoreRepeaterButtonState {}

export interface RepeaterAddProps
  extends
    PartProps<RepeaterAddState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace RepeaterAdd {
  export type State = RepeaterAddState
  export type Props = RepeaterAddProps
}
