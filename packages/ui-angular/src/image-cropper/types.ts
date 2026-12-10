import type {
  ImageCropperChangeEventDetails,
  ImageCropperChangeReason,
  ImageCropperCrop,
  ImageCropperFlip,
} from '@hamur/ui-core'
import type {
  ImageCropperActions,
  ImageCropperCommitEventDetails,
  ImageCropperGenericChangeEventDetails,
} from '@hamur/ui-dom'

export type ImageCropperRootChangeEventReason = ImageCropperChangeReason
/** `details.crop` holds the exact crop before rounding. `details.cancel()` keeps the value. */
export type ImageCropperRootChangeEventDetails = ImageCropperChangeEventDetails
export type ImageCropperRootCommitEventDetails = ImageCropperCommitEventDetails
export type ImageCropperRootZoomChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootRotationChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootFlipChangeEventDetails = ImageCropperGenericChangeEventDetails
export type ImageCropperRootActions = ImageCropperActions

export interface ImageCropperValueChangeEvent {
  value: ImageCropperCrop | null
  details: ImageCropperRootChangeEventDetails
}

export interface ImageCropperValueCommittedEvent {
  value: ImageCropperCrop | null
  details: ImageCropperRootCommitEventDetails
}

export interface ImageCropperZoomChangeEvent {
  zoom: number
  details: ImageCropperRootZoomChangeEventDetails
}

export interface ImageCropperRotationChangeEvent {
  rotation: number
  details: ImageCropperRootRotationChangeEventDetails
}

export interface ImageCropperFlipChangeEvent {
  flip: ImageCropperFlip
  details: ImageCropperRootFlipChangeEventDetails
}
