'use client'
import type * as React from 'react'
import { getMeterValueChildren, meterPrimitive } from '@hamur/ui-core/meter'
import type { MeterOptions } from '@hamur/ui-core/meter'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'
import type { MeterRootState } from '../root/MeterRoot'

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Meter](https://base-ui.com/react/components/meter)
 */
export function MeterValue(componentProps: MeterValue.Props) {
  const instance = useRootInstance(instanceContext(meterPrimitive), 'Meter')
  const options = instance.options as MeterOptions
  // Resolved here rather than in Root, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale(options.locale)
  const children = getMeterValueChildren(options, locale, componentProps.children)
  return usePart(instance, 'value', { ...componentProps, children } as UsePartProps, 'span')
}

export interface MeterValueState extends MeterRootState {}

export interface MeterValueProps extends Omit<
  BaseUIComponentProps<'span', MeterValueState>,
  'children'
> {
  children?: null | ((formattedValue: string, value: number) => React.ReactNode) | undefined
}

export namespace MeterValue {
  export type State = MeterValueState
  export type Props = MeterValueProps
}
