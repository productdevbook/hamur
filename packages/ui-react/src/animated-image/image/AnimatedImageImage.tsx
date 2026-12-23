'use client'
import * as React from 'react'
import type { ImageLoadingStatus } from '@hamur/ui-core'
import { hasAnimatedImagePicture } from '@hamur/ui-dom/animated-image'
import type { BaseUIComponentProps } from '../../internals/types'
import { animatedImageParts } from '../root/AnimatedImageRoot'

const Image = animatedImageParts.Image as unknown as React.FC<AnimatedImageImage.Props>
const { Picture, Source } = animatedImageParts

/**
 * The animated image. Give it an `alt`, empty when it is decorative.
 * Renders an `<img>` element, inside a `<picture>` when `stillSrc` is set.
 */
export function AnimatedImageImage(componentProps: AnimatedImageImage.Props) {
  const image = <Image {...componentProps} />
  if (!hasAnimatedImagePicture(componentProps)) {
    return image
  }
  return (
    <Picture>
      <Source stillSrc={componentProps.stillSrc} />
      {image}
    </Picture>
  )
}

export interface AnimatedImageImageState {
  /**
   * Whether the image is animated.
   */
  playing: boolean
  /**
   * The loading status of the shown image.
   */
  imageLoadingStatus: ImageLoadingStatus
}

export interface AnimatedImageImageProps extends Omit<
  BaseUIComponentProps<'img', AnimatedImageImageState, React.ComponentPropsWithRef<'img'>>,
  'src'
> {
  /**
   * The URL of the animated image.
   */
  src: string
  /**
   * The URL of a still image, shown while stopped. The animation is then not downloaded until it
   * plays, and nothing moves under reduced motion before the page has hydrated. Without it, the
   * first frame is drawn on the Still.
   */
  stillSrc?: string | undefined
  /**
   * Event handler called when the loading status of the shown image changes.
   */
  onLoadingStatusChange?: ((status: ImageLoadingStatus) => void) | undefined
}

export namespace AnimatedImageImage {
  export type State = AnimatedImageImageState
  export type Props = AnimatedImageImageProps
}
