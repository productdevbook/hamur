import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '../../vue/collapsible'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

describe('Collapsible', () => {
  it('renders its parts with their data-slots and class as given', async () => {
    await render(() =>
      h(Collapsible, { defaultOpen: true, class: 'mt-7' }, () => [
        h(CollapsibleTrigger, { class: 'mt-7' }, () => 'Toggle'),
        h(CollapsibleContent, { class: 'mt-7' }, () => 'Details'),
      ]),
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
    await render(() =>
      h(Collapsible, null, () => [
        h(CollapsibleTrigger, null, () => 'Toggle'),
        h(CollapsibleContent, null, () => 'Details'),
      ]),
    )
    const trigger = slot('collapsible-trigger')!
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(slot('collapsible-content')).toBe(null)
    trigger.click()
    await nextTick()
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(slot('collapsible')!.hasAttribute('data-open')).toBe(true)
    expect(slot('collapsible-content')!.hasAttribute('data-open')).toBe(true)
  })
})
