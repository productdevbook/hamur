import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  AnimatedImageLabels,
  AnimatedImagePlayingChangeEventDetails,
  AnimatedImagePlayingChangeReason,
  AnimatedImageRootActions,
} from '@hamur/ui-core'
import { animatedImagePrimitive, animatedImageTags } from '@hamur/ui-dom/animated-image'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const animatedImageParts = createParts(animatedImagePrimitive, animatedImageTags)

/**
 * Groups an animated image with the control that stops it. Position it, so the PlayControl and
 * the Still can lie over the Image.
 * Renders a `<div>` element.
 */
export function AnimatedImageRoot(props: AnimatedImageRootProps): JSX.Element {
  return createComponent(animatedImageParts.Root, props as never)
}

export interface AnimatedImageRootState {
  /**
   * Whether the image is animated.
   */
  playing: boolean
  /**
   * Whether the user asks for reduced motion.
   */
  reducedMotion: boolean
}

export type AnimatedImageRootPlayingChangeEventReason = AnimatedImagePlayingChangeReason
export type AnimatedImageRootPlayingChangeEventDetails = AnimatedImagePlayingChangeEventDetails

export interface AnimatedImageRootProps
  extends
    PartProps<AnimatedImageRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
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
  /**
   * Event handler called when the image is stopped or played.
   */
  onPlayingChange?:
    | ((playing: boolean, eventDetails: AnimatedImageRootPlayingChangeEventDetails) => void)
    | undefined
  /**
   * The PlayControl's names, in English by default.
   */
  labels?: Partial<AnimatedImageLabels> | undefined
  /**
   * A ref to imperative actions: `play()` and `pause()`.
   */
  actionsRef?: { current: AnimatedImageRootActions | null } | undefined
}

export namespace AnimatedImageRoot {
  export type State = AnimatedImageRootState
  export type Props = AnimatedImageRootProps
  export type PlayingChangeEventReason = AnimatedImageRootPlayingChangeEventReason
  export type PlayingChangeEventDetails = AnimatedImageRootPlayingChangeEventDetails
  export type Actions = AnimatedImageRootActions
  export type Labels = AnimatedImageLabels
}
