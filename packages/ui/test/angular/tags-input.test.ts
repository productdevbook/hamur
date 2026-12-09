// The directives are compiled just in time (vitest.angular.config.mts), which needs the compiler.
import '@angular/compiler'
import { Component, signal } from '@angular/core'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../angular/button/button.ts'
import {
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
} from '../../angular/tags-input/tags-input.ts'
import * as styles from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'
import { classes, classesOf } from './classes.ts'
import { slot } from './parts.ts'
import { flush, render, unmountAll } from './render.ts'

afterEach(unmountAll)

const imports = [
  TagsInput,
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
]

const template = `
  <div uiTagsInput class="mt-7" [value]="tags()" (valueChange)="tags.set($event.value)" editable>
    <div uiTagsInputList aria-label="Topics">
      @for (tag of tags(); track tag) {
        <div uiTagsInputTag [value]="tag" [disabled]="tag === 'vue'">
          <div uiTagsInputTagContent>
            <span uiTagsInputTagText></span>
            <input uiTagsInputTagEditInput />
            <button uiTagsInputTagRemove></button>
          </div>
        </div>
      }
    </div>
    <input uiTagsInputInput placeholder="Add a topic" />
    <button uiTagsInputClear aria-label="Remove all topics"></button>
  </div>
`

@Component({ selector: 'tags-input-example', imports, template })
class Example {
  readonly tags = signal(['react', 'vue'])
}

@Component({ selector: 'tags-input-one-tag', imports, template })
class OneTag {
  readonly tags = signal(['react'])
}

const all = (name: string) => [...document.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`)]

function type(input: HTMLInputElement, value: string) {
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!
  setter.call(input, value)
  input.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertText' }))
}

function press(target: Element, key: string) {
  target.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
}

async function settle() {
  await flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  await flush()
}

describe('TagsInput', () => {
  it('renders every part with its classes and roles', async () => {
    await render(Example)
    await settle()
    expect(classes(slot('tags-input')!)).toEqual(classesOf(cn(styles.tagsInputClassName, 'mt-7')))
    expect(slot('tags-input-list')!.getAttribute('role')).toBe('grid')
    expect(classes(slot('tags-input-list')!)).toEqual(classesOf(styles.tagsInputListClassName))
    const [tag, disabled] = all('tags-input-tag')
    expect(tag.getAttribute('role')).toBe('row')
    expect(classes(tag)).toEqual(classesOf(styles.tagsInputTagClassName))
    expect(tag.getAttribute('aria-labelledby')).toBe(all('tags-input-tag-text')[0].id)
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    const [content, disabledContent] = all('tags-input-tag-content')
    expect(content.getAttribute('role')).toBe('gridcell')
    expect(classes(content)).toEqual(classesOf(styles.tagsInputTagContentClassName))
    expect(disabledContent.hasAttribute('data-disabled')).toBe(true)
    expect(classes(all('tags-input-tag-text')[0])).toEqual(
      classesOf(styles.tagsInputTagTextClassName),
    )
    expect(all('tags-input-tag-text')[0].textContent).toBe('react')
    expect(slot('tags-input-tag-edit-input')).toBeNull()
    expect(classes(slot('tags-input-input')!)).toEqual(classesOf(styles.tagsInputInputClassName))
    expect(slot('tags-input-input')!.getAttribute('type')).toBe('text')
    expect(classes(slot('tags-input-clear')!)).toEqual(
      classesOf(
        cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.tagsInputClearClassName),
      ),
    )
    expect(slot('tags-input-clear')!.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('draws each remove button as a 24 by 24 ghost icon button with an X', async () => {
    await render(Example)
    await settle()
    const [remove, disabled] = all('tags-input-tag-remove')
    expect(classes(remove)).toEqual(
      classesOf(
        cn(
          buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
          styles.tagsInputTagRemoveClassName,
        ),
      ),
    )
    expect(remove.classList).toContain('size-6')
    expect(remove.getAttribute('type')).toBe('button')
    expect(remove.getAttribute('aria-label')).toBe('Remove')
    expect([...remove.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual([
      'M18 6 6 18',
      'm6 6 12 12',
    ])
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    remove.click()
    await settle()
    expect(all('tags-input-tag-text').map((text) => text.textContent)).toEqual(['vue'])
  })

  it('adds a typed tag at a comma and edits a tag in place', async () => {
    await render(OneTag)
    await settle()
    const input = slot('tags-input-input') as HTMLInputElement
    type(input, 'svelte,')
    await settle()
    expect(all('tags-input-tag-text').map((text) => text.textContent)).toEqual(['react', 'svelte'])
    expect(input.value).toBe('')
    const [tag] = all('tags-input-tag')
    tag.focus()
    press(tag, 'Enter')
    await settle()
    const edit = slot('tags-input-tag-edit-input')!
    expect(classes(edit)).toEqual(classesOf(styles.tagsInputTagEditInputClassName))
    expect(all('tags-input-tag-content')[0].hasAttribute('data-editing')).toBe(true)
  })
})
