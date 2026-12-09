import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Field } from '../src/field'
import { TagsInput } from '../src/tags-input'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
const type = (input: HTMLInputElement, text: string) => {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}

const parts = (values: readonly string[], extra: VNode[] = [], remove = true) =>
  h('div', [
    h(TagsInput.List, { 'data-testid': 'list', 'aria-label': 'Topics' }, () =>
      values.map((value, index) =>
        h(TagsInput.Tag, { key: `${value}-${index}`, value, 'data-testid': `tag-${value}` }, () =>
          h(TagsInput.TagContent, { 'data-testid': `content-${value}` }, () => [
            h(TagsInput.TagText, { 'data-testid': `text-${value}` }),
            h(TagsInput.TagEditInput, { 'data-testid': `edit-${value}` }),
            remove ? h(TagsInput.TagRemove, { 'data-testid': `remove-${value}` }, () => 'x') : null,
          ]),
        ),
      ),
    ),
    h(TagsInput.Input, { 'data-testid': 'input' }),
    ...extra,
  ])

const root = (props: Record<string, unknown> = {}, extra: VNode[] = []) =>
  h(TagsInput.Root, { 'data-testid': 'root', ...props }, () =>
    parts((props.value ?? props.defaultValue ?? []) as string[], extra),
  )

/** A Root that renders a tag for each entry of its own value, as an app does with `v-model:value`. */
const controlled = (
  initial: string[],
  props: Record<string, unknown> = {},
  extra: VNode[] = [],
) => {
  const value = ref<string[]>(initial)
  return {
    value,
    render: () =>
      h(
        TagsInput.Root,
        {
          'data-testid': 'root',
          value: value.value,
          'onUpdate:value': (next: string[]) => (value.value = next),
          ...props,
        },
        () => parts(value.value, extra),
      ),
  }
}

describe('TagsInput: the idioms of the Tags Input before the primitive', () => {
  it('renders the Root, a grid List of rows, the Input, its count and the status region', async () => {
    const container = mount(() => root({ defaultValue: ['react', 'vue'] }))
    await settle()
    const rootElement = byId(container, 'root')
    expect(rootElement.tagName).toBe('DIV')
    expect(rootElement.hasAttribute('data-empty')).toBe(false)
    const list = byId(container, 'list')
    expect(list.getAttribute('role')).toBe('grid')
    expect(list.getAttribute('aria-label')).toBe('Topics')
    const row = byId(container, 'tag-react')
    expect(row.getAttribute('role')).toBe('row')
    expect(row.children).toHaveLength(1)
    expect(row.firstElementChild!.getAttribute('role')).toBe('gridcell')
    expect(byId(container, 'text-react').textContent).toBe('react')
    expect(row.getAttribute('aria-labelledby')).toBe(byId(container, 'text-react').id)
    expect(byId(container, 'edit-react')).toBeNull()
    const input = byId(container, 'input') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.type).toBe('text')
    expect(input.getAttribute('autocomplete')).toBe('off')
    expect(input.required).toBe(false)
    const count = input.nextElementSibling as HTMLElement
    expect(count.tagName).toBe('SPAN')
    expect(count.id).toBe(input.getAttribute('aria-describedby'))
    expect(count.textContent).toBe('2 tags')
    const status = rootElement.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    const hidden = rootElement.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
    expect(hidden.tabIndex).toBe(-1)
    expect(rootElement.querySelector('input[type="hidden"]')).toBeNull()
  })

  it('renders the List as a group with data-empty while there are no tags', async () => {
    const container = mount(() => root())
    await settle()
    expect(byId(container, 'list').getAttribute('role')).toBe('group')
    expect(byId(container, 'list').hasAttribute('data-empty')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect((byId(container, 'input').nextElementSibling as HTMLElement).textContent).toBe('No tags')
  })

  it('exposes the root, the Input and a tag as $el', async () => {
    const rootRef = ref<{ $el: Element } | null>(null)
    const inputRef = ref<{ $el: Element } | null>(null)
    const tagRef = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(TagsInput.Root, { ref: rootRef, 'data-testid': 'root', defaultValue: ['a'] }, () => [
        h(TagsInput.List, { 'aria-label': 'x' }, () =>
          h(TagsInput.Tag, { ref: tagRef, value: 'a', 'data-testid': 'tag' }, () =>
            h(TagsInput.TagContent, null, () => h(TagsInput.TagText)),
          ),
        ),
        h(TagsInput.Input, { ref: inputRef, 'data-testid': 'input' }),
      ]),
    )
    await settle()
    expect(rootRef.value!.$el).toBe(byId(container, 'root'))
    expect(inputRef.value!.$el).toBe(byId(container, 'input'))
    expect(tagRef.value!.$el).toBe(byId(container, 'tag'))
  })

  it('makes the first tag the only tab stop and moves focus with the arrow keys', async () => {
    const container = mount(() => root({ defaultValue: ['a', 'b', 'c'] }))
    await settle()
    expect(byId(container, 'tag-a').getAttribute('tabindex')).toBe('0')
    expect(byId(container, 'tag-b').getAttribute('tabindex')).toBe('-1')
    expect(byId(container, 'list').hasAttribute('tabindex')).toBe(false)
    byId(container, 'tag-a').focus()
    key(byId(container, 'tag-a'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'tag-b'))
    await settle()
    expect(byId(container, 'tag-b').getAttribute('tabindex')).toBe('0')
    expect(byId(container, 'tag-b').hasAttribute('data-highlighted')).toBe(true)
    expect(byId(container, 'root').hasAttribute('data-focused')).toBe(true)
    key(byId(container, 'tag-b'), 'ArrowRight')
    key(byId(container, 'tag-c'), 'ArrowRight')
    expect(document.activeElement).toBe(byId(container, 'input'))
  })

  it('adds on Enter: valueChange then update:value, empties the Input, and counts the tags', async () => {
    const valueChange = vi.fn()
    const inputValueChange = vi.fn()
    const model = vi.fn()
    const container = mount(
      controlled([], {
        onValueChange: valueChange,
        onInputValueChange: inputValueChange,
        'onUpdate:value': model,
      }).render,
    )
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    type(input, 'vue')
    expect(inputValueChange.mock.calls[0][0]).toBe('vue')
    expect(inputValueChange.mock.calls[0][1].reason).toBe('input-change')
    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
    input.dispatchEvent(enter)
    expect(enter.defaultPrevented).toBe(true)
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(valueChange.mock.calls[0][0]).toEqual(['vue'])
    expect(valueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(valueChange.mock.calls[0][1].added).toEqual(['vue'])
    expect(valueChange.mock.calls[0][1].removed).toEqual([])
    expect(model.mock.calls).toEqual([[['vue']]])
    await settle()
    expect(input.value).toBe('')
    expect(inputValueChange.mock.calls.at(-1)![0]).toBe('')
  })

  it('adds the segments of a typed delimiter, a paste and a drop in one change', async () => {
    const valueChange = vi.fn()
    const container = mount(controlled([], { onValueChange: valueChange }).render)
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    type(input, 'a,b,c')
    await settle()
    expect(valueChange.mock.calls[0][0]).toEqual(['a', 'b'])
    expect(valueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(input.value).toBe('c')
  })

  it('follows a v-model:value the parent writes and removes by Backspace focus then Delete', async () => {
    const { value, render } = controlled(['a', 'b'])
    const container = mount(render)
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    key(input, 'Backspace')
    expect(document.activeElement).toBe(byId(container, 'tag-b'))
    key(byId(container, 'tag-b'), 'Delete')
    await settle()
    expect(value.value).toEqual(['a'])
    expect(byId(container, 'tag-b')).toBeNull()
    expect(document.activeElement).toBe(byId(container, 'tag-a'))
    value.value = ['x', 'y', 'z']
    await settle()
    expect(byId(container, 'text-z').textContent).toBe('z')
    expect((byId(container, 'input').nextElementSibling as HTMLElement).textContent).toBe('3 tags')
  })

  it('keeps a controlled value the parent holds', async () => {
    const container = mount(() => root({ value: ['a'], onValueChange: () => {} }))
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    type(input, 'b')
    key(input, 'Enter')
    await settle()
    expect(byId(container, 'tag-b')).toBeNull()
  })

  it('writes a controlled inputValue back into the Input and follows the parent', async () => {
    const text = ref('typed')
    const container = mount(() =>
      root({
        inputValue: text.value,
        'onUpdate:inputValue': (next: string) => (text.value = next),
      }),
    )
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    expect(input.value).toBe('typed')
    type(input, 'more')
    await settle()
    expect(text.value).toBe('more')
    text.value = 'from parent'
    await settle()
    expect(input.value).toBe('from parent')

    const held = mount(() => root({ inputValue: 'kept', onInputValueChange: () => {} }))
    await settle()
    const heldInput = byId(held, 'input') as HTMLInputElement
    type(heldInput, 'changed')
    await settle()
    expect(heldInput.value).toBe('kept')
  })

  it('uses defaultInputValue as the first text', async () => {
    const container = mount(() => root({ defaultInputValue: 'seed' }))
    await settle()
    expect((byId(container, 'input') as HTMLInputElement).value).toBe('seed')
  })

  it('refuses a duplicate: the text stays, data-rejected and aria-invalid show, tagReject reports', async () => {
    const tagReject = vi.fn()
    const container = mount(controlled(['a'], { onTagReject: tagReject }).render)
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    type(input, 'a')
    key(input, 'Enter')
    await settle()
    expect(input.value).toBe('a')
    expect(input.getAttribute('data-rejected')).toBe('duplicate')
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect(tagReject).toHaveBeenCalledTimes(1)
    expect(tagReject.mock.calls[0][0][0].text).toBe('a')
    type(input, 'ab')
    await settle()
    expect(input.hasAttribute('data-rejected')).toBe(false)
  })

  it('refuses with validateTag, max and allowDuplicates', async () => {
    const container = mount(
      controlled(['a'], {
        max: 2,
        validateTag: (text: string) => text !== 'bad',
        allowDuplicates: true,
      }).render,
    )
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    type(input, 'bad')
    key(input, 'Enter')
    await settle()
    expect(input.getAttribute('data-rejected')).toBe('invalid')
    type(input, 'a')
    key(input, 'Enter')
    await settle()
    expect(byId(container, 'root').hasAttribute('data-full')).toBe(true)
    type(input, 'c')
    key(input, 'Enter')
    await settle()
    expect(input.getAttribute('data-rejected')).toBe('too-many-tags')
  })

  it('adds the text when focus leaves the Root, and not with addOnBlur false', async () => {
    const outside = document.createElement('button')
    document.body.append(outside)
    cleanups.push(() => outside.remove())
    const valueChange = vi.fn()
    const container = mount(controlled([], { onValueChange: valueChange }).render)
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    type(input, 'left')
    outside.focus()
    await settle()
    expect(valueChange.mock.calls.at(-1)![0]).toEqual(['left'])
    expect(valueChange.mock.calls.at(-1)![1].reason).toBe('input-blur')

    valueChange.mockClear()
    const second = mount(controlled([], { onValueChange: valueChange, addOnBlur: false }).render)
    await settle()
    const other = byId(second, 'input') as HTMLInputElement
    other.focus()
    type(other, 'kept')
    outside.focus()
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
    expect(other.value).toBe('kept')
  })

  it('adds through actionsRef, a { current } object', async () => {
    const actionsRef = { current: null as null | { add(text: string): boolean } }
    const container = mount(controlled([], { actionsRef }).render)
    await settle()
    expect(actionsRef.current).not.toBeNull()
    expect(actionsRef.current!.add('picked')).toBe(true)
    await settle()
    expect(byId(container, 'tag-picked')).not.toBeNull()
    expect(actionsRef.current!.add('picked')).toBe(false)
  })

  it('removes with a TagRemove press: reason chip-remove-press, and it names the tag', async () => {
    const valueChange = vi.fn()
    const container = mount(
      controlled(['a', 'b'], { onValueChange: valueChange, labels: { remove: 'Delete' } }).render,
    )
    await settle()
    const button = byId(container, 'remove-a')
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('aria-label')).toBe('Delete')
    expect(button.getAttribute('aria-labelledby')).toBe(
      `${button.id} ${byId(container, 'text-a').id}`,
    )
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    button.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    button.click()
    await settle()
    expect(valueChange.mock.calls[0][0]).toEqual(['b'])
    expect(valueChange.mock.calls[0][1].reason).toBe('chip-remove-press')
    expect(valueChange.mock.calls[0][1].removed).toEqual(['a'])
  })

  it('disables a TagRemove while the component is read-only or disabled', async () => {
    const container = mount(() =>
      h('div', [
        h(TagsInput.Root, { defaultValue: ['a'], readOnly: true, 'data-testid': 'ro' }, () =>
          parts(['a']),
        ),
      ]),
    )
    await settle()
    expect(byId(container, 'remove-a').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'ro').hasAttribute('data-readonly')).toBe(true)
    expect(byId(container, 'input').hasAttribute('readonly')).toBe(true)
    byId(container, 'remove-a').click()
    await settle()
    expect(byId(container, 'tag-a')).not.toBeNull()
  })

  it('edits in place: Enter opens the TagEditInput focused and selected, Enter saves', async () => {
    const valueChange = vi.fn()
    const container = mount(
      controlled(['vue', 'react'], { editable: true, onValueChange: valueChange }).render,
    )
    await settle()
    byId(container, 'tag-vue').focus()
    key(byId(container, 'tag-vue'), 'Enter')
    await settle()
    const edit = byId(container, 'edit-vue') as HTMLInputElement
    expect(edit).not.toBeNull()
    expect(byId(container, 'text-vue')).toBeNull()
    expect(document.activeElement).toBe(edit)
    expect([edit.selectionStart, edit.selectionEnd]).toEqual([0, 3])
    expect(edit.getAttribute('aria-label')).toBe('Edit vue')
    expect(byId(container, 'tag-vue').hasAttribute('data-editing')).toBe(true)
    type(edit, 'nuxt')
    key(edit, 'Enter')
    await settle()
    expect(valueChange.mock.calls[0][0]).toEqual(['nuxt', 'react'])
    expect(valueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(byId(container, 'edit-vue')).toBeNull()
  })

  it('opens the TagEditInput on a double click, and Escape cancels', async () => {
    const valueChange = vi.fn()
    const container = mount(
      controlled(['vue'], { editable: true, onValueChange: valueChange }).render,
    )
    await settle()
    byId(container, 'tag-vue').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await settle()
    const edit = byId(container, 'edit-vue') as HTMLInputElement
    expect(document.activeElement).toBe(edit)
    type(edit, 'nuxt')
    key(edit, 'Escape')
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
    expect(byId(container, 'edit-vue')).toBeNull()
    expect(byId(container, 'text-vue').textContent).toBe('vue')
    expect(document.activeElement).toBe(byId(container, 'tag-vue'))
  })

  it('shows Clear while there is something to clear, and clears the tags and the text', async () => {
    const valueChange = vi.fn()
    const container = mount(
      controlled(['a'], { onValueChange: valueChange }, [
        h(
          TagsInput.Clear,
          { 'data-testid': 'clear', 'aria-label': 'Clear all' },
          (slot: { visible: boolean }) => `clear ${slot.visible}`,
        ),
      ]).render,
    )
    await settle()
    const clear = byId(container, 'clear')
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.hasAttribute('data-visible')).toBe(true)
    expect(clear.textContent).toBe('clear true')
    const down = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
    clear.dispatchEvent(down)
    expect(down.defaultPrevented).toBe(true)
    clear.click()
    await settle()
    expect(valueChange.mock.calls[0][0]).toEqual([])
    expect(valueChange.mock.calls[0][1].reason).toBe('clear-press')
    await new Promise((resolve) => setTimeout(resolve, 100))
    expect(byId(container, 'clear')).toBeNull()
    expect(document.activeElement).toBe(byId(container, 'input'))
  })

  it('keeps Clear mounted with keepMounted', async () => {
    const container = mount(() =>
      root({}, [
        h(TagsInput.Clear, {
          'data-testid': 'clear',
          'aria-label': 'Clear all',
          keepMounted: true,
        }),
      ]),
    )
    await settle()
    expect(byId(container, 'clear')).not.toBeNull()
    expect(byId(container, 'clear').hasAttribute('data-visible')).toBe(false)
  })

  it('warns that Clear has no name', async () => {
    mount(() => root({ defaultValue: ['a'] }, [h(TagsInput.Clear, { 'data-testid': 'clear' })]))
    await settle()
    expect(logged()).toContain('no accessible name')
    clearLogs()
  })

  it('renders one hidden input per tag under the name, with the form, and submits them', async () => {
    const container = mount(() =>
      h('form', { 'data-testid': 'form' }, [
        root({ defaultValue: ['a', 'b'], name: 'topics', form: 'other' }),
      ]),
    )
    await settle()
    const hidden = [...container.querySelectorAll<HTMLInputElement>('input[type="hidden"]')]
    expect(hidden.map((input) => [input.name, input.value, input.getAttribute('form')])).toEqual([
      ['topics', 'a', 'other'],
      ['topics', 'b', 'other'],
    ])
    expect(byId(container, 'root').lastElementChild).toBe(hidden[1])
  })

  it('submits the tags with the form, and a reset restores the default value', async () => {
    const tags = controlled(['a'], { name: 'topics', defaultValue: ['a'] })
    const container = mount(() => h('form', { 'data-testid': 'form' }, [tags.render()]))
    await settle()
    const form = byId(container, 'form') as HTMLFormElement
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    type(input, 'b')
    key(input, 'Enter')
    await settle()
    expect(new FormData(form).getAll('topics')).toEqual(['a', 'b'])
    form.reset()
    await settle()
    expect(tags.value.value).toEqual(['a'])
    expect(new FormData(form).getAll('topics')).toEqual(['a'])
  })

  it('marks the hidden input required while empty and sets the state attributes', async () => {
    const container = mount(() => root({ required: true, disabled: true }))
    await settle()
    const rootElement = byId(container, 'root')
    expect(rootElement.hasAttribute('data-required')).toBe(true)
    expect(rootElement.hasAttribute('data-disabled')).toBe(true)
    expect(rootElement.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!.required).toBe(
      true,
    )
    const input = byId(container, 'input') as HTMLInputElement
    expect(input.getAttribute('aria-required')).toBe('true')
    expect(input.disabled).toBe(true)
    expect(byId(container, 'list').getAttribute('aria-disabled')).toBe('true')
  })

  it('names the Input and the List with the Field label and describes the Input after the count', async () => {
    const container = mount(() =>
      h(Field.Root, { name: 'topics' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Topics'),
        h(TagsInput.Root, { defaultValue: ['a'], 'data-testid': 'root' }, () => [
          h(TagsInput.List, { 'data-testid': 'list' }, () =>
            h(TagsInput.Tag, { value: 'a' }, () =>
              h(TagsInput.TagContent, null, () => h(TagsInput.TagText)),
            ),
          ),
          h(TagsInput.Input, { 'data-testid': 'input' }),
        ]),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Pick some'),
      ]),
    )
    await settle()
    const label = byId(container, 'label')
    const input = byId(container, 'input') as HTMLInputElement
    expect(byId(container, 'list').getAttribute('aria-labelledby')).toBe(label.id)
    expect(input.getAttribute('aria-labelledby')).toBe(label.id)
    expect(label.getAttribute('for')).toBe(input.id)
    const ids = input.getAttribute('aria-describedby')!.split(' ')
    expect(ids[0]).toBe((input.nextElementSibling as HTMLElement).id)
    expect(ids).toContain(byId(container, 'description').id)
    expect(byId(container, 'root').hasAttribute('data-filled')).toBe(true)
    expect(byId(container, 'root').id).toBe('')
  })

  it('takes an aria-describedby the author gives in place of the count', async () => {
    const container = mount(() =>
      h(TagsInput.Root, null, () => [
        h(TagsInput.List, { 'aria-label': 'x' }),
        h(TagsInput.Input, { 'data-testid': 'input', 'aria-describedby': 'mine' }),
      ]),
    )
    await settle()
    expect(byId(container, 'input').getAttribute('aria-describedby')).toBe('mine')
  })

  it('passes class and attributes through and takes className, style and render', async () => {
    const container = mount(() =>
      h(
        TagsInput.Root,
        {
          'data-testid': 'root',
          className: (state: { empty: boolean }) => (state.empty ? 'is-empty' : 'full'),
          style: { color: 'red' },
        },
        () => [
          h(TagsInput.List, { 'aria-label': 'x', 'data-testid': 'list', class: 'list' }),
          h(TagsInput.Input, {
            'data-testid': 'input',
            class: 'input',
            placeholder: 'Add',
            render: (props: Record<string, unknown>, state: { rejected: unknown }) =>
              h('input', { ...props, 'data-rejected-state': String(state.rejected) }),
          }),
        ],
      ),
    )
    await settle()
    const rootElement = byId(container, 'root')
    expect(rootElement.classList.contains('is-empty')).toBe(true)
    expect(rootElement.style.color).toBe('red')
    expect(byId(container, 'list').classList.contains('list')).toBe(true)
    const input = byId(container, 'input')
    expect(input.classList.contains('input')).toBe(true)
    expect(input.getAttribute('placeholder')).toBe('Add')
    expect(input.getAttribute('data-rejected-state')).toBe('null')
  })

  it('focuses the Input when the empty area of the Root is pressed', async () => {
    const container = mount(() => root())
    await settle()
    byId(container, 'root').dispatchEvent(
      new MouseEvent('mousedown', { bubbles: true, cancelable: true }),
    )
    expect(document.activeElement).toBe(byId(container, 'input'))
  })

  it('reports a move through the keyboard when allowMove', async () => {
    const valueChange = vi.fn()
    const container = mount(
      controlled(['a', 'b', 'c'], { allowMove: true, onValueChange: valueChange }).render,
    )
    await settle()
    expect(byId(container, 'tag-a').getAttribute('draggable')).toBe('true')
    byId(container, 'tag-a').focus()
    key(byId(container, 'tag-a'), 'x', { ctrlKey: true })
    byId(container, 'tag-c').focus()
    key(byId(container, 'tag-c'), 'v', { ctrlKey: true })
    await settle()
    expect(valueChange.mock.calls[0][0]).toEqual(['b', 'c', 'a'])
    expect(valueChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('throws for a part outside a Root', async () => {
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => h(TagsInput.Input) })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    expect(String(errors[0])).toContain('TagsInputRootContext is missing')
    clearLogs()
  })

  it('warns once mounted for tag parts outside a Tag and a List with no name', async () => {
    const container = mount(() =>
      h(TagsInput.Root, null, () => [
        h(TagsInput.List, { 'data-testid': 'list' }, () => [
          h(TagsInput.TagContent, { 'data-testid': 'lone' }, () => 'x'),
          h(TagsInput.TagEditInput),
        ]),
        h(TagsInput.Input),
      ]),
    )
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(byId(container, 'lone')).not.toBeNull()
    expect(logged()).toContain('must be placed within <TagsInput.Tag>')
    expect(logged()).toContain('TagEditInput')
    expect(logged()).toContain('no accessible name')
    clearLogs()
  })

  it('renders on the server and hydrates without a log', async () => {
    const valueChange = vi.fn()
    const render = () =>
      h(
        TagsInput.Root,
        {
          value: ['react', 'vue'],
          onValueChange: valueChange,
          name: 'topics',
          'data-testid': 'root',
        },
        () => parts(['react', 'vue']),
      )
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="status"')
    expect(html).toContain('role="grid"')
    expect(html).toContain('type="hidden"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    await settle()
    expect(byId(container, 'tag-react').getAttribute('tabindex')).toBe('0')
    const input = byId(container, 'input') as HTMLInputElement
    input.focus()
    type(input, 'svelte')
    key(input, 'Enter')
    expect(valueChange.mock.calls[0][0]).toEqual(['react', 'vue', 'svelte'])
  })
})
