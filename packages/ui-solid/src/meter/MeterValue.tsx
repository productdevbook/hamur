import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getMeterValueChildren, meterPrimitive } from '@hamur/ui-core/meter'
import type { MeterOptions } from '@hamur/ui-core/meter'
import type { PartProps } from '../internals/Element'
import { useRootInstance, usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useFormatLocale } from '../internals/range'
import type { MeterRootState } from './MeterRoot'

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function MeterValue(props: MeterValueProps) {
  const instance = useRootInstance(meterPrimitive, 'Meter')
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
      return getMeterValueChildren(options() as MeterOptions, formatLocale(), props.children)
    },
  })
  return usePart(instance, 'value', slot as UsePartProps, 'span')
}

type MeterValueChildren = (formattedValue: string, value: number) => JSX.Element

export interface MeterValueState extends MeterRootState {}

export interface MeterValueProps
  extends
    Omit<PartProps<MeterValueState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  children?: null | MeterValueChildren | undefined
}

export namespace MeterValue {
  export type State = MeterValueState
  export type Props = MeterValueProps
}
