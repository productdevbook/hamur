import type { Primitive } from '@hamur/ui-core/primitive/index'
import { imageComparePrimitive, imageCompareTags } from '@hamur/ui-dom/image-compare'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/image-compare/index'

const ROOT = imageComparePrimitive as unknown as Primitive

/** The tree of `imageCompareTree`: Before and After with text, the Divider and the Handle named `Comparison`. */
function imageCompare(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = imageCompareTags as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: optionNames(ROOT),
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const part = (slot: string, inner = '', extra = '') =>
        element(names(slot), tags[slot], attributesOf(instance, slot), inner, extra)
      const label = { 'aria-label': 'Comparison' }
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        part('before', 'Before') +
          part('after', 'After') +
          part('divider') +
          part(
            'handle',
            `<input ${attributesOf(instance, 'input', label)}>`,
            'aria-label="Comparison"',
          ),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const imageCompareBuilders = (): Record<string, WebBuilder> => ({
  'image-compare': imageCompare(),
})
