import type { Primitive } from '@hamur/ui-core/primitive/index'
import { alphabetIndexPrimitive, alphabetIndexTags } from '@hamur/ui-dom/alphabet-index'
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
import { shown } from './lists'
import '../../src/alphabet-index/index'

const ROOT = alphabetIndexPrimitive as unknown as Primitive
const tags = alphabetIndexTags as Record<string, string>

/** The tree of `alphabetIndexTree`: the Sections A and C, the letters A, B (disabled) and C, and the Bubble. */
function alphabetIndex(): WebBuilder {
  // `nameOf` is read late: `builders` imports this module.
  const names = nameOf(ROOT.name)
  return {
    tags,
    nameOf: names,
    // A label is the author's attribute, which the part also writes: the five's form keeps it.
    authored: [...optionNames(ROOT), ...slotPropNames(ROOT)].filter(
      (name) => !name.startsWith('aria-label'),
    ),
    properties: (props) => ({ [names('root')]: authoredOf(ROOT, props).properties }),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const at = partOf(instance, names, tags)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        at('section', { value: 'A' }, 'Ada') +
          at('section', { value: 'C' }, 'Cem') +
          at(
            'list',
            {},
            at('item', { value: 'A' }, 'A') +
              at('item', { value: 'B', disabled: true }, 'B') +
              at('item', { value: 'C' }, 'C'),
          ) +
          shown(instance, at)('bubble', {}),
        authoredOf(ROOT, props).attributes,
      )
      instance.destroy()
      return html
    },
  }
}

export const alphabetIndexBuilders = (): Record<string, WebBuilder> => ({
  'alphabet-index': alphabetIndex(),
})
