import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * A button that scrolls the grid to a group. It marks the group in view with `aria-current`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerCategory(props: EmojiPickerCategoryProps): JSX.Element {
  return usePart(
    useEmojiPickerInstance(),
    'category',
    merge(props, { key: createUniqueId() }) as UsePartProps,
    'button',
  )
}

export interface EmojiPickerCategoryState {}

export interface EmojiPickerCategoryProps
  extends
    PartProps<EmojiPickerCategoryState>,
    Omit<JSX.HTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The id of the group the button scrolls to.
   */
  value: string
}

export namespace EmojiPickerCategory {
  export type State = EmojiPickerCategoryState
  export type Props = EmojiPickerCategoryProps
}
