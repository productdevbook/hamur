'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { RadioGroupFieldLink, radioGroupPrimitive, radioGroupTags } from '@hamur/ui-dom/radio-group'
import { createParts, holdWrites, memo, rootId, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { BaseUIComponentProps } from '../internals/types'
import { useFieldRootContext } from '../internals/field-root-context/FieldRootContext'
import type { FieldRootState } from '../field/root/FieldRoot'
import { useFieldsetRootContext } from '../fieldset/root/FieldsetRootContext'
import { useFormContext } from '../internals/form-context/FormContext'
import { useLabelableContext } from '../internals/labelable-provider/LabelableContext'
import { useDirection } from '../internals/direction-context/DirectionContext'
import type { BaseUIChangeEventDetails } from '../internals/createBaseUIEventDetails'
import type { REASONS } from '../internals/reasons'

const linkOf = memo((instance: AnyInstance) => new RadioGroupFieldLink(instance))
const selectValue = (state: { value: unknown }) => state.value

/** The group is its Field's control: the link registers it once React committed its value. */
export const radioGroupField: RootCapability = (instance, _options, props) => {
  const field = useFieldRootContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetRootContext(true)
  const value = useSelect(instance, selectValue)
  const rtl = useDirection() === 'rtl'
  const link = linkOf(instance)
  const input = {
    id: (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`,
    field,
    form,
    labelable,
    scope: undefined,
    legendId: fieldset?.legendId,
  }
  holdWrites(instance, () => {
    link.write(input)
    ;(instance.api as unknown as { setRtl(rtl: boolean): void }).setRtl(rtl)
  })
  return {
    props,
    commit: () => link.sync(input),
    deps: [props.id, value, field, form, labelable, fieldset?.legendId],
  }
}

const parts = createParts(radioGroupPrimitive, radioGroupTags, radioGroupField)
parts.Root.displayName = 'RadioGroup'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * Provides shared state to a series of radio buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Radio Group](https://base-ui.com/react/components/radio-group)
 */
export const RadioGroup = parts.Root as unknown as {
  <Value>(props: RadioGroup.Props<Value>): React.JSX.Element
}

export interface RadioGroupState extends FieldRootState {
  /**
   * Whether the user should be unable to select a different radio button in the group.
   */
  readOnly: boolean
  /**
   * Whether the user must tick a radio button within the group before submitting a form.
   */
  required: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface RadioGroupProps<Value = any> extends Omit<
  BaseUIComponentProps<'div', RadioGroupState>,
  'value'
> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user should be unable to select a different radio button in the group.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the radio inputs.
   * Useful when the radio group is rendered outside the form.
   */
  form?: string | undefined
  /**
   * The controlled value of the radio item that should be currently selected.
   *
   * To render an uncontrolled radio group, use the `defaultValue` prop instead.
   */
  value?: Value | undefined
  /**
   * The uncontrolled value of the radio button that should be initially selected.
   *
   * To render a controlled radio group, use the `value` prop instead.
   */
  defaultValue?: Value | undefined
  /**
   * Callback fired when the value changes.
   */
  onValueChange?: ((value: Value, eventDetails: RadioGroup.ChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        value: Value,
        eventDetails: ActionDetails<RadioGroup.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: RadioGroup.ChangeEventDetails) => void)
    | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: React.Ref<HTMLInputElement> | undefined
}

export type RadioGroupChangeEventReason = typeof REASONS.none

export type RadioGroupChangeEventDetails = BaseUIChangeEventDetails<RadioGroup.ChangeEventReason>

export namespace RadioGroup {
  export type State = RadioGroupState
  export type Props<TValue = any> = RadioGroupProps<TValue>
  export type ChangeEventReason = RadioGroupChangeEventReason
  export type ChangeEventDetails = RadioGroupChangeEventDetails
}
