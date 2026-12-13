'use client'
import * as React from 'react'
import type { TimePickerColumnType } from '@hamur/ui-core'
import { getTimePickerColumnLabel } from '@hamur/ui-dom/time-picker-primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import { usePickerInstance } from '../../internals/picker/picker'

/**
 * The visible heading of a Column. It is hidden from assistive technology, which hears the
 * Column's own name. Renders the column's name ("Hours") when it has no children.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Time Picker](https://base-ui.com/react/components/time-picker)
 */
export function TimePickerColumnLabel(
  props: TimePickerColumnLabel.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { children, type, ...rest } = props
  const instance = usePickerInstance()
  const select = React.useMemo(
    () => (state: unknown, options: unknown) => getTimePickerColumnLabel(state, options, type),
    [type],
  )
  const label = useSelect(instance, select)
  return usePart(
    instance,
    'columnLabel',
    { ...rest, type, children: children ?? label } as never,
    'div',
  )
}

export interface TimePickerColumnLabelState {
  /**
   * The column the label names.
   */
  type: TimePickerColumnType
}

export interface TimePickerColumnLabelProps extends BaseUIComponentProps<
  'div',
  TimePickerColumnLabelState
> {
  /**
   * The column the label names.
   */
  type: TimePickerColumnType
}

export namespace TimePickerColumnLabel {
  export type State = TimePickerColumnLabelState
  export type Props = TimePickerColumnLabelProps
}
