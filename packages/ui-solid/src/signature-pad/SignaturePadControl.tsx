import { merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getSignaturePadControlText, signaturePadTags } from '@hamur/ui-dom/signature-pad'
import type { SignaturePadOptions } from '@hamur/ui-dom/signature-pad'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSignaturePadInstance } from './SignaturePadButton'
import type { SignaturePadRootState } from './SignaturePadRoot'

/** The visually hidden text that describes the Control: "Empty" or "Signed", and "Required". */
function StateText(props: { instance: AnyInstance; text: () => string }) {
  return usePart(
    props.instance,
    'stateText',
    {
      get children() {
        return props.text()
      },
    },
    signaturePadTags.stateText,
  )
}

/**
 * The surface drawn on: an `application` named by the Field label and described by its state
 * ("Empty" or "Signed"), the Field description and the error. Holds the Strokes and the Guide.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export function SignaturePadControl(props: SignaturePadControlProps): JSX.Element {
  const instance = useSignaturePadInstance()
  const text = useSelect(instance, getSignaturePadControlText)
  const outside = (instance.options as SignaturePadOptions).outside
  const content = (state: unknown) =>
    untrack(() => {
      const children = props.children
      return [
        typeof children === 'function' && children.length
          ? (children as (state: unknown) => JSX.Element)(state)
          : children,
        outside ? undefined : <StateText instance={instance} text={text} />,
      ]
    })
  return usePart(
    instance,
    'control',
    merge(props, { children: content }) as UsePartProps,
    signaturePadTags.control,
  )
}

export interface SignaturePadControlState extends SignaturePadRootState {}

export interface SignaturePadControlProps
  extends
    PartProps<SignaturePadControlState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SignaturePadControl {
  export type State = SignaturePadControlState
  export type Props = SignaturePadControlProps
}
