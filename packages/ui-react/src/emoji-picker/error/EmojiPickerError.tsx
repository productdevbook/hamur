'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * Content shown when the data failed to load. Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerError(
  props: EmojiPickerError.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useEmojiPickerInstance(), 'error', { ...props }, 'div')
}

export interface EmojiPickerErrorState {}

export interface EmojiPickerErrorProps extends BaseUIComponentProps<
  'div',
  EmojiPickerErrorState
> {}

export namespace EmojiPickerError {
  export type State = EmojiPickerErrorState
  export type Props = EmojiPickerErrorProps
}
