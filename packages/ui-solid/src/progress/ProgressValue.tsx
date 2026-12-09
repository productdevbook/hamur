import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getProgressValueChildren, progressPrimitive } from '@hamur/ui-core/progress'
import type { ProgressOptions } from '@hamur/ui-core/progress'
import type { PartProps } from '../internals/Element'
import { useRootInstance, usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useFormatLocale } from '../internals/range'
import type { ProgressRootState } from './ProgressRoot'

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function ProgressValue(props: ProgressValueProps) {
  const instance = useRootInstance(progressPrimitive, 'Progress')
  const options = useSelect(instance, (_, o) => ({
    value: o.value,
    min: o.min,
    max: o.max,
    format: o.format,
    locale: o.locale,
  }))
  // Resolved here rather than in Root, since this part can hydrate later.
  const formatLocale = useFormatLocale(() => options().locale)
  const slot = merge(props, {
    get children() {
      return getProgressValueChildren(options() as ProgressOptions, formatLocale(), props.children)
    },
  })
  return usePart(instance, 'value', slot as UsePartProps, 'span')
}

type ProgressValueChildren = (formattedValue: string | null, value: number | null) => JSX.Element

export interface ProgressValueState extends ProgressRootState {}

export interface ProgressValueProps
  extends
    Omit<PartProps<ProgressValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  children?: null | ProgressValueChildren | undefined
}

export namespace ProgressValue {
  export type State = ProgressValueState
  export type Props = ProgressValueProps
}
