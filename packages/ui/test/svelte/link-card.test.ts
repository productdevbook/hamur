import { afterEach, describe } from 'vitest'
import { LinkCard, LinkCardLink } from '../../svelte/link-card'
import { linkCardClassName, linkCardLinkClassName } from '../../styles/link-card.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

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
      wrap: { Component: LinkCard },
      slot: 'link-card-link',
      tag: 'a',
      className: linkCardLinkClassName,
    },
  ])
})
