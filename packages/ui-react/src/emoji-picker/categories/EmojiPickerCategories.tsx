'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * The toolbar of buttons that scroll to a group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerCategories(
  props: EmojiPickerCategories.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useEmojiPickerInstance(), 'categories', { ...props }, 'div')
}

export interface EmojiPickerCategoriesState {}

export interface EmojiPickerCategoriesProps extends BaseUIComponentProps<
  'div',
  EmojiPickerCategoriesState
> {}

export namespace EmojiPickerCategories {
  export type State = EmojiPickerCategoriesState
  export type Props = EmojiPickerCategoriesProps
}
