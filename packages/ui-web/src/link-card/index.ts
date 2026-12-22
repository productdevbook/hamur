import { linkCardPrimitive, linkCardTags } from '@hamur/ui-dom/link-card'
import type { LinkCardApi } from '@hamur/ui-dom/link-card'
import { defineParts } from '../internals/primitive'

// The renderer's listener is at the document, after the ancestors' own: the Root takes the press on
// its element, so an ancestor hears one click.
const parts = defineParts(linkCardPrimitive, linkCardTags, {
  parts: {
    root: {
      bind(element, instance) {
        const press = (event: Event) =>
          (instance.api as unknown as LinkCardApi).press(event as MouseEvent, element)
        element.addEventListener('click', press)
        element.addEventListener('auxclick', press)
        return () => {
          element.removeEventListener('click', press)
          element.removeEventListener('auxclick', press)
        }
      },
    },
  },
})

/** A surface that follows its link: `<hamur-link-card>`, whose Link wraps your `<a>`. */
export const LinkCard = { Root: parts.Root, Link: parts.Link }
