import { createComponent, merge, omit, Show } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ImageLoadingStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { animatedImageParts } from './AnimatedImageRoot'

const { Image, Picture, Source } = animatedImageParts

/**
 * The animated image. Give it an `alt`, empty when it is decorative.
 * Renders an `<img>` element, inside a `<picture>` when `stillSrc` is set.
 */
export function AnimatedImageImage(props: AnimatedImageImageProps): JSX.Element {
  // The slot's prop is `srcSet`; the element's attribute, which an author writes, is `srcset`.
  const own = merge(omit(props, 'srcset'), {
    get srcSet() {
      return props.srcset
    },
  })
  return (
    <Show when={props.stillSrc} fallback={createComponent(Image, own as never)}>
      <Picture>
        <Source stillSrc={props.stillSrc} />
        {createComponent(Image, own as never)}
      </Picture>
    </Show>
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

export interface AnimatedImageImageProps
  extends
    PartProps<AnimatedImageImageState>,
    Omit<JSX.ImgHTMLAttributes<HTMLImageElement>, 'class' | 'style' | 'ref' | 'children' | 'src'> {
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
