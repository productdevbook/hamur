import { h, nextTick } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../vue/button'
import * as styles from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'
import {
  TagGroup,
  TagGroupEmpty,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
} from '../../vue/tag-group'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

async function settle() {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

const tag = (value: string, text: string, props: Record<string, unknown> = {}, remove = false) =>
  h(TagGroupTag, { value, ...props }, () =>
    h(TagGroupTagContent, null, () => [
      h(TagGroupTagText, null, () => text),
      remove ? h(TagGroupTagRemove) : null,
    ]),
  )

describe('TagGroup', () => {
  it('renders every part with its classes and roles', async () => {
    await render(() =>
      h(
        TagGroup,
        { class: 'mt-7', 'aria-label': 'Filters', selectable: true, multiple: true },
        () => [tag('open', 'Open'), tag('closed', 'Closed', { disabled: true })],
      ),
    )
    await settle()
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
    await render(() =>
      h(TagGroup, { 'aria-label': 'Filters', selectable: true, multiple: true }, () => [
        tag('open', 'Open'),
      ]),
    )
    await settle()
    const content = slot('tag-group-tag-content')!
    const check = content.firstElementChild!
    expect(check.tagName.toLowerCase()).toBe('svg')
    expect(check.getAttribute('class')).toBe(styles.tagGroupTagCheckClassName)
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(content.hasAttribute('data-selected')).toBe(false)
    content.click()
    await settle()
    expect(slot('tag-group-tag')!.getAttribute('aria-selected')).toBe('true')
    expect(content.hasAttribute('data-selected')).toBe(true)
  })

  it('draws the remove buttons as 24 by 24 ghost icon buttons and the empty text', async () => {
    const removed: unknown[][] = []
    await render(() =>
      h(
        TagGroup,
        { 'aria-label': 'Labels', onRemove: (values: unknown[]) => removed.push(values) },
        () => [tag('bug', 'Bug', {}, true)],
      ),
    )
    await settle()
    const remove = slot('tag-group-tag-remove')!
    expect(remove.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.tagGroupTagRemoveClassName),
    )
    expect(remove.classList).toContain('size-6')
    expect(remove.getAttribute('aria-label')).toBe('Remove')
    expect(remove.querySelectorAll('path')).toHaveLength(2)
    remove.click()
    await settle()
    expect(removed).toEqual([['bug']])
    unmountAll()
    await render(() =>
      h(TagGroup, { 'aria-label': 'Labels' }, () => [h(TagGroupEmpty, null, () => 'No labels')]),
    )
    await settle()
    expect(slot('tag-group-empty')!.getAttribute('class')).toBe(styles.tagGroupEmptyClassName)
    expect(slot('tag-group-empty')!.textContent).toBe('No labels')
  })
})
