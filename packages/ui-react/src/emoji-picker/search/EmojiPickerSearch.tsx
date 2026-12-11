'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * The search field. It filters the emoji as you type, and the Down arrow key moves into the grid.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerSearch(
  props: EmojiPickerSearch.Props & React.RefAttributes<HTMLInputElement>,
) {
  return usePart(useEmojiPickerInstance(), 'search', { ...props }, 'input')
}

export interface EmojiPickerSearchState {
  /** Whether a search is active. */
  searching: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface EmojiPickerSearchProps extends BaseUIComponentProps<
  'input',
  EmojiPickerSearchState
> {}

export namespace EmojiPickerSearch {
  export type State = EmojiPickerSearchState
  export type Props = EmojiPickerSearchProps
}
