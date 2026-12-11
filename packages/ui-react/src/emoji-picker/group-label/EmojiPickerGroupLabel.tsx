'use client'
import * as React from 'react'
import type { EmojiPickerGroup as EmojiPickerGroupModel } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useEmojiPickerInstance } from '../root/EmojiPickerRoot'

/**
 * The visible label of a group. Hidden from assistive technology, which reads the group's name.
 * Renders the group's label when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Emoji Picker](https://base-ui.com/react/components/emoji-picker)
 */
export function EmojiPickerGroupLabel(
  props: EmojiPickerGroupLabel.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, ...rest } = props
  return usePart(
    useEmojiPickerInstance(),
    'groupLabel',
    { ...rest, partKey: React.useId(), children: children ?? props.group.label },
    'div',
  )
}

export interface EmojiPickerGroupLabelState {}

export interface EmojiPickerGroupLabelProps extends BaseUIComponentProps<
  'div',
  EmojiPickerGroupLabelState
> {
  /**
   * The group the label names, from the `List` children function.
   */
  group: EmojiPickerGroupModel
}

export namespace EmojiPickerGroupLabel {
  export type State = EmojiPickerGroupLabelState
  export type Props = EmojiPickerGroupLabelProps
}
