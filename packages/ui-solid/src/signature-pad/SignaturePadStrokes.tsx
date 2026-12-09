import { For, Show, createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  getSignaturePadPaths,
  getSignaturePadValue,
  signaturePadTags,
} from '@hamur/ui-dom/signature-pad'
import type { SignaturePadOptions, SignaturePadView } from '@hamur/ui-dom/signature-pad'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSignaturePadInstance } from './SignaturePadButton'
import type { SignaturePadRootState } from './SignaturePadRoot'

const selectRevision = (state: SignaturePadView) => state.revision
const selectMin = (_: unknown, options: SignaturePadOptions) => options.minStrokeWidth
const selectMax = (_: unknown, options: SignaturePadOptions) => options.maxStrokeWidth

/**
 * The ink: one `path` per stroke, filled with `currentColor`, the stroke in progress last with
 * `data-drawing`. Place it inside the Control.
 * Renders an `<svg>` element.
 *
 * Documentation: [Base UI Signature Pad](https://base-ui.com/react/components/signature-pad)
 */
export function SignaturePadStrokes(props: SignaturePadStrokesProps): JSX.Element {
  const instance = useSignaturePadInstance()
  const revision = useSelect(instance, selectRevision)
  const value = useSelect(instance, getSignaturePadValue)
  const min = useSelect(instance, selectMin)
  const max = useSelect(instance, selectMax)
  const paths = createMemo(() => {
    revision()
    value()
    min()
    max()
    return getSignaturePadPaths(instance)
  })
  const children = () => (
    <>
      <For each={paths().paths} keyed={false}>
        {(d) => <path fill="currentColor" d={d()} />}
      </For>
      <Show when={paths().drawing != null}>
        <path fill="currentColor" d={paths().drawing ?? undefined} data-drawing="" />
      </Show>
    </>
  )
  return usePart(
    instance,
    'strokes',
    merge(props, { children }) as UsePartProps,
    signaturePadTags.strokes,
  )
}

export interface SignaturePadStrokesState extends SignaturePadRootState {}

export interface SignaturePadStrokesProps
  extends
    Omit<PartProps<SignaturePadStrokesState>, 'children'>,
    Omit<JSX.SvgSVGAttributes<SVGSVGElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SignaturePadStrokes {
  export type State = SignaturePadStrokesState
  export type Props = SignaturePadStrokesProps
}
