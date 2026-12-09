import type { JSX } from '@solidjs/web'
import type {
  SortableListMoveButtonState as CoreSortableListMoveButtonState,
  SortableListMoveTarget,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useSortableListItemPart } from './context'

/**
 * A button that moves its Item one place, or to the start or the end. While the move does not
 * apply it is `aria-disabled` and keeps focus.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export function SortableListMoveButton(props: SortableListMoveButtonProps): JSX.Element {
  return useSortableListItemPart('moveButton', props, 'button')
}

export interface SortableListMoveButtonState extends CoreSortableListMoveButtonState {}

export interface SortableListMoveButtonProps
  extends
    PartProps<SortableListMoveButtonState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'aria-label' | 'aria-labelledby'
    > {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /**
   * Where the button moves its Item: one place back or forward, or to the start or the end.
   */
  to: SortableListMoveTarget
  /**
   * Whether the button stays focusable while its move does not apply.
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

export namespace SortableListMoveButton {
  export type State = SortableListMoveButtonState
  export type Props = SortableListMoveButtonProps
}
