import { For, createComponent, createUniqueId, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { EmojiPickerGroup as EmojiPickerGroupModel } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'
import { EmojiPickerGroupLabel } from './EmojiPickerGroupLabel'
import { EmojiPickerRow } from './EmojiPickerRow'

/**
 * A group of emoji: a `rowgroup` named after its label. Renders its label and rows when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerGroup(props: EmojiPickerGroupProps): JSX.Element {
  const instance = useEmojiPickerInstance()
  return usePart(
    instance,
    'group',
    merge(omit(props, 'children'), {
      key: createUniqueId(),
      get children() {
        return (
          props.children ?? [
            createComponent(EmojiPickerGroupLabel, {
              get group() {
                return props.group
              },
            }),
            createComponent(For, {
              get each() {
                return props.group.rows
              },
              keyed: (row: EmojiPickerGroupModel['rows'][number]) => row.index,
              children: (row: () => EmojiPickerGroupModel['rows'][number]) =>
                createComponent(EmojiPickerRow, {
                  get row() {
                    return row()
                  },
                }),
            }),
          ]
        )
      },
    }) as UsePartProps,
    'div',
  )
}

export interface EmojiPickerGroupState {}

export interface EmojiPickerGroupProps
  extends
    PartProps<EmojiPickerGroupState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The group to render, from the `List` children function.
   */
  group: EmojiPickerGroupModel
}

export namespace EmojiPickerGroup {
  export type State = EmojiPickerGroupState
  export type Props = EmojiPickerGroupProps
}
