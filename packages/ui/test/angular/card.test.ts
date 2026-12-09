import { afterEach, describe, expect, it } from 'vitest'
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from '../../angular/card/card.ts'
import * as styles from '../../styles/card.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Card', () => {
  itRendersParts([
    {
      name: 'Card',
      imports: [Card],
      template: `<div uiCard class="mt-7"></div>`,
      slot: 'card',
      tag: 'div',
      className: styles.cardClassName,
    },
    {
      name: 'CardHeader',
      imports: [CardHeader],
      template: `<div uiCardHeader class="mt-7"></div>`,
      slot: 'card-header',
      tag: 'div',
      className: styles.cardHeaderClassName,
    },
    {
      name: 'CardTitle',
      imports: [CardTitle],
      template: `<div uiCardTitle class="mt-7"></div>`,
      slot: 'card-title',
      tag: 'div',
      className: styles.cardTitleClassName,
    },
    {
      name: 'CardDescription',
      imports: [CardDescription],
      template: `<div uiCardDescription class="mt-7"></div>`,
      slot: 'card-description',
      tag: 'div',
      className: styles.cardDescriptionClassName,
    },
    {
      name: 'CardAction',
      imports: [CardAction],
      template: `<div uiCardAction class="mt-7"></div>`,
      slot: 'card-action',
      tag: 'div',
      className: styles.cardActionClassName,
    },
    {
      name: 'CardContent',
      imports: [CardContent],
      template: `<div uiCardContent class="mt-7"></div>`,
      slot: 'card-content',
      tag: 'div',
      className: styles.cardContentClassName,
    },
    {
      name: 'CardFooter',
      imports: [CardFooter],
      template: `<div uiCardFooter class="mt-7"></div>`,
      slot: 'card-footer',
      tag: 'div',
      className: styles.cardFooterClassName,
    },
  ])

  it('sets data-size to "default" unless size="sm" is given', async () => {
    await renderTemplate(
      [Card],
      `<div uiCard></div><div uiCard size="sm" data-testid="small"></div>`,
    )
    expect(slot('card')!.getAttribute('data-size')).toBe('default')
    expect(document.querySelector('[data-testid="small"]')!.getAttribute('data-size')).toBe('sm')
    // The smaller spacing is keyed to that attribute in the shared string.
    expect(styles.cardClassName).toContain('data-[size=sm]:[--card-spacing:--spacing(4)]')
  })
})
