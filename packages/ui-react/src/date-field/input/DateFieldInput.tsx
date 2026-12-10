'use client'
import * as React from 'react'
import type { FieldSegment } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import {
  selectSegmentFieldModel,
  useSegmentFieldInstance,
} from '../../internals/segment-field/segmentField'
import { DateFieldSegment } from '../segment/DateFieldSegment'

const selectSegments = (state: unknown, options: unknown) =>
  selectSegmentFieldModel(state, options).segments

/**
 * The visual control: it wraps the segments. Its children are a function of the segments, since
 * their order depends on the locale; without children it renders every segment.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Date Field](https://base-ui.com/react/components/date-field)
 */
export const DateFieldInput = function DateFieldInput(componentProps: DateFieldInput.Props) {
  const { children, ...rest } = componentProps
  const instance = useSegmentFieldInstance()
  const segments = useSelect(instance, selectSegments)
  return usePart(
    instance,
    'input',
    {
      ...rest,
      children:
        typeof children === 'function'
          ? children({ segments })
          : (children ??
            segments.map((segment) => <DateFieldSegment key={segment.index} segment={segment} />)),
    },
    'div',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<DateFieldInput.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface DateFieldInputState {
  /**
   * Whether focus is inside the field.
   */
  focused: boolean
  /**
   * Whether the field is invalid.
   */
  invalid: boolean
}

export interface DateFieldInputProps extends Omit<
  BaseUIComponentProps<'div', DateFieldInputState>,
  'children'
> {
  /**
   * The segments, or a function of them: `({ segments }) => ...`. Each segment is
   * `{ index, type, text, placeholder, value, min, max, editable }`.
   */
  children?:
    | React.ReactNode
    | ((context: { segments: FieldSegment[] }) => React.ReactNode)
    | undefined
}

export namespace DateFieldInput {
  export type State = DateFieldInputState
  export type Props = DateFieldInputProps
}
