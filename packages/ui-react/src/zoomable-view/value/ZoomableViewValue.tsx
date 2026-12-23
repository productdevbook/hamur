'use client'
import { getZoomableViewValueText, zoomableViewPrimitive } from '@hamur/ui-dom/zoomable-view'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'

/**
 * The zoom as text, "200%" by default; its children replace it. A change is not announced from here.
 * Renders a `<span>` element.
 */
export function ZoomableViewValue(componentProps: ZoomableViewValue.Props) {
  const instance = useRootInstance(instanceContext(zoomableViewPrimitive), 'ZoomableView')
  const text = useSelect(instance, getZoomableViewValueText)
  const children = componentProps.children ?? text
  return usePart(instance, 'value', { ...componentProps, children } as UsePartProps, 'span')
}

export interface ZoomableViewValueState {
  /** The zoom, `1` being the fitted size. */
  zoom: number
}

export interface ZoomableViewValueProps extends BaseUIComponentProps<
  'span',
  ZoomableViewValueState
> {}

export namespace ZoomableViewValue {
  export type State = ZoomableViewValueState
  export type Props = ZoomableViewValueProps
}
