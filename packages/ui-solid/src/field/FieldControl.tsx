import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { REASONS } from '@hamur/ui-core'
import type { ChangeEventDetails as CoreChangeEventDetails, FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { Input } from '../input/Input'

/**
 * The form control to label and validate.
 * Renders an `<input>` element.
 *
 * You can omit this part and use any Base UI input component instead. For example,
 * [Input](https://base-ui.com/react/components/input), [Checkbox](https://base-ui.com/react/components/checkbox),
 * or [Select](https://base-ui.com/react/components/select), among others, will work with Field out of the box.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldControl(props: FieldControlProps): JSX.Element {
  return createComponent(Input, props as never)
}

export interface FieldControlState extends FieldRootState {}

export type FieldControlChangeEventReason = typeof REASONS.none
export type FieldControlChangeEventDetails = CoreChangeEventDetails<FieldControlChangeEventReason>

export interface FieldControlProps
  extends
    PartProps<FieldControlState>,
    Omit<
      JSX.InputHTMLAttributes<HTMLInputElement>,
      'class' | 'style' | 'ref' | 'children' | 'id' | 'name' | 'value' | 'disabled'
    > {
  id?: string | undefined
  name?: string | undefined
  value?: string | number | undefined
  disabled?: boolean | undefined
  autoFocus?: boolean | undefined
  /**
   * Callback fired when the `value` changes. Use when controlled.
   */
  onValueChange?:
    | ((value: string, eventDetails: FieldControlChangeEventDetails) => void)
    | undefined
  defaultValue?: string | number | undefined
}

export namespace FieldControl {
  export type State = FieldControlState
  export type Props = FieldControlProps
  export type ChangeEventReason = FieldControlChangeEventReason
  export type ChangeEventDetails = FieldControlChangeEventDetails
}
