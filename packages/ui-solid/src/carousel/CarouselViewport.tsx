import { untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CarouselAlign, CarouselOrientation } from '@hamur/ui-core'
import { getCarouselPrehydrationScript } from '@hamur/ui-dom'
import { useCSPContext } from '../csp-provider'
import type { PartProps } from '../internals/Element'
import { useIsHydrating } from '../internals/hydration'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useCarouselInstance } from './CarouselRoot'

/**
 * The scroll container that holds the slides, and the carousel's live region.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselViewport(props: CarouselViewportProps): JSX.Element {
  const instance = useCarouselInstance()
  const csp = useCSPContext()
  // The script renders on the server and stays through the hydration; it is removed once the
  // Viewport has mounted.
  const hydrating = useIsHydrating()
  const element = usePart(instance, 'viewport', props as UsePartProps, 'div')

  // The server renders the script after the Viewport, which it reads as its previous sibling.
  const prehydrationScript = () =>
    hydrating() && props.renderBeforeHydration
      ? untrack(() =>
          getCarouselPrehydrationScript({
            index: (instance.state as { value: number }).value,
            orientation: (instance.options as { orientation: CarouselOrientation }).orientation,
            align: (instance.options as { align: CarouselAlign }).align,
          }),
        )
      : undefined

  return untrack(() => (
    <>
      {element}
      {prehydrationScript() ? (
        <script nonce={csp().nonce} innerHTML={prehydrationScript()} />
      ) : null}
    </>
  ))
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

export interface CarouselViewportProps
  extends
    PartProps<CarouselViewportState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to render an inline script that scrolls to the initial slide before the page
   * hydrates, so server-rendered HTML shows it at once.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}

export namespace CarouselViewport {
  export type State = CarouselViewportState
  export type Props = CarouselViewportProps
}
