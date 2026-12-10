'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * Clears the search and returns focus to the search field. Renders nothing while the search is empty.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerSearchClear(
  props: EmojiPickerSearchClear.Props & React.RefAttributes<HTMLButtonElement>,
) {
  return usePart(useEmojiPickerInstance(), 'searchClear', { ...props }, 'button')
}

export interface EmojiPickerSearchClearState {
  /** Whether the button should ignore user interaction. */
  disabled: boolean
  /** Whether a search is active. */
  searching: boolean
}

export interface EmojiPickerSearchClearProps extends BaseUIComponentProps<
  'button',
  EmojiPickerSearchClearState
> {}

export namespace EmojiPickerSearchClear {
  export type State = EmojiPickerSearchClearState
  export type Props = EmojiPickerSearchClearProps
}
