import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * The radio group that chooses the skin tone.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerSkinTone(props: EmojiPickerSkinToneProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'skinTone', props as UsePartProps, 'div')
}

export interface EmojiPickerSkinToneState {}

export interface EmojiPickerSkinToneProps
  extends
    PartProps<EmojiPickerSkinToneState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerSkinTone {
  export type State = EmojiPickerSkinToneState
  export type Props = EmojiPickerSkinToneProps
}
