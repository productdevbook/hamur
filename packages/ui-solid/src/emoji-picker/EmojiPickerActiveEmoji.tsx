import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * A preview of the highlighted emoji, hidden from assistive technology.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerActiveEmoji(props: EmojiPickerActiveEmojiProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'activeEmoji', props as UsePartProps, 'div')
}

export interface EmojiPickerActiveEmojiState {
  /**
   * Whether an emoji is highlighted.
   */
  active: boolean
  /**
   * The glyph of the highlighted emoji.
   */
  emoji: string
  /**
   * The name of the highlighted emoji.
   */
  name: string
  /**
   * The value of the highlighted emoji.
   */
  value: string
  /**
   * Whether the highlighted emoji is a custom image.
   */
  custom: boolean
  /**
   * The image of a custom emoji.
   */
  src: string | null
}

export interface EmojiPickerActiveEmojiProps
  extends
    PartProps<EmojiPickerActiveEmojiState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerActiveEmoji {
  export type State = EmojiPickerActiveEmojiState
  export type Props = EmojiPickerActiveEmojiProps
}
