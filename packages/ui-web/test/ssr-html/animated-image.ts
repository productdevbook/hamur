import type { Primitive } from '@hamur/ui-core/primitive/index'
import { animatedImagePrimitive, animatedImageTags } from '@hamur/ui-dom/animated-image'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/animated-image/index'

const PRIMITIVE = animatedImagePrimitive as unknown as Primitive
const tags = animatedImageTags as Record<string, string>

/** The tree of `animatedImageTree`: a PlayControl, the Image and the Still. */
function animatedImage(): WebBuilder {
  // `nameOf` is read late: `builders` imports this module.
  const names = nameOf(PRIMITIVE.name)
  return {
    tags,
    nameOf: names,
    authored: optionNames(PRIMITIVE),
    transparent: [names('still')],
    properties: (props) => ({ [names('root')]: authoredOf(PRIMITIVE, props).properties }),
    markup(props) {
      const instance = serverInstance(PRIMITIVE, props)
      const { src, stillSrc } = props as { src: string; stillSrc?: string }
      const image = `<img alt="A cat on a keyboard" ${attributesOf(instance, 'image', { src, stillSrc })}>`
      const source = instance.part('source' as never).evaluate({ stillSrc } as never).present
        ? `<source ${attributesOf(instance, 'source', { stillSrc })}>`
        : ''
      const picture = stillSrc
        ? `<picture ${attributesOf(instance, 'picture')}>${source}${image}</picture>`
        : image
      const host = `src="${src}"${stillSrc ? ` still-src="${stillSrc}"` : ''}`
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        element(names('playControl'), tags.playControl, attributesOf(instance, 'playControl')) +
          `<${names('image')} ${host}>${picture}</${names('image')}>` +
          `<${names('still')}></${names('still')}>`,
        authoredOf(PRIMITIVE, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const animatedImageBuilders = (): Record<string, WebBuilder> => ({
  'animated-image': animatedImage(),
})
