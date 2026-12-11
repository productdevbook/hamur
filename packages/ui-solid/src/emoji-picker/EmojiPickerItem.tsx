import { createUniqueId, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { EmojiPickerCell } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * One emoji: a `gridcell` named after the emoji. Renders the glyph, or the image of a custom
 * emoji, when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerItem(props: EmojiPickerItemProps): JSX.Element {
  return usePart(
    useEmojiPickerInstance(),
    'item',
    merge(omit(props, 'children'), {
      key: createUniqueId(),
      get children() {
        return (
          props.children ??
          (props.cell.custom && props.cell.entry.src ? (
            <img src={props.cell.entry.src} alt="" draggable={false} />
          ) : (
            props.cell.emoji
          ))
        )
      },
    }) as UsePartProps,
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

export interface EmojiPickerItemProps
  extends
    PartProps<EmojiPickerItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The emoji to render, from the `List` children function.
   */
  cell: EmojiPickerCell
}

export namespace EmojiPickerItem {
  export type State = EmojiPickerItemState
  export type Props = EmojiPickerItemProps
}
