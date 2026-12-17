import type { JSX } from '@solidjs/web'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TransitionStatus } from '../internals/transition'

/**
 * Removes every removable tag and the Input's text, then focuses the Input. Rendered while there
 * is something to clear. It has no default name: give it one.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputClear(props: TagsInputClearProps): JSX.Element {
  return usePart(
    useRootInstance(tagsInputPrimitive, 'TagsInput'),
    'clear',
    props as UsePartProps,
    'button',
  )
}

export interface TagsInputClearState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether there is something to clear.
   */
  visible: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface TagsInputClearProps
  extends
    PartProps<TagsInputClearState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the component should remain mounted in the DOM when there is nothing to clear.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace TagsInputClear {
  export type State = TagsInputClearState
  export type Props = TagsInputClearProps
}
