import type { Primitive } from '@hamur/ui-core/primitive/index'
import { linkCardPrimitive, linkCardTags } from '@hamur/ui-dom/link-card'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/link-card/index'

const ROOT = linkCardPrimitive as unknown as Primitive

/** The tree of `linkCardTree`: a Root with one Link. */
function linkCard(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = linkCardTags as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: optionNames(ROOT),
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const part = partOf(instance, names, tags)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        part('link', {}, 'Title', ' href="#post"'),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const linkCardBuilders = (): Record<string, WebBuilder> => ({ 'link-card': linkCard() })
