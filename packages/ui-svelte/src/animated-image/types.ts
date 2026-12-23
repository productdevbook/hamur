import type {
  AnimatedImageLabels,
  AnimatedImagePlayingChangeEventDetails,
  AnimatedImagePlayingChangeReason,
  AnimatedImageRootActions as CoreAnimatedImageRootActions,
  ImageLoadingStatus,
} from '@hamur/ui-core'
import type { HTMLImgAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export interface AnimatedImageRootState {
  /** Whether the image is animated. */
  playing: boolean
  /** Whether the user asks for reduced motion. */
  reducedMotion: boolean
}

export type AnimatedImageRootPlayingChangeEventReason = AnimatedImagePlayingChangeReason
export type AnimatedImageRootPlayingChangeEventDetails = AnimatedImagePlayingChangeEventDetails
export type AnimatedImageRootActions = CoreAnimatedImageRootActions
export type AnimatedImageRootLabels = AnimatedImageLabels

export interface AnimatedImageRootProps extends PartProps<AnimatedImageRootState> {
  /**
   * Whether the image is animated. To render an uncontrolled animated image, use
   * `defaultPlaying` instead.
   */
  playing?: boolean | undefined
  /**
   * Whether the image is animated when the component is initially rendered. Under
   * `prefers-reduced-motion: reduce` it starts stopped.
   * @default true
   */
  defaultPlaying?: boolean | undefined
  /** Event handler called when the image is stopped or played. */
  onPlayingChange?:
    | ((playing: boolean, eventDetails: AnimatedImageRootPlayingChangeEventDetails) => void)
    | undefined
  /** The PlayControl's names, in English by default. */
  labels?: Partial<AnimatedImageLabels> | undefined
  /** A ref to imperative actions: `play()` and `pause()`. */
  actionsRef?: { current: AnimatedImageRootActions | null } | undefined
}

export type AnimatedImagePlayControlState = AnimatedImageRootState

export interface AnimatedImagePlayControlProps extends PartProps<AnimatedImagePlayControlState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface AnimatedImagePictureProps extends PartProps {}

export interface AnimatedImageSourceProps extends PartProps {
  [attribute: string]: unknown
}

export interface AnimatedImageImageState {
  /** Whether the image is animated. */
  playing: boolean
  /** The loading status of the shown image. */
  imageLoadingStatus: ImageLoadingStatus
}

export interface AnimatedImageImageProps
  extends PartProps<AnimatedImageImageState>, Omit<HTMLImgAttributes, keyof PartProps | 'src'> {
  /** The URL of the animated image. */
  src: string
  /**
   * The URL of a still image, shown while stopped. The animation is then not downloaded until it
   * plays, and nothing moves under reduced motion before the page has hydrated. Without it, the
   * first frame is drawn on the Still.
   */
  stillSrc?: string | undefined
  /** Event handler called when the loading status of the shown image changes. */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
  [attribute: string]: unknown
}

export interface AnimatedImageStillState {
  /** Whether the still is shown. */
  visible: boolean
}

export interface AnimatedImageStillProps extends PartProps<AnimatedImageStillState> {}
