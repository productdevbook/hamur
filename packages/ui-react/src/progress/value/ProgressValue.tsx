'use client'
import type * as React from 'react'
import { getProgressValueChildren, progressPrimitive } from '@hamur/ui-core/progress'
import type { ProgressOptions } from '@hamur/ui-core/progress'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'
import type { ProgressRootState } from '../root/ProgressRoot'

/**
 * A text element displaying the current value.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Progress](https://base-ui.com/react/components/progress)
 */
export function ProgressValue(componentProps: ProgressValue.Props) {
  const instance = useRootInstance(instanceContext(progressPrimitive), 'Progress')
  const options = instance.options as ProgressOptions
  // Resolved here rather than in Root, since this part can hydrate later, e.g. inside Suspense.
  const locale = useFormatLocale(options.locale)
  const children = getProgressValueChildren(options, locale, componentProps.children)
  return usePart(instance, 'value', { ...componentProps, children } as UsePartProps, 'span')
}

export interface ProgressValueState extends ProgressRootState {}

export interface ProgressValueProps extends Omit<
  BaseUIComponentProps<'span', ProgressValueState>,
  'children'
> {
  children?:
    | null
    | ((formattedValue: string | null, value: number | null) => React.ReactNode)
    | undefined
}

export namespace ProgressValue {
  export type State = ProgressValueState
  export type Props = ProgressValueProps
}
