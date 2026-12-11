'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * The radio group that chooses the skin tone.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerSkinTone(
  props: EmojiPickerSkinTone.Props & React.RefAttributes<HTMLDivElement>,
) {
  return usePart(useEmojiPickerInstance(), 'skinTone', { ...props }, 'div')
}

export interface EmojiPickerSkinToneState {}

export interface EmojiPickerSkinToneProps extends BaseUIComponentProps<
  'div',
  EmojiPickerSkinToneState
> {}

export namespace EmojiPickerSkinTone {
  export type State = EmojiPickerSkinToneState
  export type Props = EmojiPickerSkinToneProps
}
