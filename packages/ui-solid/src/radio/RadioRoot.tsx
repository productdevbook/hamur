import {
  createComponent,
  createRenderEffect,
  merge,
  onCleanup,
  untrack,
  useContext,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  ChangeEventDetails as CoreChangeEventDetails,
  FieldRootState,
  RadioState,
} from '@hamur/ui-core'
import { NO_RADIO_PARENT, radioPrimitive, radioTags } from '@hamur/ui-dom/radio'
import type { RadioApi } from '@hamur/ui-dom/radio'
import { radioGroupPrimitive } from '@hamur/ui-dom/radio-group'
import type { RadioGroupApi } from '@hamur/ui-dom/radio-group'
import type { PartProps } from '../internals/Element'
import { useFieldContext } from '../internals/field'
import { createParts, instanceContext, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import type { RefInput } from '../internals/refs'
import { useFieldItemContext } from '../field/context'

/**
 * Solid's `radioParent` capability (rule 6): the enclosing RadioGroup's instance is linked
 * (`setGroup`), whose value and roving focus the radio reads, and the Field and Field.Item reach
 * the instance through `setParent`, before `formControl` reads them for the Field.
 */
export const radioParent: RootCapability = (instance, options, props) => {
  const group = useContext(instanceContext(radioGroupPrimitive))
  const field = useFieldContext()
  const item = useFieldItemContext()
  const { fieldControl } = instance.primitive.capabilities as Record<string, any>
  const api = instance.api as RadioApi
  const parent = () => ({ itemDisabled: item.disabled, setFieldTouched: field.setTouched })
  const link = (next: ReturnType<typeof parent>) => {
    api.setGroup(group ?? undefined)
    api.setParent({ ...NO_RADIO_PARENT, ...next })
  }
  link(untrack(parent))
  createRenderEffect(parent, link, { defer: true })
  // The Field follows the focus of a control that is disabled by its group or Field.Item too.
  const disabled = useSelect(instance, fieldControl.disabled)
  // The group's `inputRef` is told of the input when it is created, before the effects of the parts
  // above run (a parent's effect reads it); the input's `bind` registers it again.
  let release: (() => void) | undefined
  const register = (input: HTMLInputElement | null) => {
    release?.()
    release = undefined
    if (!input || !group) return
    input.checked = fieldControl.value(instance.state, instance.options)
    input.disabled = untrack(
      () => Boolean(field.disabled) || fieldControl.disabled(instance.state, instance.options),
    )
    release = (group.api as RadioGroupApi).registerInput(input)
  }
  onCleanup(() => register(null))
  return formControl(
    instance,
    merge(options, {
      get disabled() {
        return disabled()
      },
      get inputRef() {
        return [options.inputRef, register]
      },
    }),
    props,
  )
}

export const parts = createParts(radioPrimitive, radioTags, radioParent)

/**
 * Represents the radio button itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Radio](https://base-ui.com/react/components/radio)
 */
export function RadioRoot<Value = any>(props: RadioRootProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface RadioRootState extends FieldRootState, RadioState {}

export type RadioRootChangeEventReason = 'none'
export type RadioRootChangeEventDetails = CoreChangeEventDetails<RadioRootChangeEventReason>

export interface RadioRootProps<Value = any>
  extends
    PartProps<RadioRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  /**
   * The unique identifying value of the radio in a group.
   */
  value: Value
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the user must choose a value before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the user should be unable to select the radio button.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * A ref to access the hidden input element.
   */
  inputRef?: RefInput<HTMLInputElement>
  /**
   * The id of the input element.
   */
  id?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace RadioRoot {
  export type State = RadioRootState
  export type Props<Value = any> = RadioRootProps<Value>
  export type ChangeEventReason = RadioRootChangeEventReason
  export type ChangeEventDetails = RadioRootChangeEventDetails
}
