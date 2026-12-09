'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useSegmentFieldInstance } from '../../internals/segment-field/segmentField'

/**
 * Clears the whole value, including a partly typed one. It is out of the tab order: Backspace
 * clears a segment from the keyboard.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Date Field](https://base-ui.com/react/components/date-field)
 */
export const DateFieldClear = function DateFieldClear(componentProps: DateFieldClear.Props) {
  return usePart(useSegmentFieldInstance(), 'clear', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<DateFieldClear.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface DateFieldClearState {
  /**
   * Whether no segment has a value.
   */
  empty: boolean
  /**
   * Whether the field is disabled.
   */
  disabled: boolean
}

export interface DateFieldClearProps extends BaseUIComponentProps<'button', DateFieldClearState> {}

export namespace DateFieldClear {
  export type State = DateFieldClearState
  export type Props = DateFieldClearProps
}
