'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * A button that scrolls the grid to a group. It marks the group in view with `aria-current`.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerCategory(
  props: EmojiPickerCategory.Props & React.RefAttributes<HTMLButtonElement>,
) {
  return usePart(useEmojiPickerInstance(), 'category', { ...props, partKey: React.useId() }, 'button')
}

export interface EmojiPickerCategoryState {}

export interface EmojiPickerCategoryProps extends BaseUIComponentProps<
  'button',
  EmojiPickerCategoryState
> {
  /**
   * The id of the group the button scrolls to.
   */
  value: string
}

export namespace EmojiPickerCategory {
  export type State = EmojiPickerCategoryState
  export type Props = EmojiPickerCategoryProps
}
