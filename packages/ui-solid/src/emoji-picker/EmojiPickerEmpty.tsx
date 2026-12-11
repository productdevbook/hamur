import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * Content shown when no emoji matches the search. Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerEmpty(props: EmojiPickerEmptyProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'empty', props as UsePartProps, 'div')
}

export interface EmojiPickerEmptyState {}

export interface EmojiPickerEmptyProps
  extends
    PartProps<EmojiPickerEmptyState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerEmpty {
  export type State = EmojiPickerEmptyState
  export type Props = EmojiPickerEmptyProps
}
