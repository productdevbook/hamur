import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/card.ts'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../svelte/card'
import { mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

describe('Card', () => {
  itRendersParts([
    { name: 'Card', Component: Card, slot: 'card', tag: 'div', className: styles.cardClassName },
    {
      name: 'CardHeader',
      Component: CardHeader,
      slot: 'card-header',
      tag: 'div',
      className: styles.cardHeaderClassName,
    },
    {
      name: 'CardTitle',
      Component: CardTitle,
      slot: 'card-title',
      tag: 'div',
      className: styles.cardTitleClassName,
    },
    {
      name: 'CardDescription',
      Component: CardDescription,
      slot: 'card-description',
      tag: 'div',
      className: styles.cardDescriptionClassName,
    },
    {
      name: 'CardAction',
      Component: CardAction,
      slot: 'card-action',
      tag: 'div',
      className: styles.cardActionClassName,
    },
    {
      name: 'CardContent',
      Component: CardContent,
      slot: 'card-content',
      tag: 'div',
      className: styles.cardContentClassName,
    },
    {
      name: 'CardFooter',
      Component: CardFooter,
      slot: 'card-footer',
      tag: 'div',
      className: styles.cardFooterClassName,
    },
  ])

  it('sets data-size to "default" unless size="sm" is given', async () => {
    await mount(Card)
    await mount(Card, { size: 'sm', 'data-testid': 'small' })
    expect(slot('card')!.getAttribute('data-size')).toBe('default')
    expect(document.querySelector('[data-testid="small"]')!.getAttribute('data-size')).toBe('sm')
    // The smaller spacing is keyed to that attribute in the shared string.
    expect(styles.cardClassName).toContain('data-[size=sm]:[--card-spacing:--spacing(4)]')
  })
})
