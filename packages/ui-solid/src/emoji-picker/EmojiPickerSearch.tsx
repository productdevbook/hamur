import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * The search field. It filters the emoji as you type, and the Down arrow key moves into the grid.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerSearch(props: EmojiPickerSearchProps): JSX.Element {
  return usePart(useEmojiPickerInstance(), 'search', props as UsePartProps, 'input')
}

export interface EmojiPickerSearchState {
  /**
   * Whether a search is active.
   */
  searching: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface EmojiPickerSearchProps
  extends
    PartProps<EmojiPickerSearchState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace EmojiPickerSearch {
  export type State = EmojiPickerSearchState
  export type Props = EmojiPickerSearchProps
}
