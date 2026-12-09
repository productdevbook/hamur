// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component, signal } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  TagGroup,
  TagGroupEmpty,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
} from '../../angular/tag-group/tag-group.ts'
import * as styles from '../../styles/tag-group.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

@Component({
  selector: 'tag-group-filters',
  imports: [TagGroup, TagGroupTag, TagGroupTagContent, TagGroupTagText],
  template: `
    <div uiTagGroup class="mt-7" aria-label="Filters" selectable multiple>
      <div uiTagGroupTag value="open">
        <div uiTagGroupTagContent><span uiTagGroupTagText>Open</span></div>
      </div>
      <div uiTagGroupTag value="closed" disabled>
        <div uiTagGroupTagContent><span uiTagGroupTagText>Closed</span></div>
      </div>
    </div>
  `,
})
class Filters {}

@Component({
  selector: 'tag-group-labels',
  imports: [
    TagGroup,
    TagGroupEmpty,
    TagGroupTag,
    TagGroupTagContent,
    TagGroupTagRemove,
    TagGroupTagText,
  ],
  template: `
    <div uiTagGroup aria-label="Labels" [onRemove]="remove">
      @for (label of labels(); track label) {
        <div uiTagGroupTag [value]="label">
          <div uiTagGroupTagContent>
            <span uiTagGroupTagText>{{ label }}</span>
            <button uiTagGroupTagRemove></button>
          </div>
        </div>
      }
      <div uiTagGroupEmpty>No labels</div>
    </div>
  `,
})
class Labels {
  readonly labels = signal(['bug'])
  readonly removed: unknown[][] = []
  readonly remove = (values: unknown[]) => {
    this.removed.push(values)
    this.labels.update((labels) => labels.filter((label) => !values.includes(label)))
  }
}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

async function settle() {
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

describe('TagGroup', () => {
  it('renders every part with its classes and roles', async () => {
    await render(Filters)
    await settle()
    expect(classes(slot('tag-group')!)).toEqual(classesOf(cn(styles.tagGroupClassName, 'mt-7')))
    expect(slot('tag-group')!.getAttribute('role')).toBe('grid')
    expect(slot('tag-group')!.getAttribute('aria-multiselectable')).toBe('true')
    const [first, disabled] = all('tag-group-tag')
    expect(classes(first)).toEqual(classesOf(styles.tagGroupTagClassName))
    expect(first.getAttribute('role')).toBe('row')
    expect(first.getAttribute('aria-selected')).toBe('false')
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    const [content] = all('tag-group-tag-content')
    expect(content.getAttribute('role')).toBe('gridcell')
    expect(classes(content)).toEqual(classesOf(styles.tagGroupTagContentClassName))
    expect(classes(all('tag-group-tag-text')[0])).toEqual(
      classesOf(styles.tagGroupTagTextClassName),
    )
  })

  it('shows a check on a selected tag', async () => {
    await render(Filters)
    await settle()
    const content = slot('tag-group-tag-content')!
    const check = content.firstElementChild!
    expect(check.tagName.toLowerCase()).toBe('svg')
    expect(classes(check)).toEqual(classesOf(styles.tagGroupTagCheckClassName))
    expect(check.getAttribute('aria-hidden')).toBe('true')
    expect(check.querySelector('path')!.getAttribute('d')).toBe('M20 6 9 17l-5-5')
    expect(content.hasAttribute('data-selected')).toBe(false)
    content.click()
    await settle()
    expect(slot('tag-group-tag')!.getAttribute('aria-selected')).toBe('true')
    expect(content.hasAttribute('data-selected')).toBe(true)
  })

  it('draws the remove buttons as 24 by 24 ghost icon buttons and the empty text', async () => {
    const { component } = await render(Labels)
    await settle()
    expect(slot('tag-group-empty')).toBeNull()
    const remove = slot('tag-group-tag-remove')!
    expect(classes(remove)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
          styles.tagGroupTagRemoveClassName,
        ),
      ),
    )
    expect(remove.classList).toContain('size-6')
    expect(remove.getAttribute('aria-label')).toBe('Remove')
    expect(remove.querySelectorAll('path')).toHaveLength(2)
    remove.click()
    await settle()
    expect(component.removed).toEqual([['bug']])
    expect(classes(slot('tag-group-empty')!)).toEqual(classesOf(styles.tagGroupEmptyClassName))
    expect(slot('tag-group-empty')!.textContent).toBe('No labels')
  })
})
