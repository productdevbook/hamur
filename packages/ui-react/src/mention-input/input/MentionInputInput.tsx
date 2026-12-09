'use client'
import * as React from 'react'
import type { MentionInputRootState } from '@hamur/ui-core'
import { mentionInputPrimitive } from '@hamur/ui-dom/mention-input'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import type { FieldRootState } from '../../field/root/FieldRoot'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import type { Side } from '../../internals/useAnchorPositioning'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import { MentionInputRootContext } from '../root/MentionInputRootContext'

/**
 * The text field the mentions are typed into, on the Combobox store's reference props.
 * Renders a `<textarea>` element, or a single-line `<input>` with `render={<input />}`.
 *
 * Documentation: [Base UI Mention Input](https://base-ui.com/react/components/mention-input)
 */
export const MentionInputInput = function MentionInputInput(props: MentionInputInput.Props) {
  const instance = useRootInstance(instanceContext(mentionInputPrimitive), 'MentionInput')
  const inputRef = React.useContext(MentionInputRootContext)
  const options = instance.options as { id?: string; disabled?: boolean }
  const id = useBaseUiId(props.id ?? options.id)
  const field = useFieldRootContext()
  const { labelId: fieldLabelId } = useLabelableContext()
  const multiline = !(React.isValidElement(props.render) && props.render.type === 'input')
  const disabled = Boolean(field.disabled || options.disabled || props.disabled)
  const ref = [(props as { ref?: unknown }).ref, inputRef]
  const own = { ...props, id, fieldLabelId, multiline, ref }
  return usePart(
    instance,
    'input',
    field.validation.getValidationProps(disabled, own as never) as never,
    'textarea',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<MentionInputInput.Props, 'ref'> & React.RefAttributes<HTMLTextAreaElement | HTMLInputElement>
>

export interface MentionInputInputState extends FieldRootState, MentionInputRootState {
  /**
   * Indicates which side the popup is positioned relative to its anchor.
   */
  popupSide: Side | null
  /**
   * Present when the filtered list is empty.
   */
  listEmpty: boolean
}

export interface MentionInputInputProps extends BaseUIComponentProps<
  'textarea',
  MentionInputInputState
> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace MentionInputInput {
  export type State = MentionInputInputState
  export type Props = MentionInputInputProps
}
