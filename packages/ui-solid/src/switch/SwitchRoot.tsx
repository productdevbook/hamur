import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { switchPrimitive, switchTags } from '@hamur/ui-dom/switch'
import type {
  ActionDetails,
  ChangeEventDetails as CoreChangeEventDetails,
  FieldRootState,
  SwitchActionState,
  SwitchState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { formControl } from '../internals/primitive-form'
import type { RefInput } from '../internals/refs'

export const parts = createParts(switchPrimitive, switchTags, formControl)

/**
 * Represents the switch itself.
 * Renders a `<span>` element and a hidden `<input>` beside.
 *
 * Documentation: [Base UI Switch](https://base-ui.com/react/components/switch)
 */
export function SwitchRoot(props: SwitchRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface SwitchRootState extends FieldRootState, SwitchState, SwitchActionState {}

export type SwitchRootChangeEventReason = 'none'
export type SwitchRootChangeEventDetails = CoreChangeEventDetails<SwitchRootChangeEventReason>

export interface SwitchRootProps
  extends
    PartProps<SwitchRootState>,
    Omit<
      JSX.HTMLAttributes<HTMLElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  /**
   * The id of the hidden input element.
   *
   * When `nativeButton` is `true`, the id is applied to the root element.
   */
  id?: string | undefined
  /**
   * Whether the switch is currently active.
   *
   * To render an uncontrolled switch, use the `defaultChecked` prop instead.
   */
  checked?: boolean | undefined
  /**
   * Whether the switch is initially active.
   *
   * To render a controlled switch, use the `checked` prop instead.
   * @default false
   */
  defaultChecked?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /** A ref to access the hidden `<input>` element. */
  inputRef?: RefInput<HTMLInputElement>
  /** Identifies the field when a form is submitted. */
  name?: string | undefined
  /**
   * Identifies the form that owns the hidden input.
   * Useful when the switch is rendered outside the form.
   */
  form?: string | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
  /** Event handler called when the switch is activated or deactivated. */
  onCheckedChange?:
    | ((checked: boolean, eventDetails: SwitchRootChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onCheckedChange` with the new value and its details, which
   * carry a `signal`. While its promise is pending, the switch shows the new value and its parts
   * have `data-pending`; when it rejects, the switch shows the last confirmed value again.
   */
  checkedChangeAction?:
    | ((checked: boolean, eventDetails: ActionDetails<SwitchRootChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `checkedChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: SwitchRootChangeEventDetails) => void) | undefined
  /**
   * Whether the user should be unable to activate or deactivate the switch.
   * @default false
   */
  readOnly?: boolean | undefined
  /**
   * Whether the user must activate the switch before submitting a form.
   * @default false
   */
  required?: boolean | undefined
  /**
   * The value submitted with the form when the switch is on.
   * By default, switch submits the "on" value, matching native checkbox behavior.
   */
  value?: string | undefined
  /**
   * The value submitted with the form when the switch is off.
   * By default, unchecked switches do not submit any value, matching native checkbox behavior.
   */
  uncheckedValue?: string | undefined
}

export namespace SwitchRoot {
  export type State = SwitchRootState
  export type Props = SwitchRootProps
  export type ChangeEventReason = SwitchRootChangeEventReason
  export type ChangeEventDetails = SwitchRootChangeEventDetails
}
