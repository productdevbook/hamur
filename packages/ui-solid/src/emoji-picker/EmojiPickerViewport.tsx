import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * The scrolling area of the grid; the rows rendered follow its scroll position.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerViewport(props: EmojiPickerViewportProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'viewport', props as UsePartProps, 'div')
}

export interface EmojiPickerViewportState {}

export interface EmojiPickerViewportProps
  extends
    PartProps<EmojiPickerViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerViewport {
  export type State = EmojiPickerViewportState
  export type Props = EmojiPickerViewportProps
}
