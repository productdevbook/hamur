import type { JSX } from '@solidjs/web'
import type { RepeaterButtonState as CoreRepeaterButtonState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createComponent } from 'solid-js'
import { parts } from './RepeaterRoot'

/**
 * Brings the last removed row back with what was typed in it.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export function RepeaterUndo(props: RepeaterUndoProps): JSX.Element {
  return createComponent(parts.Undo, props as never)
}

export interface RepeaterUndoState extends CoreRepeaterButtonState {}

export interface RepeaterUndoProps
  extends
    PartProps<RepeaterUndoState>,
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

export namespace RepeaterUndo {
  export type State = RepeaterUndoState
  export type Props = RepeaterUndoProps
}
