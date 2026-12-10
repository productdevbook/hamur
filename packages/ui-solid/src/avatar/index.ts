export * as Avatar from './index.parts'
export type { AvatarRootProps, AvatarRootState, ImageLoadingStatus } from './AvatarRoot'
export type { AvatarImageProps, AvatarImageState } from './AvatarImage'
export type { AvatarFallbackProps, AvatarFallbackState } from './AvatarFallback'

export const AvatarImageDataAttributes = {
  /** Present while the image is loading. */
  loading: 'data-loading',
  /** Present when the image failed to load. */
  error: 'data-error',
  /** Present when the image begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the image is animating out. */
  endingStyle: 'data-ending-style',
} as const
