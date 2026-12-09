import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../svelte/button'
import * as styles from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'
import TagGroupFixture from './fixtures/TagGroupFixture.svelte'
import { interact, mount, unmountAll } from './mount.ts'
import { slot } from './parts.ts'

afterEach(unmountAll)

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

describe('TagGroup', () => {
  it('renders every part with its classes and roles', async () => {
    await mount(TagGroupFixture, {
      class: 'mt-7',
      tags: [
        { value: 'open', label: 'Open' },
        { value: 'closed', label: 'Closed', disabled: true },
      ],
    })
    expect(slot('tag-group')!.getAttribute('class')).toBe(cn(styles.tagGroupClassName, 'mt-7'))
    expect(slot('tag-group')!.getAttribute('role')).toBe('grid')
    expect(slot('tag-group')!.getAttribute('aria-multiselectable')).toBe('true')
    const [first, disabled] = all('tag-group-tag')
    expect(first.getAttribute('class')).toBe(styles.tagGroupTagClassName)
    expect(first.getAttribute('role')).toBe('row')
    expect(first.getAttribute('aria-selected')).toBe('false')
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    const [content] = all('tag-group-tag-content')
    expect(content.getAttribute('role')).toBe('gridcell')
    expect(content.getAttribute('class')).toBe(styles.tagGroupTagContentClassName)
    expect(all('tag-group-tag-text')[0].getAttribute('class')).toBe(styles.tagGroupTagTextClassName)
    expect(slot('tag-group-empty')).toBeNull()
  })

  it('shows a check on a selected tag', async () => {
    await mount(TagGroupFixture, { tags: [{ value: 'open', label: 'Open' }] })
    const content = slot('tag-group-tag-content')!
    const check = content.firstElementChild!
    expect(check.tagName.toLowerCase()).toBe('svg')
    expect(check.getAttribute('class')).toBe(styles.tagGroupTagCheckClassName)
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(content.hasAttribute('data-selected')).toBe(false)
    await interact(() => content.click())
    expect(slot('tag-group-tag')!.getAttribute('aria-selected')).toBe('true')
    expect(content.hasAttribute('data-selected')).toBe(true)
  })

  it('draws the remove buttons as 24 by 24 ghost icon buttons and the empty text', async () => {
    const removed: string[][] = []
    await mount(TagGroupFixture, {
      removable: true,
      tags: [{ value: 'bug', label: 'Bug' }],
      onRemove: (values: string[]) => removed.push(values),
    })
    const remove = slot('tag-group-tag-remove')!
    expect(remove.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.tagGroupTagRemoveClassName),
    )
    expect(remove.classList).toContain('size-6')
    expect(remove.getAttribute('aria-label')).toBe('Remove')
    expect(remove.querySelectorAll('path')).toHaveLength(2)
    await interact(() => remove.click())
    expect(removed).toEqual([['bug']])
    unmountAll()
    await mount(TagGroupFixture, { removable: true, tags: [] })
    expect(slot('tag-group-empty')!.getAttribute('class')).toBe(styles.tagGroupEmptyClassName)
    expect(slot('tag-group-empty')!.textContent).toBe('No labels')
  })
})
