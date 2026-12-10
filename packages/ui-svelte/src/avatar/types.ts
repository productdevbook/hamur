import type { AvatarState, ImageLoadingStatus } from '@hamur/ui-core'
import type { HTMLImgAttributes } from 'svelte/elements'
import type { TransitionStatus } from '../internals/internals.svelte'
import type { PartProps } from '../internals/primitive.svelte'

export type { ImageLoadingStatus }

export interface AvatarRootState extends AvatarState {}

export interface AvatarRootProps extends PartProps<AvatarRootState> {}

export interface AvatarImageState extends AvatarRootState {
  /** The transition status of the component. */
  transitionStatus: TransitionStatus
}

export interface AvatarImageProps
  extends PartProps<AvatarImageState>, Omit<HTMLImgAttributes, keyof PartProps> {
  /** Callback fired when the loading status changes. */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
  /**
   * Whether the image element stays mounted and loads in place instead of being preloaded.
   * Supports `loading="lazy"` and optimized image components such as `next/image`.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface AvatarFallbackState extends AvatarRootState {}

export interface AvatarFallbackProps extends PartProps<AvatarFallbackState> {
  /**
   * How long to wait before showing the fallback. Specified in milliseconds.
   *
   * @default 0
   */
  delay?: number | undefined
}
