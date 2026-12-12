'use client'
import * as React from 'react'
import type { TimePickerOptionView } from '@hamur/ui-dom/time-picker-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'

/**
 * One choice of the List or of a Column: an `option`, selected when it is the value (the List) or
 * the field's part (a Column). Renders the option's label when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerOption(
  props: TimePickerOption.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, ...rest } = props
  return usePart(
    usePickerInstance(),
    'option',
    { ...rest, partKey: props.option.key, children: children ?? props.option.label } as never,
    'div',
  )
}

export interface TimePickerOptionState {
  /**
   * Whether the option is the value, or the field's part.
   */
  selected: boolean
  /**
   * Whether the option holds the tab stop.
   */
  highlighted: boolean
  /**
   * Whether the option cannot be chosen.
   */
  unavailable: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface TimePickerOptionProps extends BaseUIComponentProps<'div', TimePickerOptionState> {
  /**
   * The option to render, from the `List` or `Column` children function.
   */
  option: TimePickerOptionView
}

export namespace TimePickerOption {
  export type State = TimePickerOptionState
  export type Props = TimePickerOptionProps
}
