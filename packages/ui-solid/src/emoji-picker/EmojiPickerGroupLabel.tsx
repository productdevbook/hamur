import { createUniqueId, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { EmojiPickerGroup as EmojiPickerGroupModel } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useEmojiPickerInstance } from './context'

/**
 * The visible label of a group. Hidden from assistive technology, which reads the group's name.
 * Renders the group's label when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerGroupLabel(props: EmojiPickerGroupLabelProps): JSX.Element {
  return usePart(
    useEmojiPickerInstance(),
    'groupLabel',
    merge(omit(props, 'children'), {
      key: createUniqueId(),
      get children() {
        return props.children ?? props.group.label
      },
    }) as UsePartProps,
    'div',
  )
}

export interface EmojiPickerGroupLabelState {}

export interface EmojiPickerGroupLabelProps
  extends
    PartProps<EmojiPickerGroupLabelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The group the label names, from the `List` children function.
   */
  group: EmojiPickerGroupModel
}

export namespace EmojiPickerGroupLabel {
  export type State = EmojiPickerGroupLabelState
  export type Props = EmojiPickerGroupLabelProps
}
