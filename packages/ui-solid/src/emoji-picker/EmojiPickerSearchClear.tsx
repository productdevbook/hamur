import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * Clears the search and returns focus to the search field. Renders nothing while the search is empty.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerSearchClear(props: EmojiPickerSearchClearProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'searchClear', props as UsePartProps, 'button')
}

export interface EmojiPickerSearchClearState {
  /**
   * Whether the button should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether a search is active.
   */
  searching: boolean
}

export interface EmojiPickerSearchClearProps
  extends
    PartProps<EmojiPickerSearchClearState>,
    Omit<JSX.HTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerSearchClear {
  export type State = EmojiPickerSearchClearState
  export type Props = EmojiPickerSearchClearProps
}
