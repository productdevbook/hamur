'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { useBaseUiId } from '../../internals/useBaseUiId'
import type { FieldRootState } from '../../field/root/FieldRoot'
import type { Side } from '../../internals/useAnchorPositioning'
import { NOOP } from '../../internals/noop'
import {
  DEFAULT_FIELD_ROOT_CONTEXT,
  FieldRootContext,
  useFieldRootContext,
} from '../../internals/field-root-context/FieldRootContext'
import { ComboboxPositionerContext } from '../positioner/ComboboxPositionerContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'

/**
 * A text input to search for items in the list.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxInput(props: ComboboxInput.Props & React.RefAttributes<HTMLInputElement>) {
  const instance = useComboboxInstance()
  const insidePopup = React.useContext(ComboboxPositionerContext)
  const rootId = (instance.options as { id?: string }).id
  const id = useBaseUiId(props.id ?? (insidePopup ? undefined : rootId))
  const field = useFieldRootContext()
  const { labelId: fieldLabelId } = useLabelableContext()
  const own = { ...props, id, insidePopup, fieldLabelId, onChange: props.onChange ?? NOOP }
  const disabled = Boolean(
    field.disabled || (instance.options as { disabled?: boolean }).disabled || props.disabled,
  )
  const element = usePart(
    instance,
    'input',
    insidePopup ? own : (field.validation.getValidationProps(disabled, own as never) as never),
    'input',
  )
  // The popup's own input is not the Field's control: a rendered Field control inside sees none.
  return insidePopup ? (
    <FieldRootContext.Provider value={DEFAULT_FIELD_ROOT_CONTEXT}>
      {element}
    </FieldRootContext.Provider>
  ) : (
    element
  )
}

export interface ComboboxInputState extends FieldRootState {
  /**
   * Whether the corresponding popup is open.
   */
  open: boolean
  /**
   * Indicates which side the corresponding popup is positioned relative to its anchor.
   */
  popupSide: Side | null
  /**
   * Present when the corresponding items list is empty.
   */
  listEmpty: boolean
  /**
   * Whether the component should ignore user edits.
   */
  readOnly: boolean
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface ComboboxInputProps extends BaseUIComponentProps<'input', ComboboxInputState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace ComboboxInput {
  export type State = ComboboxInputState
  export type Props = ComboboxInputProps
}
