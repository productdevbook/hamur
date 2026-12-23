'use client'
import type * as React from 'react'
import type {
  AnimatedImageLabels,
  AnimatedImagePlayingChangeReason,
  AnimatedImageRootActions,
  ImageLoadingStatus,
} from '@hamur/ui-core'
import { animatedImagePrimitive, animatedImageTags } from '@hamur/ui-dom/animated-image'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const animatedImageParts = createParts(animatedImagePrimitive, animatedImageTags)

/**
 * Groups an animated image with the control that stops it. Position it, so the PlayControl and
 * the Still can lie over the Image.
 * Renders a `<div>` element.
 */
export const AnimatedImageRoot =
  animatedImageParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<AnimatedImageRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export type { ImageLoadingStatus }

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
export type AnimatedImageRootPlayingChangeEventDetails =
  BaseUIChangeEventDetails<AnimatedImageRoot.PlayingChangeEventReason>

export interface AnimatedImageRootProps extends BaseUIComponentProps<
  'div',
  AnimatedImageRootState
> {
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
  actionsRef?: React.RefObject<AnimatedImageRoot.Actions | null> | undefined
}

export namespace AnimatedImageRoot {
  export type State = AnimatedImageRootState
  export type Props = AnimatedImageRootProps
  export type PlayingChangeEventReason = AnimatedImageRootPlayingChangeEventReason
  export type PlayingChangeEventDetails = AnimatedImageRootPlayingChangeEventDetails
  export type Actions = AnimatedImageRootActions
  export type Labels = AnimatedImageLabels
}
