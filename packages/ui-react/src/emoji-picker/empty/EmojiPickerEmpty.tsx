'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * Content shown when no emoji matches the search. Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerEmpty(
  props: EmojiPickerEmpty.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useEmojiPickerInstance(), 'empty', { ...props }, 'div')
}

export interface EmojiPickerEmptyState {}

export interface EmojiPickerEmptyProps extends BaseUIComponentProps<
  'div',
  EmojiPickerEmptyState
> {}

export namespace EmojiPickerEmpty {
  export type State = EmojiPickerEmptyState
  export type Props = EmojiPickerEmptyProps
}
