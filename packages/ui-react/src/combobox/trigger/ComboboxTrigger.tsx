'use client'
import * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useSelect } from '../../internals/primitive'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { comboboxParts } from '../root/ComboboxRoot'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { Side } from '../../internals/useAnchorPositioning'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'

const insideOf = (state: { inputInsidePopup: boolean }) => state.inputInsidePopup
const rootIdOf = (_: unknown, options: { id?: string }) => options.id
const Trigger = comboboxParts.Trigger

/**
 * A button that opens the popup.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxTrigger(
  props: ComboboxTrigger.Props & React.RefAttributes<HTMLButtonElement>,
) {
  const instance = useComboboxInstance()
  const inside = useSelect(instance, insideOf)
  useLabelableId({ id: inside ? props.id : undefined })
  const rootId = useSelect(instance, rootIdOf)
  const { labelId } = useLabelableContext()
  const field = useFieldRootContext()
  const disabled = Boolean(
    field.disabled || (instance.options as { disabled?: boolean }).disabled || props.disabled,
  )
  const own = {
    ...props,
    id: inside ? (props.id ?? rootId) : props.id,
    fieldLabelId: labelId,
    // The author's ref can press the trigger on the first commit.
    bindFirst: true,
  }
  return <Trigger {...(field.validation.getValidationProps(disabled, own as never) as object)} />
}

export interface ComboboxTriggerState extends FieldRootState {
  /**
   * Whether the popup is open.
   */
  open: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * Whether the component should ignore user edits.
   */
  readOnly: boolean
  /**
   * Indicates which side the corresponding popup is positioned relative to its anchor.
   */
  popupSide: Side | null
  /**
   * Present when the corresponding items list is empty.
   */
  listEmpty: boolean
  /**
   * Whether the combobox doesn't have a value.
   */
  placeholder: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface ComboboxTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ComboboxTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace ComboboxTrigger {
  export type State = ComboboxTriggerState
  export type Props = ComboboxTriggerProps
}
