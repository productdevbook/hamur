import type {
  AnimatedImageLabels,
  AnimatedImagePlayingChangeEventDetails,
  AnimatedImagePlayingChangeReason,
  AnimatedImageRootActions,
  ImageLoadingStatus,
} from '@hamur/ui-core'
import {
  AnimatedImageImage,
  AnimatedImagePicture,
  AnimatedImagePlayControl,
  AnimatedImageRoot,
  AnimatedImageSource,
  AnimatedImageStill,
} from './parts'

export {
  AnimatedImageImage,
  AnimatedImagePicture,
  AnimatedImagePlayControl,
  AnimatedImageRoot,
  AnimatedImageSource,
  AnimatedImageStill,
}
export type {
  AnimatedImageImageState,
  AnimatedImagePlayControlState,
  AnimatedImageRootState,
  AnimatedImageStillState,
} from './parts'

export type { AnimatedImageLabels, AnimatedImageRootActions, ImageLoadingStatus }
export type AnimatedImageRootPlayingChangeEventReason = AnimatedImagePlayingChangeReason
export type AnimatedImageRootPlayingChangeEventDetails = AnimatedImagePlayingChangeEventDetails

/** `playingChange`: the image is stopped or played. */
export interface AnimatedImagePlayingChangeEvent {
  playing: boolean
  details: AnimatedImageRootPlayingChangeEventDetails
}

/**
 * Every part of the animated image, for `imports: [AnimatedImage]`. A directive cannot wrap its
 * element, so with `stillSrc` the template writes the `<picture>` and its `<source>`.
 */
export const AnimatedImage = [
  AnimatedImageRoot,
  AnimatedImagePlayControl,
  AnimatedImagePicture,
  AnimatedImageSource,
  AnimatedImageImage,
  AnimatedImageStill,
] as const
