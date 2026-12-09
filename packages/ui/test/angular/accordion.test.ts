// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../../angular/accordion/accordion.ts'
import * as styles from '../../styles/accordion.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Accordion, AccordionItem, AccordionTrigger, AccordionContent]

const example = (attributes = '', contentAttributes = '') => `
  <div uiAccordion${attributes}>
    <div uiAccordionItem value="shipping">
      <h3 uiAccordionTrigger>Shipping</h3>
      <div uiAccordionContent${contentAttributes}>Ships in two days.</div>
    </div>
  </div>`

describe('Accordion', () => {
  itRendersParts([
    {
      name: 'Accordion',
      imports: parts,
      template: `<div uiAccordion class="mt-7"></div>`,
      slot: 'accordion',
      tag: 'div',
      className: styles.accordionClassName,
    },
    {
      name: 'AccordionItem',
      imports: parts,
      template: `<div uiAccordion><div uiAccordionItem value="a" class="mt-7"></div></div>`,
      slot: 'accordion-item',
      tag: 'div',
      className: styles.accordionItemClassName,
    },
    {
      name: 'AccordionTrigger',
      imports: parts,
      template: `<div uiAccordion><div uiAccordionItem value="a">
        <h3 uiAccordionTrigger class="mt-7">A</h3>
      </div></div>`,
      slot: 'accordion-trigger',
      tag: 'button',
      className: styles.accordionTriggerClassName,
    },
  ])

  it('renders the trigger in its header host with both chevrons, hidden from assistive technology', async () => {
    await renderTemplate(parts, example())
    const trigger = slot('accordion-trigger')!
    expect(trigger.parentElement!.tagName).toBe('H3')
    expect(classes(trigger.parentElement!)).toEqual(classesOf(styles.accordionHeaderClassName))
    expect(trigger.textContent!.trim()).toBe('Shipping')
    const icons = trigger.querySelectorAll('[data-slot="accordion-trigger-icon"]')
    expect([...icons].map((icon) => icon.getAttribute('class'))).toEqual([
      styles.accordionTriggerIconClassName,
      styles.accordionTriggerOpenIconClassName,
    ])
    expect([...icons].every((icon) => icon.getAttribute('aria-hidden') === 'true')).toBe(true)
  })

  it('gives class to the panel inner div and keeps the panel classes', async () => {
    await renderTemplate(parts, example(` [defaultValue]="['shipping']"`, ` [class]="'mt-7'"`))
    const content = slot('accordion-content')!
    expect(classes(content)).toEqual(classesOf(styles.accordionContentClassName))
    expect(classes(content.firstElementChild!)).toEqual(
      classesOf(cn(styles.accordionContentInnerClassName, 'mt-7')),
    )
  })

  it('opens the panel from its trigger, with aria-expanded and data-open', async () => {
    await renderTemplate(parts, example())
    const trigger = slot('accordion-trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(slot('accordion-content')).toBe(null)
    trigger.click()
    await flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(slot('accordion-item')!.hasAttribute('data-open')).toBe(true)
    const content = slot('accordion-content')!
    expect(content.hasAttribute('data-open')).toBe(true)
    expect(content.textContent!.trim()).toBe('Ships in two days.')
  })

  it('gives disabled to the Base UI trigger, which then does not open the panel', async () => {
    await renderTemplate(
      parts,
      `<div uiAccordion><div uiAccordionItem value="a">
        <h3 uiAccordionTrigger [disabled]="true">A</h3>
        <div uiAccordionContent>Panel</div>
      </div></div>`,
    )
    const trigger = slot('accordion-trigger')!
    expect(trigger.hasAttribute('data-disabled')).toBe(true)
    trigger.click()
    await flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(slot('accordion-content')).toBe(null)
  })
})
