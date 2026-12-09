import { afterEach, describe, expect, it } from 'vitest'
import CollapsibleFixture from './fixtures/CollapsibleFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

describe('Collapsible', () => {
  it('renders its parts with their data-slots and class as given', async () => {
    await mount(CollapsibleFixture, { defaultOpen: true, class: 'mt-7' })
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
    await mount(CollapsibleFixture)
    const trigger = slot('collapsible-trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(slot('collapsible-content')).toBe(null)
    await interact(() => trigger.click())
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(slot('collapsible')!.hasAttribute('data-open')).toBe(true)
    expect(slot('collapsible-content')!.hasAttribute('data-open')).toBe(true)
  })
})
