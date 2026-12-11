import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { EmojiPickerSkinTone } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * One skin tone of the radio group. Renders a `<button>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerSkinToneItem(props: EmojiPickerSkinToneItemProps): JSX.Element {
  return usePart(
    useEmojiPickerInstance(),
    'skinToneItem',
    merge(props, { key: createUniqueId() }) as UsePartProps,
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

export interface EmojiPickerSkinToneItemProps
  extends
    PartProps<EmojiPickerSkinToneItemState>,
    Omit<JSX.HTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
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
