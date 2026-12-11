'use client'
import * as React from 'react'
import type { EmojiPickerSkinTone } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * One skin tone of the radio group. Renders a `<button>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerSkinToneItem(
  props: EmojiPickerSkinToneItem.Props & React.RefAttributes<HTMLButtonElement>,
) {
  return usePart(
    useEmojiPickerInstance(),
    'skinToneItem',
    { ...props, partKey: React.useId() },
    'button',
  )
}

export interface EmojiPickerSkinToneItemState {
  /**
   * Whether the skin tone is chosen.
   */
  checked: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * The skin tone the radio chooses.
   */
  tone: EmojiPickerSkinTone
}

export interface EmojiPickerSkinToneItemProps extends BaseUIComponentProps<
  'button',
  EmojiPickerSkinToneItemState
> {
  /**
   * The skin tone the radio chooses.
   * @default 'none'
   */
  value?: EmojiPickerSkinTone | undefined
}

export namespace EmojiPickerSkinToneItem {
  export type State = EmojiPickerSkinToneItemState
  export type Props = EmojiPickerSkinToneItemProps
}
