'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCascaderInstance, withCascaderRoot } from '../root/CascaderRoot'

/**
 * Content shown while the search has no results, or the first column has no items.
 * Renders nothing otherwise.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export const CascaderEmpty = withCascaderRoot(
  'Empty',
  function CascaderEmpty(componentProps: CascaderEmpty.Props) {
    return usePart(useCascaderInstance(), 'empty', componentProps as UsePartProps, 'div')
  },
) as unknown as React.ForwardRefExoticComponent<
  Omit<CascaderEmpty.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface CascaderEmptyState {}

export interface CascaderEmptyProps extends BaseUIComponentProps<'div', CascaderEmptyState> {}

export namespace CascaderEmpty {
  export type State = CascaderEmptyState
  export type Props = CascaderEmptyProps
}
