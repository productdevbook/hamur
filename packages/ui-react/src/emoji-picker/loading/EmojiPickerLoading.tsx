'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * Content shown while the data loads. Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerLoading(
  props: EmojiPickerLoading.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useEmojiPickerInstance(), 'loading', { ...props }, 'div')
}

export interface EmojiPickerLoadingState {}

export interface EmojiPickerLoadingProps extends BaseUIComponentProps<
  'div',
  EmojiPickerLoadingState
> {}

export namespace EmojiPickerLoading {
  export type State = EmojiPickerLoadingState
  export type Props = EmojiPickerLoadingProps
}
