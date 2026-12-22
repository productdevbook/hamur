import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Editable } from '../src/editable'
import { Field } from '../src/field'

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
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const type = (input: HTMLInputElement, text: string) => {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )

const editable = (props: Record<string, unknown> = {}, parts: VNode[] = []) =>
  h(Editable.Root, { 'data-testid': 'root', defaultValue: 'Jane Doe', ...props }, () => [
    h(Editable.Preview, { 'data-testid': 'preview' }),
    h(Editable.Input, { 'data-testid': 'input', 'aria-label': 'Name' }),
    ...parts,
  ])

const triggers = () => [
  h(Editable.EditTrigger, { 'data-testid': 'edit' }, () => 'Edit'),
  h(Editable.SubmitTrigger, { 'data-testid': 'submit' }, () => 'Save'),
  h(Editable.CancelTrigger, { 'data-testid': 'cancel' }, () => 'Cancel'),
]

describe('Editable: the idioms of the Editable before the primitive', () => {
  it('renders the root, the Preview as a button, the hidden inputs last and the status region after', async () => {
    const container = mount(() => editable({ name: 'displayName' }))
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('data-editing')).toBe(false)
    const preview = byId(container, 'preview')
    expect(preview.tagName).toBe('SPAN')
    expect(preview.textContent).toBe('Jane Doe')
    expect(preview.getAttribute('role')).toBe('button')
    expect(preview.getAttribute('tabindex')).toBe('0')
    expect(byId(container, 'input')).toBeNull()
    const hidden = root.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
    expect(hidden.tabIndex).toBe(-1)
    expect(hidden.value).toBe('Jane Doe')
    const named = root.lastElementChild as HTMLInputElement
    expect(named.type).toBe('hidden')
    expect(named.name).toBe('displayName')
    expect(named.value).toBe('Jane Doe')
    const status = root.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('shows the placeholder while empty, and the default slot in place of the text', async () => {
    const container = mount(() => [
      h(Editable.Root, { defaultValue: '', placeholder: 'Add a name' }, () => [
        h(Editable.Preview, { 'data-testid': 'empty' }),
      ]),
      h(Editable.Root, { defaultValue: 'x' }, () => [
        h(Editable.Preview, { 'data-testid': 'custom' }, () => 'Custom text'),
      ]),
    ])
    await settle()
    expect(byId(container, 'empty').textContent).toBe('Add a name')
    expect(byId(container, 'empty').hasAttribute('data-empty')).toBe(true)
    expect(byId(container, 'custom').textContent).toBe('Custom text')
  })

  it('exposes the root element as $el', async () => {
    const root = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(Editable.Root, { ref: root, 'data-testid': 'root', defaultValue: 'a' }, () => [
        h(Editable.Preview),
      ]),
    )
    await settle()
    expect(root.value!.$el).toBe(byId(container, 'root'))
  })

  it('starts an edit in the press: the Input is rendered and focused with its text selected', async () => {
    const editingChange = vi.fn()
    const inputValueChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      editable({
        onEditingChange: editingChange,
        onInputValueChange: inputValueChange,
        'onUpdate:editing': model,
      }),
    )
    await settle()
    byId(container, 'preview').click()
    const input = byId(container, 'input') as HTMLInputElement
    expect(input).not.toBeNull()
    expect(byId(container, 'preview')).toBeNull()
    expect(document.activeElement).toBe(input)
    expect(input.value).toBe('Jane Doe')
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 8])
    expect(byId(container, 'root').hasAttribute('data-editing')).toBe(true)
    expect(editingChange).toHaveBeenCalledTimes(1)
    expect(editingChange.mock.calls[0][0]).toBe(true)
    expect(editingChange.mock.calls[0][1].reason).toBe('trigger-press')
    expect(model.mock.calls).toEqual([[true]])
    expect(inputValueChange.mock.calls[0][0]).toBe('Jane Doe')
    expect(inputValueChange.mock.calls[0][1].reason).toBe('none')
  })

  it('puts the caret at the end with selectOnFocus off', async () => {
    const container = mount(() => editable({ selectOnFocus: false }))
    await settle()
    byId(container, 'preview').click()
    const input = byId(container, 'input') as HTMLInputElement
    expect([input.selectionStart, input.selectionEnd]).toEqual([8, 8])
  })

  it('commits on Enter, reports valueChange and update:value, and returns focus to the Preview', async () => {
    const valueChange = vi.fn()
    const inputValueChange = vi.fn()
    const model = vi.fn()
    const inputModel = vi.fn()
    const container = mount(() =>
      editable({
        onValueChange: valueChange,
        onInputValueChange: inputValueChange,
        'onUpdate:value': model,
        'onUpdate:inputValue': inputModel,
      }),
    )
    await settle()
    byId(container, 'preview').click()
    type(byId(container, 'input') as HTMLInputElement, 'John')
    expect(inputValueChange.mock.calls.at(-1)![0]).toBe('John')
    expect(inputValueChange.mock.calls.at(-1)![1].reason).toBe('input-change')
    expect(inputModel).toHaveBeenLastCalledWith('John')
    key(byId(container, 'input'), 'Enter')
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(valueChange.mock.calls[0][0]).toBe('John')
    expect(valueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(model.mock.calls).toEqual([['John']])
    const preview = byId(container, 'preview')
    expect(byId(container, 'input')).toBeNull()
    expect(preview.textContent).toBe('John')
    expect(document.activeElement).toBe(preview)
  })

  it('cancels on Escape: the value stays and focus returns to the Preview', async () => {
    const valueChange = vi.fn()
    const editingChange = vi.fn()
    const container = mount(() =>
      editable({ onValueChange: valueChange, onEditingChange: editingChange }),
    )
    await settle()
    byId(container, 'preview').click()
    type(byId(container, 'input') as HTMLInputElement, 'John')
    key(byId(container, 'input'), 'Escape')
    expect(valueChange).not.toHaveBeenCalled()
    expect(editingChange.mock.calls.at(-1)![0]).toBe(false)
    expect(editingChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
    const preview = byId(container, 'preview')
    expect(preview.textContent).toBe('Jane Doe')
    expect(document.activeElement).toBe(preview)
  })

  it('commits when focus leaves with submitMode both, and not with enter', async () => {
    const valueChange = vi.fn()
    const outside = document.createElement('button')
    document.body.append(outside)
    cleanups.push(() => outside.remove())
    const mode = ref<string>('both')
    const container = mount(() => editable({ submitMode: mode.value, onValueChange: valueChange }))
    await settle()
    byId(container, 'preview').click()
    type(byId(container, 'input') as HTMLInputElement, 'Blur')
    outside.focus()
    await settle()
    expect(valueChange.mock.calls.at(-1)![0]).toBe('Blur')
    expect(valueChange.mock.calls.at(-1)![1].reason).toBe('input-blur')
    expect(byId(container, 'preview').textContent).toBe('Blur')

    valueChange.mockClear()
    mode.value = 'enter'
    await settle()
    byId(container, 'preview').click()
    type(byId(container, 'input') as HTMLInputElement, 'Kept')
    outside.focus()
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
  })

  it('stays put when value is controlled and the parent keeps it, and follows the parent', async () => {
    const value = ref('Jane')
    const valueChange = vi.fn()
    const container = mount(() => editable({ value: value.value, onValueChange: valueChange }))
    await settle()
    byId(container, 'preview').click()
    type(byId(container, 'input') as HTMLInputElement, 'John')
    key(byId(container, 'input'), 'Enter')
    expect(valueChange.mock.calls[0][0]).toBe('John')
    await settle()
    expect(byId(container, 'preview').textContent).toBe('Jane')
    value.value = 'Joan'
    await settle()
    expect(byId(container, 'preview').textContent).toBe('Joan')
  })

  it('follows a v-model:value the parent writes', async () => {
    const value = ref('Jane')
    const container = mount(() =>
      editable({ value: value.value, 'onUpdate:value': (next: string) => (value.value = next) }),
    )
    await settle()
    byId(container, 'preview').click()
    type(byId(container, 'input') as HTMLInputElement, 'John')
    key(byId(container, 'input'), 'Enter')
    await settle()
    expect(value.value).toBe('John')
    expect(byId(container, 'preview').textContent).toBe('John')
  })

  it('refuses a commit the handler cancels: the edit stays open and the Input is invalid', async () => {
    const container = mount(() =>
      editable({
        onValueChange: (_: string, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await settle()
    byId(container, 'preview').click()
    type(byId(container, 'input') as HTMLInputElement, 'John')
    key(byId(container, 'input'), 'Enter')
    await settle()
    const input = byId(container, 'input')
    expect(input).not.toBeNull()
    expect(input.getAttribute('aria-invalid')).toBe('true')
    expect((container.querySelector('[role="status"]') as HTMLElement).textContent).not.toBe('')
  })

  it('renders the Input in the press when editing is controlled and the parent follows', async () => {
    const editing = ref(false)
    const container = mount(() =>
      editable({
        editing: editing.value,
        'onUpdate:editing': (next: boolean) => (editing.value = next),
      }),
    )
    await settle()
    byId(container, 'preview').click()
    const input = byId(container, 'input')
    expect(input).not.toBeNull()
    expect(document.activeElement).toBe(input)
    key(input, 'Escape')
    expect(editing.value).toBe(false)
    expect(byId(container, 'input')).toBeNull()
  })

  it('keeps the Preview when a controlled editing is not turned on', async () => {
    const editingChange = vi.fn()
    const container = mount(() => editable({ editing: false, onEditingChange: editingChange }))
    await settle()
    byId(container, 'preview').click()
    await settle()
    expect(editingChange).toHaveBeenCalledTimes(1)
    expect(byId(container, 'input')).toBeNull()
    expect(byId(container, 'preview')).not.toBeNull()
  })

  it('writes a canceled or controlled inputValue back into the Input', async () => {
    const draft = ref('Jane Doe')
    const container = mount(() =>
      editable({ inputValue: draft.value, 'onUpdate:inputValue': () => {} }),
    )
    await settle()
    byId(container, 'preview').click()
    const input = byId(container, 'input') as HTMLInputElement
    type(input, 'typed')
    await settle()
    expect(input.value).toBe('Jane Doe')
    draft.value = 'from parent'
    await settle()
    expect(input.value).toBe('from parent')
  })

  it('starts, commits and cancels through actionsRef, a { current } object', async () => {
    const actionsRef = {
      current: null as null | { edit(): boolean; submit(): boolean; cancel(): boolean },
    }
    const container = mount(() => editable({ actionsRef }))
    await settle()
    expect(actionsRef.current).not.toBeNull()
    expect(actionsRef.current!.edit()).toBe(true)
    const input = byId(container, 'input') as HTMLInputElement
    expect(document.activeElement).toBe(input)
    type(input, 'Via actions')
    expect(actionsRef.current!.submit()).toBe(true)
    expect(byId(container, 'preview').textContent).toBe('Via actions')
    expect(actionsRef.current!.edit()).toBe(true)
    expect(actionsRef.current!.cancel()).toBe(true)
    expect(byId(container, 'preview').textContent).toBe('Via actions')
  })

  it('moves focus to finalFocus: a Vue ref, a function, an object, or nowhere', async () => {
    const target = document.createElement('button')
    document.body.append(target)
    cleanups.push(() => target.remove())
    const forms: [string, () => unknown][] = [
      ['ref', () => ref(target)],
      ['function', () => () => target],
      ['object', () => ({ current: target })],
    ]
    for (const [, make] of forms) {
      const container = mount(() => editable({ finalFocus: make() }))
      await settle()
      byId(container, 'preview').click()
      key(byId(container, 'input'), 'Enter')
      expect(document.activeElement).toBe(target)
    }
    const container = mount(() => editable({ finalFocus: false }))
    await settle()
    byId(container, 'preview').click()
    key(byId(container, 'input'), 'Enter')
    expect(document.activeElement).not.toBe(byId(container, 'preview'))
  })

  it('starts from a double click or from focus per activationMode, and from nothing with none', async () => {
    const dbl = mount(() => editable({ activationMode: 'dblclick' }))
    await settle()
    byId(dbl, 'preview').dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
    expect(byId(dbl, 'input')).toBeNull()
    byId(dbl, 'preview').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    expect(byId(dbl, 'input')).not.toBeNull()

    const focus = mount(() => editable({ activationMode: 'focus' }))
    await settle()
    byId(focus, 'preview').focus()
    await settle()
    expect(byId(focus, 'input')).not.toBeNull()

    const none = mount(() => editable({ activationMode: 'none', actionsRef: { current: null } }))
    await settle()
    const preview = byId(none, 'preview')
    expect(preview.hasAttribute('role')).toBe(false)
    expect(preview.hasAttribute('tabindex')).toBe(false)
    preview.click()
    expect(byId(none, 'input')).toBeNull()
  })

  it('does not start an edit when disabled or read-only, and marks the Preview', async () => {
    const disabled = mount(() => editable({ disabled: true }))
    await settle()
    byId(disabled, 'preview').click()
    expect(byId(disabled, 'input')).toBeNull()
    expect(byId(disabled, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(byId(disabled, 'preview').getAttribute('aria-disabled')).toBe('true')

    const readOnly = mount(() => editable({ readOnly: true }))
    await settle()
    byId(readOnly, 'preview').click()
    expect(byId(readOnly, 'input')).toBeNull()
    expect(byId(readOnly, 'root').hasAttribute('data-readonly')).toBe(true)
    expect(byId(readOnly, 'preview').getAttribute('aria-disabled')).toBe('true')
    expect(byId(readOnly, 'preview').getAttribute('tabindex')).toBe('0')
  })

  it('renders the triggers: Edit while not editing, Save and Cancel while editing, named by labels', async () => {
    const container = mount(() => editable({ labels: { edit: 'Rename' } }, triggers()))
    await settle()
    const edit = byId(container, 'edit')
    expect(edit.tagName).toBe('BUTTON')
    expect(edit.getAttribute('aria-label')).toBe('Rename')
    expect(byId(container, 'submit')).toBeNull()
    expect(byId(container, 'preview').getAttribute('tabindex')).toBe('-1')
    edit.click()
    expect(byId(container, 'edit')).toBeNull()
    expect(byId(container, 'submit').getAttribute('aria-label')).toBe('Save')
    expect(byId(container, 'cancel').getAttribute('aria-label')).toBe('Cancel')
    expect(document.activeElement).toBe(byId(container, 'input'))
    type(byId(container, 'input') as HTMLInputElement, 'Saved')
    byId(container, 'submit').click()
    expect(byId(container, 'preview').textContent).toBe('Saved')
    expect(document.activeElement).toBe(byId(container, 'edit'))
    byId(container, 'edit').click()
    byId(container, 'cancel').click()
    expect(byId(container, 'preview').textContent).toBe('Saved')
  })

  it('names the triggers and the Preview with the Field label and describes the Preview', async () => {
    const container = mount(() =>
      h(Field.Root, { name: 'display' }, () => [
        h(Field.Label, { 'data-testid': 'label' }, () => 'Display name'),
        editable({}, triggers()),
        h(Field.Description, { 'data-testid': 'description' }, () => 'Shown to others'),
      ]),
    )
    await settle()
    const label = byId(container, 'label')
    const description = byId(container, 'description')
    const preview = byId(container, 'preview')
    expect(preview.getAttribute('aria-labelledby')).toContain(label.id)
    expect(preview.getAttribute('aria-describedby')).toContain(description.id)
    expect(byId(container, 'edit').getAttribute('aria-labelledby')).toContain(label.id)
    expect(container.querySelector<HTMLInputElement>('input[type="hidden"]')!.name).toBe('display')
    byId(container, 'edit').click()
    expect(byId(container, 'submit').getAttribute('aria-labelledby')).toContain(label.id)
    expect(byId(container, 'input').getAttribute('aria-describedby')).toContain(description.id)
  })

  it('submits the committed value with a form and returns to it on reset', async () => {
    const container = mount(() =>
      h('form', { 'data-testid': 'form' }, [editable({ name: 'displayName' })]),
    )
    await settle()
    const form = byId(container, 'form') as HTMLFormElement
    byId(container, 'preview').click()
    type(byId(container, 'input') as HTMLInputElement, 'Changed')
    key(byId(container, 'input'), 'Enter')
    await settle()
    expect(new FormData(form).get('displayName')).toBe('Changed')
    form.reset()
    await new Promise((resolve) => setTimeout(resolve, 0))
    await settle()
    expect(byId(container, 'preview').textContent).toBe('Jane Doe')
    expect(new FormData(form).get('displayName')).toBe('Jane Doe')
  })

  it('renders a multiline Input from a textarea render prop, committed with Ctrl+Enter', async () => {
    const container = mount(() =>
      h(Editable.Root, { defaultValue: 'a\nb' }, () => [
        h(Editable.Preview, { 'data-testid': 'preview' }),
        h(Editable.Input, { 'data-testid': 'input', 'aria-label': 'Name', render: h('textarea') }),
      ]),
    )
    await settle()
    byId(container, 'preview').click()
    const input = byId(container, 'input') as unknown as HTMLTextAreaElement
    expect(input.tagName).toBe('TEXTAREA')
    expect(input.hasAttribute('type')).toBe(false)
    expect(input.value).toBe('a\nb')
    key(input, 'Enter')
    expect(byId(container, 'input')).not.toBeNull()
    type(input as never, 'c\nd')
    key(input, 'Enter', { ctrlKey: true })
    expect(byId(container, 'preview').textContent).toBe('c\nd')
  })

  it('passes class and attributes through, and takes a render function and the state attributes', async () => {
    const container = mount(() =>
      h(
        Editable.Root,
        { defaultValue: 'x', required: true, autoResize: true, class: 'root' },
        () => [
          h(Editable.Preview, {
            'data-testid': 'preview',
            class: 'preview',
            render: (props: Record<string, unknown>, state: { editing: boolean }) =>
              h('strong', { ...props, 'data-state': String(state.editing) }),
          }),
          h(Editable.Input, {
            'data-testid': 'input',
            'aria-label': 'Name',
            class: 'input',
            placeholder: 'Own',
          }),
        ],
      ),
    )
    await settle()
    const root = container.firstElementChild as HTMLElement
    expect(root.classList.contains('root')).toBe(true)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(root.hasAttribute('data-autoresize')).toBe(true)
    const preview = byId(container, 'preview')
    expect(preview.tagName).toBe('STRONG')
    expect(preview.getAttribute('data-state')).toBe('false')
    expect(preview.classList.contains('preview')).toBe(true)
    preview.click()
    const input = byId(container, 'input')
    expect(input.classList.contains('input')).toBe(true)
    expect(input.getAttribute('placeholder')).toBe('Own')
    expect(input.getAttribute('aria-required')).toBe('true')
  })

  it('throws for a Preview or an Input outside a Root, and disables a trigger there with a warning', async () => {
    const errors: unknown[] = []
    const container = document.createElement('div')
    document.body.append(container)
    const app = createApp({ render: () => h(Editable.Preview) })
    app.config.errorHandler = (error) => void errors.push(error)
    app.mount(container)
    cleanups.push(() => (app.unmount(), container.remove()))
    expect(String(errors[0])).toContain('EditableRootContext is missing')

    const standalone = mount(() => h(Editable.EditTrigger, { 'data-testid': 'lone' }, () => 'Edit'))
    await settle()
    const lone = byId(standalone, 'lone') as HTMLButtonElement
    expect(lone.disabled || lone.hasAttribute('data-disabled')).toBe(true)
    await new Promise((resolve) => setTimeout(resolve, 20))
    expect(logs.flatMap((log) => log.mock.calls).join(' ')).toContain('EditTrigger')
    for (const log of logs) log.mockClear()
  })

  it('warns that the Input takes no value, defaultValue or name', async () => {
    const container = mount(() =>
      h(Editable.Root, { defaultValue: 'x' }, () => [
        h(Editable.Preview, { 'data-testid': 'preview' }),
        h(Editable.Input, { 'data-testid': 'input', 'aria-label': 'Name', value: 'a', name: 'b' }),
      ]),
    )
    await settle()
    byId(container, 'preview').click()
    await settle()
    const input = byId(container, 'input') as HTMLInputElement
    expect(input.getAttribute('name')).toBeNull()
    expect(input.value).toBe('x')
    expect(logs.flatMap((log) => log.mock.calls).length).toBeGreaterThan(0)
    for (const log of logs) log.mockClear()
  })

  it('renders on the server with and without the Input, and hydrates without a log', async () => {
    for (const defaultEditing of [false, true]) {
      const render = () =>
        h('div', [
          h(
            Editable.Root,
            { defaultValue: 'Jane Doe', defaultEditing, name: 'n', 'data-testid': 'root' },
            () => [
              h(Editable.Preview, { 'data-testid': 'preview' }),
              h(Editable.Input, { 'data-testid': 'input', 'aria-label': 'Name' }),
              ...triggers(),
            ],
          ),
        ])
      const html = await renderToString(createSSRApp({ render }))
      expect(html).toContain('role="status"')
      expect(html.includes('data-testid="input"')).toBe(defaultEditing)
      const container = document.createElement('div')
      container.innerHTML = html
      document.body.append(container)
      const app = createSSRApp({ render })
      app.mount(container)
      cleanups.push(() => (app.unmount(), container.remove()))
      await settle()
      if (defaultEditing) {
        expect(byId(container, 'input')).not.toBeNull()
        byId(container, 'cancel').click()
      } else {
        byId(container, 'preview').click()
      }
      expect(byId(container, defaultEditing ? 'preview' : 'input')).not.toBeNull()
    }
  })
})
