import { For, createSignal } from 'solid-js'
import { afterEach, describe, expect, it } from 'vitest'
import { buttonVariants } from '../../solid/button.tsx'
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
} from '../../solid/tags-input.tsx'
import * as styles from '../../styles/tags-input.ts'
import { cn } from '../../styles/utils.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

function Example(props: { initial?: string[] }) {
  const [value, setValue] = createSignal(props.initial ?? ['react', 'vue'])
  return (
    <TagsInput class="mt-7" value={value()} onValueChange={(next) => setValue(next)} editable>
      <TagsInputList aria-label="Topics">
        <For each={value()}>
          {(tag) => (
            <TagsInputTag value={tag} disabled={tag === 'vue'}>
              <TagsInputTagContent>
                <TagsInputTagText />
                <TagsInputTagEditInput />
                <TagsInputTagRemove />
              </TagsInputTagContent>
            </TagsInputTag>
          )}
        </For>
      </TagsInputList>
      <TagsInputInput placeholder="Add a topic" />
      <TagsInputClear aria-label="Remove all topics" />
    </TagsInput>
  )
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
    await render(() => <Example />)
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
    await render(() => <Example />)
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
    await interact(() => remove.click())
    expect(all('tags-input-tag-text').map((text) => text.textContent)).toEqual(['vue'])
  })

  it('adds a typed tag at a comma and edits a tag in place', async () => {
    await render(() => <Example initial={['react']} />)
    const input = slot('tags-input-input') as HTMLInputElement
    await interact(() => type(input, 'svelte,'))
    expect(all('tags-input-tag-text').map((text) => text.textContent)).toEqual(['react', 'svelte'])
    expect(input.value).toBe('')
    const [tag] = all('tags-input-tag')
    await interact(() => tag.focus())
    await interact(() => press(tag, 'Enter'))
    const edit = slot('tags-input-tag-edit-input')!
    expect(edit.getAttribute('class')).toBe(styles.tagsInputTagEditInputClassName)
    expect(all('tags-input-tag-content')[0].hasAttribute('data-editing')).toBe(true)
  })
})
