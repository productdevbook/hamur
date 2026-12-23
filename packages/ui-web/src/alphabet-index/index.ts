import { alphabetIndexPrimitive, alphabetIndexTags } from '@hamur/ui-dom/alphabet-index'
import type { AlphabetIndexView } from '@hamur/ui-dom/alphabet-index'
import { defineParts } from '../internals/primitive'
import type { Elements } from '../internals/primitive'
import { authorLabels } from '../internals/labels'
import { fallbackText } from '../internals/text'

const parts: Elements<typeof alphabetIndexPrimitive, typeof alphabetIndexTags> = defineParts(
  alphabetIndexPrimitive,
  alphabetIndexTags,
  {
    parts: {
      list: { options: authorLabels },
      bubble: fallbackText((view) => (view.state as AlphabetIndexView).bubble?.value ?? null),
    },
  },
)

/**
 * A strip of letters beside a list in sections: `<hamur-alphabet-index>` and its parts. An Item
 * wraps your `<button>`.
 */
export const AlphabetIndex = {
  Root: parts.Root,
  Section: parts.Section,
  List: parts.List,
  Item: parts.Item,
  Bubble: parts.Bubble,
}
