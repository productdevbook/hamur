import { h, nextTick, ref } from 'vue'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../vue/button'
import * as styles from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'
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
} from '../../vue/tags-input'
import { unmountAll } from './mount.ts'
import { render, slot } from './parts.ts'

afterEach(unmountAll)

async function example(initial = ['react', 'vue']) {
  const value = ref(initial)
  await render(() =>
    h(
      TagsInput,
      {
        class: 'mt-7',
        value: value.value,
        'onUpdate:value': (next: string[]) => (value.value = next),
        editable: true,
      },
      () => [
        h(TagsInputList, { 'aria-label': 'Topics' }, () =>
          value.value.map((tag) =>
            h(TagsInputTag, { key: tag, value: tag, disabled: tag === 'vue' }, () =>
              h(TagsInputTagContent, null, () => [
                h(TagsInputTagText),
                h(TagsInputTagEditInput),
                h(TagsInputTagRemove),
              ]),
            ),
          ),
        ),
        h(TagsInputInput, { placeholder: 'Add a topic' }),
        h(TagsInputClear, { 'aria-label': 'Remove all topics' }),
      ],
    ),
  )
  await settle()
}

async function settle() {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 20))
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

describe('TagsInput', () => {
  it('renders every part with its classes and roles', async () => {
    await example()
    expect(slot('tags-input')!.getAttribute('class')).toBe(cn(styles.tagsInputClassName, 'mt-7'))
    expect(slot('tags-input-list')!.getAttribute('role')).toBe('grid')
    expect(slot('tags-input-list')!.getAttribute('class')).toBe(styles.tagsInputListClassName)
    const [tag, disabled] = all('tags-input-tag')
    expect(tag.getAttribute('role')).toBe('row')
    expect(tag.getAttribute('class')).toBe(styles.tagsInputTagClassName)
    expect(tag.getAttribute('aria-labelledby')).toBe(all('tags-input-tag-text')[0].id)
    expect(disabled.getAttribute('aria-disabled')).toBe('true')
    const [content, disabledContent] = all('tags-input-tag-content')
    expect(content.getAttribute('role')).toBe('gridcell')
    expect(content.getAttribute('class')).toBe(styles.tagsInputTagContentClassName)
    expect(disabledContent.hasAttribute('data-disabled')).toBe(true)
    expect(all('tags-input-tag-text')[0].getAttribute('class')).toBe(
      styles.tagsInputTagTextClassName,
    )
    expect(all('tags-input-tag-text')[0].textContent).toBe('react')
    expect(slot('tags-input-tag-edit-input')).toBeNull()
    expect(slot('tags-input-input')!.getAttribute('class')).toBe(styles.tagsInputInputClassName)
    expect(slot('tags-input-input')!.getAttribute('type')).toBe('text')
    expect(slot('tags-input-clear')!.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.tagsInputClearClassName),
    )
    expect(slot('tags-input-clear')!.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true')
  })

  it('draws each remove button as a 24 by 24 ghost icon button with an X', async () => {
    await example()
    const [remove, disabled] = all('tags-input-tag-remove')
    expect(remove.getAttribute('class')).toBe(
      cn(buttonVariants({ variant: 'ghost', size: 'icon-xs' }), styles.tagsInputTagRemoveClassName),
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
    await example(['react'])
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
    expect(edit.getAttribute('class')).toBe(styles.tagsInputTagEditInputClassName)
    expect(all('tags-input-tag-content')[0].hasAttribute('data-editing')).toBe(true)
  })
})
