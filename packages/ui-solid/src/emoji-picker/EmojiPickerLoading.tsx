import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * Content shown while the data loads. Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerLoading(props: EmojiPickerLoadingProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'loading', props as UsePartProps, 'div')
}

export interface EmojiPickerLoadingState {}

export interface EmojiPickerLoadingProps
  extends
    PartProps<EmojiPickerLoadingState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerLoading {
  export type State = EmojiPickerLoadingState
  export type Props = EmojiPickerLoadingProps
}
