import { afterEach, describe } from 'vitest'
import { LinkCard, LinkCardLink } from '../../angular/link-card/link-card.ts'
import { linkCardClassName, linkCardLinkClassName } from '../../styles/link-card.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('LinkCard', () => {
  itRendersParts([
    {
      name: 'LinkCard',
      imports: [LinkCard],
      template: `<div uiLinkCard class="mt-7"></div>`,
      slot: 'link-card',
      tag: 'div',
      className: linkCardClassName,
    },
    {
      name: 'LinkCardLink',
      imports: [LinkCard, LinkCardLink],
      template: `<div uiLinkCard><a uiLinkCardLink class="mt-7"></a></div>`,
      slot: 'link-card-link',
      tag: 'a',
      className: linkCardLinkClassName,
    },
  ])
})
