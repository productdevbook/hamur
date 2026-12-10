'use client'
import type * as React from 'react'
import type {
  CarouselAlign,
  CarouselChangeReason,
  CarouselLabels,
  CarouselOffscreenSlides,
  CarouselOrientation,
  CarouselPlayingChangeReason,
  CarouselSlidesPerMove,
} from '@hamur/ui-core'
import type { CarouselScrollBehavior, CarouselSnapType } from '@hamur/ui-dom'
import { carouselPrimitive, carouselTags, getCarouselStateModel } from '@hamur/ui-dom/carousel'
import type { CarouselApi } from '@hamur/ui-dom/carousel'
import type { BaseUIComponentProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { createParts, instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'

const selectRotation = (state: { rotation: unknown }) => state.rotation
const selectPlaying = (state: { playing: unknown }) => state.playing

/** The controller aligns, rotates and checks after every commit of the Root. */
const carouselRoot: RootCapability = (instance, _options, props) => {
  const model = useSelect(instance, getCarouselStateModel)
  const rotation = useSelect(instance, selectRotation)
  const playing = useSelect(instance, selectPlaying)
  return {
    props,
    commit: () => (instance.api as unknown as CarouselApi).sync(),
    deps: [props, model, rotation, playing],
  }
}

export const carouselParts = createParts(carouselPrimitive, carouselTags, carouselRoot)

const RootContext = instanceContext(carouselPrimitive)

/** The Root's instance; a part outside a Root throws. */
export const useCarouselInstance = () => useRootInstance(RootContext, 'Carousel')

const Root = carouselParts.Root as unknown as React.FC<
  CarouselRoot.Props & { renderer: { rtl: boolean } }
>
const LTR = { rtl: false }
const RTL = { rtl: true }

/**
 * Groups all parts of the carousel: a region with the role description "carousel".
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Carousel](https://base-ui.com/react/components/carousel)
 */
export function CarouselRoot(componentProps: CarouselRoot.Props) {
  return <Root {...componentProps} renderer={useDirection() === 'rtl' ? RTL : LTR} />
}

export interface CarouselRootState {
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
  /**
   * Whether rotation is on.
   */
  playing: boolean
  /**
   * Whether rotation is on but held: by hover, a hidden page or a drag.
   */
  paused: boolean
  /**
   * Whether the Viewport shows the start of its range.
   */
  atStart: boolean
  /**
   * Whether the Viewport shows the end of its range.
   */
  atEnd: boolean
}

export interface CarouselRootActions {
  /** Selects the slide and scrolls to it, reason `imperative-action`. */
  scrollTo(index: number): void
  /** Goes to the next page, as Next. */
  next(): void
  /** Goes to the previous page, as Previous. */
  previous(): void
  /** Starts rotation. */
  play(): void
  /** Stops rotation. */
  stop(): void
}

export interface CarouselRootProps extends Omit<
  BaseUIComponentProps<'div', CarouselRootState>,
  'defaultValue' | 'onChange'
> {
  /**
   * The index of the current slide, 0-based. Use when controlled.
   */
  value?: number | undefined
  /**
   * The index of the slide shown when the component is initially rendered. Use when uncontrolled.
   * @default 0
   */
  defaultValue?: number | undefined
  /**
   * Event handler called when the current slide changes. `eventDetails` has the `page` of the new
   * value, 0-based, and the `pageCount`.
   */
  onValueChange?:
    | ((value: number, eventDetails: CarouselRoot.ChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called when the scroll that brought the value has settled.
   */
  onValueChangeComplete?: ((value: number) => void) | undefined
  /**
   * The axis the slides scroll on.
   * @default 'horizontal'
   */
  orientation?: CarouselOrientation | undefined
  /**
   * Where a slide snaps in the Viewport.
   * @default 'start'
   */
  align?: CarouselAlign | undefined
  /**
   * How far Previous and Next move: `'auto'` by a page (the slides in view), or a number of
   * slides, which also makes only every Nth slide a snap position.
   * @default 'auto'
   */
  slidesPerMove?: CarouselSlidesPerMove | undefined
  /**
   * The CSS scroll snap strictness.
   * @default 'mandatory'
   */
  snapType?: CarouselSnapType | undefined
  /**
   * Whether Previous on the first page goes to the last page and Next on the last to the first.
   * @default false
   */
  loop?: boolean | undefined
  /**
   * Whether the slides rotate automatically.
   * @default false
   */
  autoplay?: boolean | undefined
  /**
   * The time each page is shown while rotating, in milliseconds.
   * @default 5000
   */
  autoplayInterval?: number | undefined
  /**
   * Whether rotation runs. Use when controlled.
   */
  playing?: boolean | undefined
  /**
   * Whether rotation runs when the component is initially rendered, with `autoplay`. Under
   * `prefers-reduced-motion: reduce` it starts stopped. Use when uncontrolled.
   * @default true
   */
  defaultPlaying?: boolean | undefined
  /**
   * Event handler called when rotation starts or stops.
   */
  onPlayingChange?:
    | ((playing: boolean, eventDetails: CarouselRoot.PlayingChangeEventDetails) => void)
    | undefined
  /**
   * Whether a mouse drag scrolls the Viewport. Touch, pen and trackpads scroll it natively.
   * @default false
   */
  mouseDrag?: boolean | undefined
  /**
   * Whether a slide with no part in view is `inert`.
   * @default 'inert'
   */
  offscreenSlides?: CarouselOffscreenSlides | undefined
  /**
   * How the component's own scrolls move: always `'instant'` under
   * `prefers-reduced-motion: reduce`.
   * @default 'smooth'
   */
  scrollBehavior?: CarouselScrollBehavior | undefined
  /**
   * The texts, in English by default. `{index}`, `{count}`, `{start}`, `{end}`, `{page}` and
   * `{pageCount}` are replaced with 1-based numbers.
   */
  labels?: Partial<CarouselLabels> | undefined
  /**
   * A ref to imperative actions: `scrollTo(index)`, `next()`, `previous()`, `play()` and `stop()`.
   */
  actionsRef?: React.RefObject<CarouselRoot.Actions | null> | undefined
}

export type CarouselRootChangeEventReason = CarouselChangeReason
export type CarouselRootChangeEventDetails = BaseUIChangeEventDetails<
  CarouselRoot.ChangeEventReason,
  { page: number; pageCount: number }
>
export type CarouselRootPlayingChangeEventReason = CarouselPlayingChangeReason
export type CarouselRootPlayingChangeEventDetails =
  BaseUIChangeEventDetails<CarouselRoot.PlayingChangeEventReason>

export namespace CarouselRoot {
  export type State = CarouselRootState
  export type Props = CarouselRootProps
  export type Actions = CarouselRootActions
  export type Labels = CarouselLabels
  export type ChangeEventReason = CarouselRootChangeEventReason
  export type ChangeEventDetails = CarouselRootChangeEventDetails
  export type PlayingChangeEventReason = CarouselRootPlayingChangeEventReason
  export type PlayingChangeEventDetails = CarouselRootPlayingChangeEventDetails
}
