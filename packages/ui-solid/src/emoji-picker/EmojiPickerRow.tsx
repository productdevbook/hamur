import { For, createComponent, createUniqueId, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { EmojiPickerCell, EmojiPickerRow as EmojiPickerRowModel } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'
import { EmojiPickerItem } from './EmojiPickerItem'

/**
 * A row of emoji. Renders its emoji when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerRow(props: EmojiPickerRowProps): JSX.Element {
  return usePart(
    useEmojiPickerInstance(),
    'row',
    merge(omit(props, 'children'), {
      key: createUniqueId(),
      get children() {
        return (
          props.children ??
          createComponent(For, {
            get each() {
              return props.row.cells
            },
            keyed: (cell: EmojiPickerCell) => cell.key,
            children: (cell: () => EmojiPickerCell) =>
              createComponent(EmojiPickerItem, {
                get cell() {
                  return cell()
                },
              }),
          })
        )
      },
    }) as UsePartProps,
    'div',
  )
}

export interface EmojiPickerRowState {}

export interface EmojiPickerRowProps
  extends
    PartProps<EmojiPickerRowState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The row to render, from the `List` children function.
   */
  row: EmojiPickerRowModel
}

export namespace EmojiPickerRow {
  export type State = EmojiPickerRowState
  export type Props = EmojiPickerRowProps
}
