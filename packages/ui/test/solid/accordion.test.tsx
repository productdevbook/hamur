import type { JSX } from '@solidjs/web'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../../solid/accordion.tsx'
import * as styles from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { class?: string; defaultValue?: unknown[] }) {
  return (
    <Accordion defaultValue={props.defaultValue}>
      <AccordionItem value="shipping">
        <AccordionTrigger>Shipping</AccordionTrigger>
        <AccordionContent class={props.class}>Ships in two days.</AccordionContent>
      </AccordionItem>
    </Accordion>
  )
}

const inItem = (child: () => JSX.Element) => (
  <Accordion>
    <AccordionItem value="a">{child()}</AccordionItem>
  </Accordion>
)

describe('Accordion', () => {
  itRendersParts([
    {
      name: 'Accordion',
      Component: Accordion,
      slot: 'accordion',
      tag: 'div',
      className: styles.accordionClassName,
    },
    {
      name: 'AccordionItem',
      Component: AccordionItem,
      wrap: (child) => <Accordion>{child()}</Accordion>,
      slot: 'accordion-item',
      tag: 'div',
      className: styles.accordionItemClassName,
    },
    {
      name: 'AccordionTrigger',
      Component: AccordionTrigger,
      wrap: inItem,
      slot: 'accordion-trigger',
      tag: 'button',
      className: styles.accordionTriggerClassName,
    },
  ])

  it('renders the trigger in a header with both chevrons, hidden from assistive technology', async () => {
    await render(() => <Example />)
    const trigger = slot('accordion-trigger')!
    expect(trigger.parentElement!.tagName).toBe('H3')
    expect(trigger.parentElement!.getAttribute('class')).toBe(styles.accordionHeaderClassName)
    const icons = trigger.querySelectorAll('[data-slot="accordion-trigger-icon"]')
    expect([...icons].map((icon) => icon.getAttribute('class'))).toEqual([
      styles.accordionTriggerIconClassName,
      styles.accordionTriggerOpenIconClassName,
    ])
    expect([...icons].every((icon) => icon.getAttribute('aria-hidden') === 'true')).toBe(true)
    expect([...icons].every((icon) => icon.namespaceURI === 'http://www.w3.org/2000/svg')).toBe(
      true,
    )
  })

  it('gives class to the panel inner div and keeps the panel classes', async () => {
    await render(() => <Example defaultValue={['shipping']} class="mt-7" />)
    const content = slot('accordion-content')!
    expect(content.getAttribute('class')).toBe(styles.accordionContentClassName)
    expect(content.firstElementChild!.getAttribute('class')).toBe(
      cn(styles.accordionContentInnerClassName, 'mt-7'),
    )
  })

  it('opens the panel from its trigger, with aria-expanded and data-open', async () => {
    await render(() => <Example />)
    const trigger = slot('accordion-trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(slot('accordion-content')).toBe(null)
    await interact(() => trigger.click())
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(slot('accordion-item')!.hasAttribute('data-open')).toBe(true)
    const content = slot('accordion-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.textContent).toBe('Ships in two days.')
  })
})
