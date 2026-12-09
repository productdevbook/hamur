'use client'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useCarouselInstance } from '../root/CarouselRoot'

/**
 * Selects a page and scrolls to it; selected while its page is the current one.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselTab(componentProps: CarouselTab.Props) {
  return usePart(
    useCarouselInstance(),
    'tab',
    { ...componentProps, hasChildren: componentProps.children != null } as UsePartProps,
    'button',
  )
}

export interface CarouselTabState {
  /**
   * The page of the tab, 0-based.
   */
  index: number
  /**
   * Whether the tab's page is the current one.
   */
  active: boolean
  /**
   * Whether the tab should ignore user interaction.
   */
  disabled: boolean
}

export interface CarouselTabProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CarouselTabState> {
  /**
   * The page the tab selects, 0-based.
   */
  page: number
  /**
   * Whether the tab should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace CarouselTab {
  export type State = CarouselTabState
  export type Props = CarouselTabProps
}
