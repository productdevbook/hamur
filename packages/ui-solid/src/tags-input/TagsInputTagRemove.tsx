import type { JSX } from '@solidjs/web'
import { tagsInputPrimitive } from '@hamur/ui-dom/tags-input'
import type { PartProps } from '../internals/Element'
import type { UsePartProps } from '../internals/primitive'
import { TagListPart } from '../internals/tag-list'

/**
 * A button that removes its tag. Named "Remove" and the tag's text.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputTagRemove(props: TagsInputTagRemoveProps): JSX.Element {
  return TagListPart(tagsInputPrimitive, 'TagsInput', 'tagRemove', props as UsePartProps, 'button')
}

export interface TagsInputTagRemoveState {
  /**
   * Whether the button removes nothing: the tag is disabled or locked, or the component is
   * disabled or read-only.
   */
  disabled: boolean
}

export interface TagsInputTagRemoveProps
  extends
    PartProps<TagsInputTagRemoveState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  id?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace TagsInputTagRemove {
  export type State = TagsInputTagRemoveState
  export type Props = TagsInputTagRemoveProps
}
