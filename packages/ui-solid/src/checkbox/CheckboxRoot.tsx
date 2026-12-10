import { createComponent, createRenderEffect, merge, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { checkboxGroupPrimitive } from '@hamur/ui-core/checkbox-group'
import type {
  ActionDetails,
  ChangeEventDetails as CoreChangeEventDetails,
  CheckboxActionState,
  CheckboxState,
  FieldRootState,
} from '@hamur/ui-core'
import { checkboxPrimitive, checkboxTags, isCheckboxDisabled } from '@hamur/ui-dom/checkbox'
import type { CheckboxApi } from '@hamur/ui-dom/checkbox'
import type { PartProps } from '../internals/Element'
import { createParts, instanceContext, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import type { RefInput } from '../internals/refs'
import { useFieldItemContext } from '../field/context'

const checkboxControl: RootCapability = (instance, options, props) => {
  const group = useContext(instanceContext(checkboxGroupPrimitive)) ?? undefined
  const item = useFieldItemContext()
  const link = (disabled: boolean) => (instance.api as CheckboxApi).setParent(group, disabled)
  link(untrack(() => item.disabled))
  createRenderEffect(() => item.disabled, link, { defer: true })
  const disabled = useSelect(instance, (state, opts) =>
    isCheckboxDisabled({ state, options: opts } as never),
  )
  return formControl(
    instance,
    merge(options, {
      get id() {
        return options.id || undefined
      },
      get disabled() {
        return disabled()
      },
    }),
    props,
  )
}

export const parts = createParts(checkboxPrimitive, checkboxTags, checkboxControl)

/**
 * Represents the checkbox itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Checkbox](https://base-ui.com/react/components/checkbox)
 */
export function CheckboxRoot(props: CheckboxRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface CheckboxRootState extends FieldRootState, CheckboxState, CheckboxActionState {}

export type CheckboxRootChangeEventReason = 'none'
export type CheckboxRootChangeEventDetails = CoreChangeEventDetails<CheckboxRootChangeEventReason>

export interface CheckboxRootProps
  extends
    PartProps<CheckboxRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  /**
   * The id of the input element.
   */
  id?: string | undefined
  /**
   * Identifies the field when a form is submitted.
   */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the checkbox is rendered outside the form.
   */
  form?: string | undefined
  /**
   * Whether the checkbox is currently ticked.
   *
   * To render an uncontrolled checkbox, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined
  /**
   * Whether the checkbox is initially ticked.
   *
   * To render a controlled checkbox, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Event handler called when the checkbox is ticked or unticked.
   */
  onCheckedChange?:
    | ((checked: boolean, eventDetails: CheckboxRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onCheckedChange` with the new value and its details, which
   * carry a `signal`. While its promise is pending, the checkbox shows the new value and its parts
   * have `data-pending`; when it rejects, the checkbox shows the last confirmed value again.
   */
  checkedChangeAction?:
    | ((checked: boolean, eventDetails: ActionDetails<CheckboxRootChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `checkedChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: CheckboxRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether the user should be unable to tick or untick the checkbox.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must tick the checkbox before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * Whether the checkbox is in a mixed state: neither ticked, nor unticked.
   * @default false
   */
  indeterminate?: boolean | undefined
  /**
   * A ref to access the hidden `<input>` element.
   */
  inputRef?: RefInput<HTMLInputElement>
  /**
   * Whether the checkbox controls a group of child checkboxes. Must be used in a Checkbox Group.
   * @default false
   */
  parent?: boolean | undefined
  /**
   * The value submitted with the form when the checkbox is unchecked.
   * By default, unchecked checkboxes do not submit any value, matching native checkbox behavior.
   */
  uncheckedValue?: string | undefined
  /**
   * The value of the checkbox. Identifies it within a Checkbox Group, falling back to `name` when
   * omitted. When submitting a form, a checked checkbox submits this value; with none, it submits
   * the native "on".
   */
  value?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace CheckboxRoot {
  export type State = CheckboxRootState
  export type Props = CheckboxRootProps
  export type ChangeEventReason = CheckboxRootChangeEventReason
  export type ChangeEventDetails = CheckboxRootChangeEventDetails
}
