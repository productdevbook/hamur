import type { Primitive } from '@hamur/ui-core/primitive/index'
import { getBoundOptions } from '@hamur/ui-dom/bound-root'
import { searchFieldInputPrimitive, searchFieldPrimitive } from '@hamur/ui-dom/search-field'
import {
  searchHighlightPrimitive,
  searchHighlightSearch,
  searchHighlightTags,
} from '@hamur/ui-dom/search-highlight'
import { attributesOf, authoredOf, element, nameOf, optionNames, serverInstance } from './builders'
import type { WebBuilder } from './builders'
import '../../src/search-highlight/index'

const ROOT = searchHighlightPrimitive as unknown as Primitive

/** The tree of `searchHighlightTree`, on the server: nothing is searched yet. */
function searchHighlight(): WebBuilder {
  const names = nameOf(ROOT.name)
  const tags = searchHighlightTags as Record<string, string>
  return {
    tags,
    nameOf: names,
    authored: optionNames(ROOT),
    markup(props) {
      const instance = serverInstance(ROOT, props)
      const search = serverInstance(
        searchFieldPrimitive as unknown as Primitive,
        getBoundOptions(instance, searchHighlightSearch),
      )
      const input = serverInstance(searchFieldInputPrimitive as unknown as Primitive, {
        root: search,
      })
      const part = (slot: string, inner = '') =>
        element(names(slot), tags[slot], attributesOf(instance, slot), inner)
      const html = element(
        names('root'),
        tags.root,
        attributesOf(instance, 'root'),
        element(
          names('search'),
          'div',
          attributesOf(search, 'root'),
          element(
            'hamur-search-field-input',
            'input',
            `aria-label="Find" ${attributesOf(input, 'root')}`,
          ),
        ) +
          part('count') +
          part('previous', 'Previous') +
          part('next', 'Next') +
          part('content', 'Saved addresses') +
          part('status'),
        authoredOf(ROOT, props).attributes,
      )
      input.destroy()
      search.destroy()
      instance.destroy()
      return html
    },
  }
}

export const searchHighlightBuilders = (): Record<string, WebBuilder> => ({
  'search-highlight': searchHighlight(),
})
