'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * The scrolling area of the grid; the rows rendered follow its scroll position.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerViewport(
  props: EmojiPickerViewport.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useEmojiPickerInstance(), 'viewport', { ...props }, 'div')
}

export interface EmojiPickerViewportState {}

export interface EmojiPickerViewportProps extends BaseUIComponentProps<
  'div',
  EmojiPickerViewportState
> {}

export namespace EmojiPickerViewport {
  export type State = EmojiPickerViewportState
  export type Props = EmojiPickerViewportProps
}
