import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { maskedInputModel, maskedInputPrimitive, maskedInputTags } from '@hamur/ui-dom/masked-input'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { MaskedInputRootState } from './MaskedInputRoot'

const typedOf = (state: any, options: any) => maskedInputModel(state, options).guide.typed
const remainingOf = (state: any, options: any) => maskedInputModel(state, options).guide.remaining

/**
/**
 * A template of the mask drawn behind or over the input: the typed text, kept invisible so it
 * only takes its width, then the rest of the template with each empty slot drawn as
 * `placeholderChar`. Hidden from assistive technology.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Masked Input](https://base-ui.com/react/components/masked-input)
 */
export function MaskedInputGuide(props: MaskedInputGuideProps): JSX.Element {
  const instance = useRootInstance(maskedInputPrimitive, 'MaskedInput')
  const typed = useSelect(instance, typedOf)
  const remaining = useSelect(instance, remainingOf)
  return usePart(
    instance,
    'guide',
    merge(props, {
      get children() {
        return props.children === undefined ? (
          <>
            <span data-typed="" style={{ visibility: 'hidden' }}>
              {typed()}
            </span>
            <span data-remaining="">{remaining()}</span>
          </>
        ) : (
          props.children
        )
      },
    }) as never,
    maskedInputTags.guide,
  )
}

export interface MaskedInputGuideState extends MaskedInputRootState {
  /**
   * The text the input shows.
   */
  typed: string
  /**
   * The rest of the template, each empty slot drawn as `placeholderChar`.
   */
  remaining: string
}

export interface MaskedInputGuideProps
  extends
    PartProps<MaskedInputGuideState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace MaskedInputGuide {
  export type State = MaskedInputGuideState
  export type Props = MaskedInputGuideProps
}
