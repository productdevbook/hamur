import { createComponent, createEffect, createRenderEffect, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ActionDetails,
  ChangeEventDetails as CoreChangeEventDetails,
  FieldRootState,
  RadioGroupActionState,
} from '@hamur/ui-core'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import { RadioGroupFieldLink, radioGroupPrimitive, radioGroupTags } from '@hamur/ui-dom/radio-group'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { RefInput } from '../internals/refs'
import { useFieldsetContext } from '../fieldset/context'

/** The group is its Field's control: the link registers it once the value settled. */
export const radioGroupField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const fieldset = useFieldsetContext()
  const direction = useDirection()
  const id = useBaseUiId(() => props.id)
  const value = useSelect(instance, (state) => state.value)
  const link = new RadioGroupFieldLink(instance)
  const input = {
    field,
    form,
    labelable,
    scope: undefined,
    get id() {
      return id()
    },
    get legendId() {
      return fieldset?.legendId
    },
  }
  const api = instance.api as unknown as { setRtl(rtl: boolean): void }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () =>
    untrack(() => {
      link.write(input)
      api.setRtl(direction() === 'rtl')
    })
  write()
  createRenderEffect(
    () =>
      [
        fieldStateOf(field, id(), undefined),
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
        direction(),
      ] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        id(),
        value(),
        options.disabled,
        options.name,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
        fieldset?.legendId,
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  return { props }
}

const parts = createParts(radioGroupPrimitive, radioGroupTags, radioGroupField)

/**
 * Provides a shared state to a series of radio buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Radio Group](https://base-ui.com/react/components/radio)
 */
export function RadioGroup<Value = any>(props: RadioGroupProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface RadioGroupState extends FieldRootState, RadioGroupActionState {
  /**
   * Whether the user should be unable to select a different radio button in the group.
   */
  readOnly: boolean
  /**
   * Whether the user must tick a radio button within the group before submitting a form.
   */
  required: boolean
}

export type RadioGroupChangeEventReason = 'none'
export type RadioGroupChangeEventDetails = CoreChangeEventDetails<RadioGroupChangeEventReason>

export interface RadioGroupProps<Value = any>
  extends
    PartProps<RadioGroupState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value' | 'form'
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
   * Useful when the group is rendered outside the form.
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
  onValueChange?: ((value: Value, eventDetails: RadioGroupChangeEventDetails) => void) | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: Value, eventDetails: ActionDetails<RadioGroupChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: RadioGroupChangeEventDetails) => void) | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: RefInput<HTMLInputElement>
  id?: string | undefined
}

export namespace RadioGroup {
  export type State = RadioGroupState
  export type Props<Value = any> = RadioGroupProps<Value>
  export type ChangeEventReason = RadioGroupChangeEventReason
  export type ChangeEventDetails = RadioGroupChangeEventDetails
}
