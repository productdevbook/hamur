import { afterEach, describe, expect, it } from 'vitest'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../../react/collapsible.tsx'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

describe('Collapsible', () => {
  it('renders its parts with their data-slots and className as given', async () => {
    await render(
      <Collapsible defaultOpen className="mt-7">
        <CollapsibleTrigger className="mt-7">Toggle</CollapsibleTrigger>
        <CollapsibleContent className="mt-7">Details</CollapsibleContent>
      </Collapsible>,
    )
    for (const [name, tag] of [
      ['collapsible', 'DIV'],
      ['collapsible-trigger', 'BUTTON'],
      ['collapsible-content', 'DIV'],
    ]) {
      expect(slot(name)!.tagName).toBe(tag)
      expect(slot(name)!.getAttribute('class')).toBe('mt-7')
    }
  })

  it('opens the panel from its trigger, with aria-expanded and data-open', async () => {
    await render(
      <Collapsible>
        <CollapsibleTrigger>Toggle</CollapsibleTrigger>
        <CollapsibleContent>Details</CollapsibleContent>
      </Collapsible>,
    )
    const trigger = slot('collapsible-trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(slot('collapsible-content')).toBe(null)
    await interact(() => trigger.click())
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(slot('collapsible')!.hasAttribute('data-open')).toBe(true)
    expect(slot('collapsible-content')!.hasAttribute('data-open')).toBe(true)
  })
})
