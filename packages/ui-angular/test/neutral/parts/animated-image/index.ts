import { createElement } from '@hamur/ui-behavior-tests/neutral'
import {
  AnimatedImageImage,
  AnimatedImagePicture,
  AnimatedImagePlayControl,
  AnimatedImageRoot,
  AnimatedImageSource,
  AnimatedImageStill,
} from '../../../../src/animated-image'
import type { HostDef, PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

const PICTURE = part(AnimatedImagePicture, 'picture')
const SOURCE = part(AnimatedImageSource, 'source')
const IMAGE = part(AnimatedImageImage, 'img', {
  onLoadingStatusChange: ['loadingStatusChange', (status) => [status]],
})

/** The template's `<picture>` around the Image with a `stillSrc`. */
const Image: HostDef = {
  kind: 'host',
  fn({ srcSet, ...props }: Record<string, unknown>) {
    const image = createElement(IMAGE, { ...props, srcset: srcSet })
    return props.stillSrc
      ? createElement(PICTURE, {}, createElement(SOURCE, { stillSrc: props.stillSrc }), image)
      : image
  },
}

export const AnimatedImage = {
  Root: part(AnimatedImageRoot, 'div', {
    onPlayingChange: ['playingChange', (event) => [event.playing, event.details]],
  }),
  PlayControl: part(AnimatedImagePlayControl, 'button'),
  Image,
  Still: part(AnimatedImageStill, 'canvas'),
}
