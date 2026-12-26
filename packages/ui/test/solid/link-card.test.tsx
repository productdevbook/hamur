import { afterEach, describe } from 'vitest'
import { LinkCard, LinkCardLink } from '../../solid/link-card.tsx'
import { linkCardClassName, linkCardLinkClassName } from '../../styles/link-card.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('LinkCard', () => {
  itRendersParts([
    {
      name: 'LinkCard',
      Component: LinkCard,
      slot: 'link-card',
      tag: 'div',
      className: linkCardClassName,
    },
    {
      name: 'LinkCardLink',
      Component: LinkCardLink,
      wrap: (child) => <LinkCard>{child()}</LinkCard>,
      slot: 'link-card-link',
      tag: 'a',
      className: linkCardLinkClassName,
    },
  ])
})
