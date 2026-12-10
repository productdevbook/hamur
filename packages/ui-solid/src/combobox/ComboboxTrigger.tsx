import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useLabelableContext, useLabelableId } from '../internals/field'
import { useSelect } from '../internals/primitive'
import { parts } from './ComboboxRoot'
import { useComboboxInstance } from './store'

export interface ComboboxTriggerState extends FieldRootState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  popupSide: string | null
  listEmpty: boolean
  placeholder: boolean
  /** Whether a `valueChangeAction` run is pending or waiting. */
  pending: boolean
  /** The reason the last `valueChangeAction` run failed, until the next change starts. */
  actionError: unknown
}

export interface ComboboxTriggerProps extends PartProps<ComboboxTriggerState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  [attribute: string]: any
}

const insideOf = (state: { inputInsidePopup: boolean }) => state.inputInsidePopup
const rootIdOf = (_: unknown, options: { id?: string }) => options.id
const disabledOf = (_: unknown, options: { disabled?: boolean }) => Boolean(options.disabled)

/**
 * A button that opens the popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxTrigger(props: ComboboxTriggerProps): JSX.Element {
  const instance = useComboboxInstance()
  const inside = useSelect(instance, insideOf)
  const rootId = useSelect(instance, rootIdOf)
  const labelable = useLabelableContext()
  const field = useFieldContext()
  const rootDisabled = useSelect(instance, disabledOf)
  // The Field's validity and descriptions, which the trigger carries as the control of the Field.
  const validation = () =>
    field.validation.getValidationProps(
      Boolean(field.disabled || rootDisabled() || props.disabled),
      { 'aria-describedby': props['aria-describedby'] },
    )
  useLabelableId({ id: () => (inside() ? props.id : undefined) })
  return createComponent(
    parts.Trigger,
    merge(props, {
      get id() {
        return inside() ? (props.id ?? rootId()) : props.id
      },
      get fieldLabelId() {
        return labelable.labelId
      },
      get 'aria-invalid'() {
        return props['aria-invalid'] ?? validation()['aria-invalid']
      },
      get 'aria-describedby'() {
        return validation()['aria-describedby']
      },
    }) as never,
  )
}
