import { createComponent, createEffect, createRenderEffect, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { checkboxGroupPrimitive, checkboxGroupTags } from '@hamur/ui-core/checkbox-group'
import type {
  ActionDetails,
  ChangeEventDetails as CoreChangeEventDetails,
  CheckboxGroupActionState,
  FieldRootState,
} from '@hamur/ui-core'
import { CheckboxGroupFieldLink } from '@hamur/ui-dom/checkbox-group'
import { fieldStateOf } from '@hamur/ui-dom/primitive/fieldControl'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useFormContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'

const groupField: RootCapability = (instance, options, props) => {
  const field = useFieldContext()
  const form = useFormContext()
  const labelable = useLabelableContext()
  const id = useBaseUiId(() => props.id)
  const value = useSelect(instance, (state) => state.value)
  const link = new CheckboxGroupFieldLink(instance)
  const input = {
    field,
    form,
    labelable,
    scope: labelable.registerControlId,
    get id() {
      return id()
    },
  }
  const describedBy = () => labelable.getDescriptionProps({})['aria-describedby']
  const write = () => untrack(() => link.write(input))
  write()
  createRenderEffect(
    () => [fieldStateOf(field, id(), undefined), labelable.labelId, describedBy()] as const,
    write,
    { defer: true },
  )
  createEffect(
    () =>
      [
        id(),
        value(),
        options.disabled,
        field.name,
        field.disabled,
        labelable.labelId,
        describedBy(),
      ] as const,
    () => untrack(() => link.sync(input)),
  )
  return { props }
}

export const parts = createParts(checkboxGroupPrimitive, checkboxGroupTags, groupField)

/**
 * Provides a shared state to a series of checkboxes.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Checkbox Group](https://base-ui.com/react/components/checkbox-group)
 */
export function CheckboxGroup(props: CheckboxGroupProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface CheckboxGroupState extends FieldRootState, CheckboxGroupActionState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export type CheckboxGroupChangeEventReason = 'none'
export type CheckboxGroupChangeEventDetails = CoreChangeEventDetails<CheckboxGroupChangeEventReason>

export interface CheckboxGroupProps
  extends
    PartProps<CheckboxGroupState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  /**
   * Names of the checkboxes in the group that should be ticked.
   *
   * To render an uncontrolled checkbox group, use the `defaultValue` prop instead.
   */
  value?: string[] | undefined
  /**
   * Names of the checkboxes in the group that should be initially ticked.
   *
   * To render a controlled checkbox group, use the `value` prop instead.
   */
  defaultValue?: string[] | undefined
  /**
   * Event handler called when a checkbox in the group is ticked or unticked.
   * Provides the new value as an argument.
   */
  onValueChange?:
    | ((value: string[], eventDetails: CheckboxGroupChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((value: string[], eventDetails: ActionDetails<CheckboxGroupChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: CheckboxGroupChangeEventDetails) => void)
    | undefined
  /**
   * Names of all checkboxes in the group. Use this when creating a parent checkbox.
   */
  allValues?: string[] | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  id?: string | undefined
}

export namespace CheckboxGroup {
  export type State = CheckboxGroupState
  export type Props = CheckboxGroupProps
  export type ChangeEventReason = CheckboxGroupChangeEventReason
  export type ChangeEventDetails = CheckboxGroupChangeEventDetails
}
