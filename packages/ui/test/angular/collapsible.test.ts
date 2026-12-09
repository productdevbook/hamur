// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { afterEach, describe, expect, it } from 'vitest'
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '../../angular/collapsible/collapsible.ts'
import { renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

const parts = [Collapsible, CollapsibleTrigger, CollapsibleContent]

describe('Collapsible', () => {
  it.each([
    { binding: 'static', attribute: `class="mt-7"` },
    { binding: 'bound', attribute: `[class]="'mt-7'"` },
  ])(
    'renders its parts with their data-slots and a $binding class as given',
    async ({ attribute }) => {
      await renderTemplate(
        parts,
        `<div uiCollapsible [defaultOpen]="true" ${attribute}>
          <button uiCollapsibleTrigger ${attribute}>Toggle</button>
          <div uiCollapsibleContent ${attribute}>Details</div>
        </div>`,
      )
      for (const [name, tag] of [
        ['collapsible', 'DIV'],
        ['collapsible-trigger', 'BUTTON'],
        ['collapsible-content', 'DIV'],
      ]) {
        expect(slot(name)!.tagName).toBe(tag)
        expect(slot(name)!.getAttribute('class')).toBe('mt-7')
      }
    },
  )

  it('opens the panel from its trigger, with aria-expanded and data-open', async () => {
    await renderTemplate(
      parts,
      `<div uiCollapsible>
        <button uiCollapsibleTrigger>Toggle</button>
        <div uiCollapsibleContent>Details</div>
      </div>`,
    )
    const trigger = slot('collapsible-trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(slot('collapsible-content')).toBe(null)
    trigger.click()
    await flush()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(slot('collapsible')!.hasAttribute('data-open')).toBe(true)
    expect(slot('collapsible-content')!.hasAttribute('data-open')).toBe(true)
  })
})
