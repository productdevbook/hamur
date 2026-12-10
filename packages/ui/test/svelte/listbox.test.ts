import { afterEach, describe, expect, it } from 'vitest'
import * as styles from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'
import ListboxFixture from './fixtures/ListboxFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('Listbox', () => {
  it('renders every part with its classes and roles', async () => {
    await mount(ListboxFixture, { class: 'mt-7' })
    expect(slot('listbox')!.getAttribute('role')).toBe('listbox')
    expect(slot('listbox')!.getAttribute('class')).toBe(cn(styles.listboxClassName, 'mt-7'))
    const [group] = all('listbox-group')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('class')).toBe(styles.listboxGroupClassName)
    expect(slot('listbox-group-label')!.getAttribute('class')).toBe(
      styles.listboxGroupLabelClassName,
    )
    expect(slot('listbox-separator')!.getAttribute('role')).toBe('presentation')
    expect(slot('listbox-separator')!.getAttribute('class')).toBe(styles.listboxSeparatorClassName)
    const [apple] = all('listbox-item')
    expect(apple.getAttribute('role')).toBe('option')
    expect(apple.getAttribute('class')).toBe(styles.listboxItemClassName)
    expect(all('listbox-item-text')[0].getAttribute('class')).toBe(styles.listboxItemTextClassName)
  })

  it('shows the empty message while there are no items', async () => {
    await mount(ListboxFixture, { empty: true })
    expect(slot('listbox')!.hasAttribute('data-empty')).toBe(true)
    expect(slot('listbox-empty')!.getAttribute('class')).toBe(styles.listboxEmptyClassName)
    expect(slot('listbox-empty')!.textContent).toBe('No fruit')
  })

  it('draws the check in the indicator, a box in a multiple listbox', async () => {
    await mount(ListboxFixture, { multiple: true })
    const [apple, banana] = all('listbox-item-indicator')
    expect(apple.getAttribute('class')).toBe(styles.listboxItemIndicatorClassName)
    const check = apple.querySelector('svg')!
    expect(check.getAttribute('class')).toBe(styles.listboxItemIndicatorCheckClassName)
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(apple.hasAttribute('data-selected')).toBe(true)
    expect(banana.hasAttribute('data-selected')).toBe(false)
    expect(slot('listbox')!.hasAttribute('data-multiple')).toBe(true)
    await interact(() => all('listbox-item')[1].click())
    expect(banana.hasAttribute('data-selected')).toBe(true)
    expect(all('listbox-item')[1].getAttribute('aria-selected')).toBe('true')
    expect(apple.hasAttribute('data-selected')).toBe(true)
  })
})
