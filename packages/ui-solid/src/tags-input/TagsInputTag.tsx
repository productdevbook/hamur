import type { JSX } from '@solidjs/web'
import { tagsInputPrimitive, tagsInputTagDefaults } from '@hamur/ui-dom/tags-input'
import type { PartProps } from '../internals/Element'
import { TagListTag } from '../internals/tag-list'
import type { TagListTagState } from '../internals/tag-list'

/**
 * A tag: a row of the List with its one cell (`TagsInput.TagContent`).
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tags Input](https://base-ui.com/react/components/tags-input)
 */
export function TagsInputTag(props: TagsInputTagProps): JSX.Element {
  return TagListTag(tagsInputPrimitive, 'TagsInput', props, tagsInputTagDefaults)
}

export interface TagsInputTagState extends TagListTagState {
  /**
   * Whether the tag is being edited.
   */
  editing: boolean
}

export interface TagsInputTagProps
  extends
    PartProps<TagsInputTagState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  id?: string | undefined
  /**
   * The tag's text: the entry of `value` this tag shows.
   */
  value: string
  /**
   * The name the announcements read. By default the text of `TagsInput.TagText`.
   */
  label?: string | undefined
  /**
   * Whether the tag should ignore user interaction. It stays focusable and is never removed,
   * edited or moved.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the tag can be removed by a key, by `TagsInput.TagRemove` or by `TagsInput.Clear`.
   * @default true
   */
  removable?: boolean | undefined
}

export namespace TagsInputTag {
  export type State = TagsInputTagState
  export type Props = TagsInputTagProps
}
