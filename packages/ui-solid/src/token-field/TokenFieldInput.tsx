import { createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import {
  getTokenFieldHTML,
  getTokenFieldRootState,
  tokenFieldPrimitive,
} from '@hamur/ui-dom/token-field'
import type { PartProps } from '../internals/Element'
import { useFieldContext, useLabelableContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { TokenFieldRootState } from './TokenFieldRoot'

/**
 * The editing host of the text and the tokens. Its content is the component's own.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Token Field](https://base-ui.com/react/components/token-field)
 */
export function TokenFieldInput(props: TokenFieldInputProps): JSX.Element {
  const instance = useRootInstance(tokenFieldPrimitive, 'TokenField')
  const field = useFieldContext()
  const labelable = useLabelableContext()
  const rootId = useSelect(instance, (_, options) => options.id as string | undefined)
  const rootDisabled = useSelect(instance, (_, options) => Boolean(options.disabled))
  const id = useBaseUiId(() => props.id ?? rootId())
  const disabled = createMemo(() => Boolean(field.disabled || rootDisabled() || props.disabled))
  // Made once: the controller patches the content from then on.
  const innerHTML = untrack(() =>
    getTokenFieldHTML(
      getTokenFieldRootState(instance.state as never, instance.options as never).value,
      (instance.options as { getTokenProps?: Parameters<typeof getTokenFieldHTML>[1] })
        .getTokenProps,
    ),
  )
  const part = merge(omit(props, 'children'), {
    innerHTML,
    get id() {
      return id()
    },
    get disabled() {
      return disabled()
    },
    get fieldLabelId() {
      return labelable.labelId
    },
  })
  return usePart(instance, 'input', part as UsePartProps, 'div')
}

export interface TokenFieldInputState extends FieldRootState, TokenFieldRootState {
  /** Indicates which side the popup is positioned relative to its anchor. */
  popupSide: 'top' | 'bottom' | 'left' | 'right' | 'inline-start' | 'inline-end' | null
  /** Present when the filtered list is empty. */
  listEmpty: boolean
  /** Whether the field takes more than one line. */
  multiline: boolean
}

export interface TokenFieldInputProps extends Omit<PartProps<TokenFieldInputState>, 'children'> {
  id?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  [attribute: string]: any
}

export namespace TokenFieldInput {
  export type State = TokenFieldInputState
  export type Props = TokenFieldInputProps
}
