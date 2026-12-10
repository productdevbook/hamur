import type { JSX } from '@solidjs/web'
import type { SortableListHandleState as CoreSortableListHandleState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useSortableListItemPart } from './context'

/**
 * The button that picks its Item up: Space or Enter, a click, or a pointer drag.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export function SortableListHandle(props: SortableListHandleProps): JSX.Element {
  return useSortableListItemPart('handle', props, 'button')
}

export interface SortableListHandleState extends CoreSortableListHandleState {}

export interface SortableListHandleProps
  extends
    PartProps<SortableListHandleState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby' | 'aria-describedby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  'aria-describedby'?: string | undefined
  /**
   * Whether the Handle stays focusable while it cannot move its Item.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace SortableListHandle {
  export type State = SortableListHandleState
  export type Props = SortableListHandleProps
}
