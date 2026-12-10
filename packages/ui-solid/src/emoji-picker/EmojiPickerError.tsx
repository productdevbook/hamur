import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * Content shown when the data failed to load. Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerError(props: EmojiPickerErrorProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'error', props as UsePartProps, 'div')
}

export interface EmojiPickerErrorState {}

export interface EmojiPickerErrorProps
  extends
    PartProps<EmojiPickerErrorState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerError {
  export type State = EmojiPickerErrorState
  export type Props = EmojiPickerErrorProps
}
