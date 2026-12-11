'use client'
import * as React from 'react'
import type { EmojiPickerCell } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * One emoji: a `gridcell` named after the emoji. Renders the glyph, or the image of a custom
 * emoji, when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerItem(
  props: EmojiPickerItem.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, ...rest } = props
  const { cell } = props
  return usePart(
    useEmojiPickerInstance(),
    'item',
    {
      ...rest,
      partKey: React.useId(),
      children:
        children ??
        (cell.custom && cell.entry.src ? (
          <img src={cell.entry.src} alt="" draggable={false} />
        ) : (
          cell.emoji
        )),
    },
    'div',
  )
}

export interface EmojiPickerItemState {
  /**
   * Whether the emoji is highlighted.
   */
  highlighted: boolean
  /**
   * Whether the emoji is the value.
   */
  selected: boolean
  /**
   * Whether the emoji is a custom image.
   */
  custom: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface EmojiPickerItemProps extends BaseUIComponentProps<'div', EmojiPickerItemState> {
  /**
   * The emoji to render, from the `List` children function.
   */
  cell: EmojiPickerCell
}

export namespace EmojiPickerItem {
  export type State = EmojiPickerItemState
  export type Props = EmojiPickerItemProps
}
