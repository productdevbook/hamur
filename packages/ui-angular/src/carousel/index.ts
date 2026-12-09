import type {
  CarouselChangeEventDetails,
  CarouselChangeReason,
  CarouselLabels,
  CarouselPlayingChangeEventDetails,
  CarouselPlayingChangeReason,
} from '@hamur/ui-core'
import type { CarouselRootActions } from '@hamur/ui-dom/carousel'
import {
  Carousel,
  CarouselAutoplayControl,
  CarouselNext,
  CarouselPrevious,
  CarouselRoot,
  CarouselSlide,
  CarouselTab,
  CarouselTabList,
  CarouselValue,
  CarouselViewport,
} from './parts'
import type { CarouselPreviousState } from './parts'

export { provideDefaultInputs } from '../internals/defaultInputs'
export {
  Carousel,
  CarouselAutoplayControl,
  CarouselNext,
  CarouselPrevious,
  CarouselRoot,
  CarouselSlide,
  CarouselTab,
  CarouselTabList,
  CarouselValue,
  CarouselViewport,
}
export type {
  CarouselAutoplayControlState,
  CarouselNextState,
  CarouselPreviousState,
  CarouselRootState,
  CarouselSlideState,
  CarouselTabListState,
  CarouselTabState,
  CarouselValueState,
  CarouselViewportState,
} from './parts'
export type { CarouselRootDefaultInputs, CarouselTabListPage } from './carouselParts'

export type { CarouselRootActions }
export type CarouselRootLabels = CarouselLabels
export type CarouselRootChangeEventReason = CarouselChangeReason
export type CarouselRootChangeEventDetails = CarouselChangeEventDetails
export type CarouselRootPlayingChangeEventReason = CarouselPlayingChangeReason
export type CarouselRootPlayingChangeEventDetails = CarouselPlayingChangeEventDetails
export type CarouselControlState = CarouselPreviousState

/** `valueChange`: the new slide; `details` has its `page` and the `pageCount`. */
export interface CarouselValueChangeEvent {
  value: number
  details: CarouselRootChangeEventDetails
}

/** `playingChange`: whether rotation runs now. */
export interface CarouselPlayingChangeEvent {
  playing: boolean
  details: CarouselRootPlayingChangeEventDetails
}
