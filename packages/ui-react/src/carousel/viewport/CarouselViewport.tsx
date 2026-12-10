'use client'
import * as React from 'react'
import type { CarouselAlign, CarouselOrientation } from '@hamur/ui-core'
import { getCarouselPrehydrationScript } from '@hamur/ui-dom'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { PrehydrationScript } from '../../internals/PrehydrationScript'
import { useCarouselInstance } from '../root/CarouselRoot'

/**
 * The scroll container that holds the slides, and the carousel's live region.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselViewport(componentProps: CarouselViewport.Props) {
  const instance = useCarouselInstance()
  const element = usePart(instance, 'viewport', componentProps as UsePartProps, 'div')
  if (!componentProps.renderBeforeHydration) {
    return element
  }
  const { value } = instance.state as { value: number }
  const { orientation, align } = instance.options as {
    orientation: CarouselOrientation
    align: CarouselAlign
  }
  return (
    <React.Fragment>
      {element}
      <PrehydrationScript
        script={getCarouselPrehydrationScript({ index: value, orientation, align })}
      />
    </React.Fragment>
  )
}

export interface CarouselViewportState {
  /**
   * The axis the slides scroll on.
   */
  orientation: CarouselOrientation
  /**
   * Whether the Viewport is scrolling.
   */
  scrolling: boolean
  /**
   * Whether a mouse drag is in progress.
   */
  dragging: boolean
}

export interface CarouselViewportProps extends BaseUIComponentProps<'div', CarouselViewportState> {
  /**
   * Whether to render an inline script that scrolls to the initial slide before React hydrates,
   * so server-rendered HTML shows it at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace CarouselViewport {
  export type State = CarouselViewportState
  export type Props = CarouselViewportProps
}
