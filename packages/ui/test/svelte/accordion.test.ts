import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'
import { Accordion, AccordionItem, AccordionTrigger } from '../../svelte/accordion'
import AccordionFixture from './fixtures/AccordionFixture.svelte'
import InAccordionItem from './fixtures/InAccordionItem.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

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
      wrap: { Component: Accordion },
      slot: 'accordion-item',
      tag: 'div',
      className: styles.accordionItemClassName,
    },
    {
      name: 'AccordionTrigger',
      Component: AccordionTrigger,
      wrap: { Component: InAccordionItem },
      slot: 'accordion-trigger',
      tag: 'button',
      className: styles.accordionTriggerClassName,
    },
  ])

  it('renders the trigger in a header with both chevrons, hidden from assistive technology', async () => {
    await mount(AccordionFixture)
    const trigger = slot('accordion-trigger')!
    expect(trigger.parentElement!.tagName).toBe('H3')
    expect(trigger.parentElement!.getAttribute('class')).toBe(styles.accordionHeaderClassName)
    const icons = trigger.querySelectorAll('[data-slot="accordion-trigger-icon"]')
    expect([...icons].map((icon) => icon.getAttribute('class'))).toEqual([
      styles.accordionTriggerIconClassName,
      styles.accordionTriggerOpenIconClassName,
    ])
    expect([...icons].every((icon) => icon.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('gives class to the panel inner div and keeps the panel classes', async () => {
    await mount(AccordionFixture, { defaultValue: ['shipping'], class: 'mt-7' })
    const content = slot('accordion-content')!
    expect(content.getAttribute('class')).toBe(styles.accordionContentClassName)
    expect(content.firstElementChild!.getAttribute('class')).toBe(
      cn(styles.accordionContentInnerClassName, 'mt-7'),
    )
  })

  it('opens the panel from its trigger, with aria-expanded and data-open', async () => {
    await mount(AccordionFixture)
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
