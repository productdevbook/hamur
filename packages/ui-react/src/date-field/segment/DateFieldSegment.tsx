'use client'
import type * as React from 'react'
import type { FieldSegment } from '@hamur/ui-core'
import { getSegmentFieldSegment } from '@hamur/ui-dom/segment-field'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  selectSegmentFieldModel,
  useSegmentFieldInstance,
} from '../../internals/segment-field/segmentField'
import { NOOP } from '../../internals/noop'

/**
 * One segment of the value. An editable segment (year, month, day, hour, minute, second,
 * millisecond, day period) is a real `<input>` with the spinbutton role; a literal (`/`, `:`)
 * is a `<span>` hidden from assistive technology.
 * Renders an `<input>` element, or a `<span>` for a literal.
 *
 * Documentation: [Base UI Date Field](https://base-ui.com/react/components/date-field)
 */
export const DateFieldSegment = function DateFieldSegment(componentProps: DateFieldSegment.Props) {
  const instance = useSegmentFieldInstance()
  const model = useSelect(instance, selectSegmentFieldModel)
  const segment = getSegmentFieldSegment(model, componentProps.segment)
  const props = segment.editable
    ? { ...componentProps, segment, onChange: componentProps.onChange ?? NOOP }
    : { children: segment.text, ...componentProps, segment }
  return usePart(instance, 'segment', props, segment.editable ? 'input' : 'span')
} as unknown as React.ForwardRefExoticComponent<
  Omit<DateFieldSegment.Props, 'ref'> & React.RefAttributes<HTMLInputElement | HTMLSpanElement>
>

export interface DateFieldSegmentState {
  /**
   * The kind of segment.
   */
  type: FieldSegment['type']
  /**
   * Whether the segment is empty and shows its placeholder.
   */
  placeholder: boolean
  /**
   * Whether the segment has focus.
   */
  focused: boolean
  /**
   * Whether the field is invalid.
   */
  invalid: boolean
  /**
   * Whether the field is disabled.
   */
  disabled: boolean
  /**
   * Whether the field is read-only.
   */
  readOnly: boolean
}

export interface DateFieldSegmentProps extends BaseUIComponentProps<
  'input',
  DateFieldSegmentState
> {
  /**
   * The segment to render, one of the `segments` the `Input` gives its children.
   */
  segment: FieldSegment
}

export namespace DateFieldSegment {
  export type State = DateFieldSegmentState
  export type Props = DateFieldSegmentProps
}
