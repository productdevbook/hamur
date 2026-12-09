import { h, nextTick } from 'vue'
import type { VNode } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '../../vue/accordion'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

afterEach(unmountAll)

function example(props: { class?: string; defaultValue?: unknown[] } = {}) {
  return h(Accordion, { defaultValue: props.defaultValue }, () =>
    h(AccordionItem, { value: 'shipping' }, () => [
      h(AccordionTrigger, null, () => 'Shipping'),
      h(AccordionContent, { class: props.class }, () => 'Ships in two days.'),
    ]),
  )
}

const inItem = (child: VNode) =>
  h(Accordion, null, () => h(AccordionItem, { value: 'a' }, () => child))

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
      wrap: (child) => h(Accordion, null, () => child),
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
    await render(() => example())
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
    await render(() => example({ defaultValue: ['shipping'], class: 'mt-7' }))
    const content = slot('accordion-content')!
    expect(content.getAttribute('class')).toBe(styles.accordionContentClassName)
    expect(content.firstElementChild!.getAttribute('class')).toBe(
      cn(styles.accordionContentInnerClassName, 'mt-7'),
    )
  })

  it('opens the panel from its trigger, with aria-expanded and data-open', async () => {
    await render(() => example())
    const trigger = slot('accordion-trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(slot('accordion-content')).toBe(null)
    trigger.click()
    await nextTick()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(slot('accordion-item')!.hasAttribute('data-open')).toBe(true)
    const content = slot('accordion-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.textContent).toBe('Ships in two days.')
  })
})
