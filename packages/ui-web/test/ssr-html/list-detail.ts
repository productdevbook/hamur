import type { Primitive } from '@hamur/ui-core/primitive/index'
import { listDetailPrimitive, listDetailTags } from '@hamur/ui-dom/list-detail'
import {
  attributesOf,
  authoredOf,
  element,
  nameOf,
  optionNames,
  partOf,
  serverInstance,
  slotPropNames,
} from './builders'
import type { WebBuilder } from './builders'
import '../../src/list-detail/index'

const ROOT = listDetailPrimitive as unknown as Primitive
const tags = listDetailTags as Record<string, string>

/** The tree of `listDetailTree`: two Items, and a Detail with its Back, Title and Empty. */
function listDetail(): WebBuilder {
  // `nameOf` is read late: `builders` imports this module.
  const names = nameOf(ROOT.name)
  return {
    tags,
    nameOf: names,
    authored: [...optionNames(ROOT), ...slotPropNames(ROOT)],
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const part = partOf(instance, names, tags)
      const empty = instance.part('empty' as never).evaluate({} as never).present
        ? part('empty', {}, 'Nothing open')
        : ''
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        part(
          'list',
          {},
          part('item', { value: 'a' }, 'First') +
            part('item', { value: 'b', disabled: true }, 'Second'),
        ) + part('detail', {}, part('back', {}, 'Back') + part('title', {}, 'Message') + empty),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const listDetailBuilders = (): Record<string, WebBuilder> => ({
  'list-detail': listDetail(),
})
