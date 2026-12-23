'use client'
import * as React from 'react'
import type { TokenFieldRootState } from '@hamur/ui-core'
import {
  getTokenFieldHTML,
  getTokenFieldRootState,
  tokenFieldPrimitive,
} from '@hamur/ui-dom/token-field'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import type { FieldRootState } from '../../field/root/FieldRoot'
import { useFieldRootContext } from '../../internals/field-root-context/FieldRootContext'
import { useLabelableContext } from '../../internals/labelable-provider/LabelableContext'
import type { Side } from '../../internals/useAnchorPositioning'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'

/**
 * The editing host of the text and the tokens. Its content is the component's own.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Token Field](https://base-ui.com/react/components/token-field)
 */
export const TokenFieldInput = function TokenFieldInput(props: TokenFieldInput.Props) {
  const instance = useRootInstance(instanceContext(tokenFieldPrimitive), 'TokenField')
  const options = instance.options as { id?: string; disabled?: boolean; getTokenProps?: any }
  const id = useBaseUiId(props.id ?? options.id)
  const field = useFieldRootContext()
  const { labelId: fieldLabelId } = useLabelableContext()
  const disabled = Boolean(field.disabled || options.disabled || props.disabled)
  // Made once: React writes `innerHTML` again for a new object, over what the controller patched.
  const [content] = React.useState(() => ({
    __html: getTokenFieldHTML(
      getTokenFieldRootState(instance.state as never, options).value,
      options.getTokenProps,
    ),
  }))
  const { children: _children, ...rest } = props as TokenFieldInput.Props & {
    children?: React.ReactNode
  }
  const own = {
    ...rest,
    id,
    fieldLabelId,
    dangerouslySetInnerHTML: content,
    suppressContentEditableWarning: true,
    suppressHydrationWarning: true,
  }
  return usePart(
    instance,
    'input',
    field.validation.getValidationProps(disabled, own as never) as never,
    'div',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<TokenFieldInput.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface TokenFieldInputState extends FieldRootState, TokenFieldRootState {
  /**
   * Indicates which side the popup is positioned relative to its anchor.
   */
  popupSide: Side | null
  /**
   * Present when the filtered list is empty.
   */
  listEmpty: boolean
  /**
   * Whether the field takes more than one line.
   */
  multiline: boolean
}

export interface TokenFieldInputProps extends Omit<
  BaseUIComponentProps<'div', TokenFieldInputState>,
  'children'
> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace TokenFieldInput {
  export type State = TokenFieldInputState
  export type Props = TokenFieldInputProps
}
