import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { TagListPart } from '../internals/tag-list'
import type { UsePartProps } from '../internals/primitive'
import { tagGroupPrimitive } from '@hamur/ui-dom/tag-group'

/**
 * A button that removes its tag. Named "Remove" and the tag's text.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Tag Group](https://base-ui.com/react/components/tag-group)
 */
export function TagGroupTagRemove(props: TagGroupTagRemoveProps): JSX.Element {
  return TagListPart(tagGroupPrimitive, 'TagGroup', 'tagRemove', props as UsePartProps, 'button')
}

export interface TagGroupTagRemoveState {
  /**
   * Whether the button removes nothing: the tag is disabled or locked, the group is disabled,
   * or it has no `onRemove`.
   */
  disabled: boolean
}

export interface TagGroupTagRemoveProps
  extends
    PartProps<TagGroupTagRemoveState>,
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

export namespace TagGroupTagRemove {
  export type State = TagGroupTagRemoveState
  export type Props = TagGroupTagRemoveProps
}
