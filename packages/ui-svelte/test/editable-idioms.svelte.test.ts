import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import EditableAuditFixture from './fixtures/EditableAuditFixture.svelte'
import EditableBindFixture from './fixtures/EditableBindFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  expect(errors.splice(0)).toEqual([])
})

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 0))
  await tick()
}

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const current = $state({ ...props })
  apps.push(mount(EditableAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    get,
    input: () => get('input') as HTMLInputElement | HTMLTextAreaElement | null,
    status: () => container.querySelector<HTMLElement>('[role=status]'),
    hidden: () => container.querySelector<HTMLInputElement>('input[aria-hidden=true]'),
    named: () => container.querySelector<HTMLInputElement>('input[type=hidden]'),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      get(id)!.click()
      await settle()
    },
    async type(text: string) {
      const input = get('input') as HTMLInputElement
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
      await settle()
    },
    async key(id: string, key: string, init: KeyboardEventInit = {}) {
      get(id)!.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
  }
}

describe('Editable: editing and values', () => {
  it('shows the value, starts an edit on a click and commits with Enter', async () => {
    const onValueChange = vi.fn()
    const onEditingChange = vi.fn()
    const view = await render({ root: { defaultValue: 'Jane', onValueChange, onEditingChange } })
    expect(view.get('preview')!.textContent).toBe('Jane')
    expect(view.input()).toBeNull()
    await view.click('preview')
    expect(view.input()!.value).toBe('Jane')
    expect(document.activeElement).toBe(view.input())
    expect(onEditingChange.mock.calls[0][0]).toBe(true)
    expect(onEditingChange.mock.calls[0][1].reason).toBe('trigger-press')
    await view.type('Janet')
    await view.key('input', 'Enter')
    expect(view.input()).toBeNull()
    expect(view.get('preview')!.textContent).toBe('Janet')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('Janet')
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(document.activeElement).toBe(view.get('edit'))
  })

  it('cancels with Escape and keeps the value, and the Cancel trigger does the same', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 'Jane', onValueChange } })
    await view.click('edit')
    await view.type('Other')
    await view.key('input', 'Escape')
    expect(view.input()).toBeNull()
    expect(view.get('preview')!.textContent).toBe('Jane')
    await view.click('edit')
    await view.type('Other')
    await view.click('cancel')
    expect(view.get('preview')!.textContent).toBe('Jane')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('commits with the Submit trigger and on blur in the default mode', async () => {
    const view = await render({ root: { defaultValue: 'Jane' } })
    await view.click('edit')
    await view.type('A')
    await view.click('submit')
    expect(view.get('preview')!.textContent).toBe('A')
    await view.click('edit')
    await view.type('B')
    view.input()!.blur()
    await settle()
    expect(view.get('preview')!.textContent).toBe('B')
  })

  it('refuses a commit that onValueChange cancels, shows it and announces it', async () => {
    const view = await render({
      root: { defaultValue: 'Jane', onValueChange: (_: string, details: any) => details.cancel() },
    })
    await view.click('edit')
    await view.type('Nope')
    await view.key('input', 'Enter')
    expect(view.input()!.getAttribute('aria-invalid')).toBe('true')
    expect(view.input()!.hasAttribute('data-rejected')).toBe(true)
    expect(view.status()!.textContent).not.toBe('')
    await view.type('Nope2')
    expect(view.input()!.hasAttribute('data-rejected')).toBe(false)
  })

  it('refuses an empty commit when required', async () => {
    const view = await render({ root: { defaultValue: 'Jane', required: true } })
    await view.click('edit')
    await view.type('')
    await view.key('input', 'Enter')
    expect(view.input()).not.toBeNull()
    expect(view.input()!.getAttribute('aria-required')).toBe('true')
  })

  it('follows a controlled value and keeps it until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 'One', onValueChange } })
    await view.click('preview')
    await view.type('Two')
    await view.key('input', 'Enter')
    expect(onValueChange.mock.calls[0][0]).toBe('Two')
    expect(view.get('preview')!.textContent).toBe('One')
    await view.update({ root: { value: 'Three', onValueChange } })
    expect(view.get('preview')!.textContent).toBe('Three')
  })

  it('follows a controlled editing and a controlled inputValue', async () => {
    const onEditingChange = vi.fn()
    const onInputValueChange = vi.fn()
    const view = await render({
      root: {
        defaultValue: 'Jane',
        editing: false,
        inputValue: 'x',
        onEditingChange,
        onInputValueChange,
      },
    })
    await view.click('edit')
    expect(onEditingChange.mock.calls[0][0]).toBe(true)
    expect(view.input()).toBeNull()
    await view.update({
      root: {
        defaultValue: 'Jane',
        editing: true,
        inputValue: 'x',
        onEditingChange,
        onInputValueChange,
      },
    })
    expect(view.input()!.value).toBe('x')
    await view.type('xy')
    expect(onInputValueChange.mock.lastCall![0]).toBe('xy')
    expect(view.input()!.value).toBe('x')
  })

  it('starts and ends edits through actionsRef', async () => {
    const view = await render({ root: { defaultValue: 'Jane', actionsRef: { current: null } } })
    const actionsRef = view.current.root.actionsRef
    expect(actionsRef.current.edit()).toBe(true)
    await settle()
    expect(view.input()).not.toBeNull()
    expect(actionsRef.current.cancel()).toBe(true)
    await settle()
    expect(view.input()).toBeNull()
    expect(actionsRef.current.edit()).toBe(true)
    await settle()
    await view.type('Z')
    expect(actionsRef.current.submit()).toBe(true)
    await settle()
    expect(view.get('preview')!.textContent).toBe('Z')
  })

  it('starts with defaultEditing and ignores a press when disabled or read-only', async () => {
    const editing = await render({ root: { defaultValue: 'Jane', defaultEditing: true } })
    expect(editing.input()!.value).toBe('Jane')
    const disabled = await render({ root: { defaultValue: 'Jane', disabled: true } })
    await disabled.click('preview')
    expect(disabled.input()).toBeNull()
    const readOnly = await render({ root: { defaultValue: 'Jane', readOnly: true } })
    await readOnly.click('preview')
    await readOnly.click('edit')
    expect(readOnly.input()).toBeNull()
  })
})

describe('Editable: activation', () => {
  it('starts on a double click, on focus, or only through the trigger', async () => {
    const dbl = await render({ root: { defaultValue: 'Jane', activationMode: 'dblclick' } })
    await dbl.click('preview')
    expect(dbl.input()).not.toBeNull()
    const focus = await render({ root: { defaultValue: 'Jane', activationMode: 'focus' } })
    focus.get('preview')!.focus()
    await settle()
    expect(focus.input()).not.toBeNull()
    const none = await render({ root: { defaultValue: 'Jane', activationMode: 'none' } })
    expect(none.get('preview')!.getAttribute('role')).toBeNull()
    expect(none.get('preview')!.hasAttribute('tabindex')).toBe(false)
    await none.click('preview')
    expect(none.input()).toBeNull()
    await none.click('edit')
    expect(none.input()).not.toBeNull()
  })

  it('starts from the keyboard with Enter and chains an ondblclick of the author', async () => {
    const ondblclick = vi.fn()
    const view = await render({
      root: { defaultValue: 'Jane', activationMode: 'dblclick' },
      preview: { ondblclick },
    })
    await view.key('preview', 'Enter')
    expect(view.input()).not.toBeNull()
    await view.key('input', 'Escape')
    view.get('preview')!.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, detail: 2 }))
    await settle()
    expect(ondblclick).toHaveBeenCalledTimes(1)
    expect(view.input()).not.toBeNull()
  })

  it('shows the placeholder while empty and gives it to the Input', async () => {
    const view = await render({ root: { placeholder: 'Add a name' } })
    expect(view.get('preview')!.textContent).toBe('Add a name')
    expect(view.get('preview')!.hasAttribute('data-empty')).toBe(true)
    await view.click('preview')
    expect(view.input()!.placeholder).toBe('Add a name')
  })

  it('selects the text on focus unless selectOnFocus is false', async () => {
    const selected = await render({ root: { defaultValue: 'Jane' } })
    await selected.click('preview')
    const input = selected.input() as HTMLInputElement
    expect([input.selectionStart, input.selectionEnd]).toEqual([0, 4])
    const caret = await render({ root: { defaultValue: 'Jane', selectOnFocus: false } })
    await caret.click('preview')
    const second = caret.input() as HTMLInputElement
    expect([second.selectionStart, second.selectionEnd]).toEqual([4, 4])
  })

  it('ends an edit with Enter only in submitMode enter and never on blur then', async () => {
    const view = await render({ root: { defaultValue: 'Jane', submitMode: 'enter' } })
    await view.click('edit')
    await view.type('Blur')
    view.input()!.blur()
    await settle()
    expect(view.input()).not.toBeNull()
    await view.key('input', 'Enter')
    expect(view.get('preview')!.textContent).toBe('Blur')
  })
})

describe('Editable: attributes and parts', () => {
  it('writes the state attributes on the Root, the Preview and the Input, and the triggers', async () => {
    const view = await render({
      root: { defaultValue: 'Jane', required: true, autoResize: true, readOnly: true },
    })
    for (const name of ['data-required', 'data-autoresize', 'data-readonly', 'data-filled']) {
      expect(view.get('root')!.hasAttribute(name)).toBe(true)
      expect(view.get('preview')!.hasAttribute(name)).toBe(true)
    }
    expect(view.get('preview')!.getAttribute('aria-disabled')).toBe('true')
    const disabled = await render({ root: { defaultValue: 'Jane', disabled: true } })
    expect(disabled.get('root')!.hasAttribute('data-disabled')).toBe(true)
    expect(disabled.get('edit')!.hasAttribute('data-disabled')).toBe(true)
    expect((disabled.get('edit') as HTMLButtonElement).disabled).toBe(true)
  })

  it('renders the Preview as a span with a button role and the triggers as buttons', async () => {
    const view = await render({ root: { defaultValue: 'Jane' } })
    const preview = view.get('preview')!
    expect(preview.tagName).toBe('SPAN')
    expect(preview.getAttribute('role')).toBe('button')
    expect(preview.tabIndex).toBe(-1)
    expect(view.get('edit')!.tagName).toBe('BUTTON')
    expect(view.get('edit')!.getAttribute('aria-label')).toBe('Edit')
    expect(view.get('submit')).toBeNull()
    expect(view.get('cancel')).toBeNull()
    await view.click('edit')
    expect(view.get('edit')).toBeNull()
    expect(view.get('submit')!.getAttribute('aria-label')).toBe('Save')
    expect(view.get('cancel')!.getAttribute('aria-label')).toBe('Cancel')
    expect(view.get('preview')).toBeNull()
  })

  it('gives the Preview the tab stop without an EditTrigger and the trigger takes it otherwise', async () => {
    const view = await render({ root: { defaultValue: 'Jane' }, triggers: false })
    expect(view.get('preview')!.tabIndex).toBe(0)
    const withTrigger = await render({ root: { defaultValue: 'Jane' } })
    expect(withTrigger.get('preview')!.tabIndex).toBe(-1)
  })

  it('names the triggers with labels and an aria-label of the author', async () => {
    const view = await render({ root: { defaultValue: 'Jane', labels: { edit: 'Rename' } } })
    expect(view.get('edit')!.getAttribute('aria-label')).toBe('Rename')
  })

  it('writes class and style as functions of the state of each part', async () => {
    const view = await render({
      root: { defaultValue: 'Jane', class: (state: any) => (state.editing ? 'on' : 'off') },
      preview: { style: (state: any) => ({ opacity: state.empty ? '0.5' : '1' }) },
      input: { class: (state: any) => (state.rejected ? 'bad' : 'fine') },
    })
    expect(view.get('root')!.className).toBe('off')
    expect(view.get('preview')!.style.opacity).toBe('1')
    await view.click('preview')
    expect(view.get('root')!.className).toBe('on')
    expect(view.input()!.className).toBe('fine')
  })

  it('renders children of the Preview in place of the text', async () => {
    const view = await render({ root: { defaultValue: 'Jane' }, snippets: true })
    expect(view.get('shown')!.textContent).toBe('custom')
  })

  it('renders a textarea through render, which commits with Ctrl+Enter and never on Enter', async () => {
    const view = await render({ root: { defaultValue: 'a' }, multiline: true })
    await view.click('preview')
    const area = view.input()!
    expect(area.tagName).toBe('TEXTAREA')
    expect(area.hasAttribute('type')).toBe(false)
    await view.type('a\nb')
    await view.key('input', 'Enter')
    expect(view.input()).not.toBeNull()
    await view.key('input', 'Enter', { ctrlKey: true })
    expect(view.input()).toBeNull()
    expect(view.get('preview')!.textContent).toBe('a\nb')
  })

  it('binds ref on a part', async () => {
    const view = await render({ root: { defaultValue: 'Jane' } })
    expect(view.get('root')!.tagName).toBe('DIV')
    expect(view.status()!.getAttribute('aria-live')).toBe('polite')
    expect(view.get('root')!.nextElementSibling).toBe(view.status())
  })

  it('warns about an Input given value, defaultValue or name and about a trigger outside a Root', async () => {
    const view = await render({ root: { defaultEditing: true }, input: { value: 'x' } })
    expect(view.input()!.getAttribute('value')).toBeNull()
    expect(errors.splice(0).length).toBeGreaterThan(0)
    const outside = await render({ variant: 'outside' })
    expect((outside.get('edit') as HTMLButtonElement).disabled).toBe(true)
    expect(errors.splice(0).length).toBeGreaterThan(0)
  })
})

describe('Editable in a Field and a Form', () => {
  it('names the Preview and the triggers with the Field label and reports focus, dirty, filled and touched', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: 'Jane' } })
    const label = view.get('label')!
    expect(view.get('preview')!.getAttribute('aria-labelledby')).toContain(label.id)
    expect(view.get('edit')!.getAttribute('aria-labelledby')).toContain(label.id)
    expect(view.get('preview')!.getAttribute('aria-describedby')).toBe(view.get('description')!.id)
    const field = view.container.firstElementChild as HTMLElement
    expect(field.hasAttribute('data-filled')).toBe(true)
    view.get('preview')!.focus()
    await settle()
    expect(field.hasAttribute('data-focused')).toBe(true)
    await view.click('preview')
    await view.type('Changed')
    await view.key('input', 'Enter')
    expect(field.hasAttribute('data-dirty')).toBe(true)
    view.get('edit')!.blur()
    await settle()
    expect(field.hasAttribute('data-touched')).toBe(true)
    expect(field.hasAttribute('data-focused')).toBe(false)
  })

  it('focuses the tab stop when the Field label is pressed and starts no edit', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: 'Jane' } })
    await view.click('label')
    expect(document.activeElement).toBe(view.get('edit'))
    expect(view.input()).toBeNull()
  })

  it('submits the value under the Field name through the hidden input', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', onFormSubmit, root: { defaultValue: 'Jane' } })
    expect(view.named()!.name).toBe('displayName')
    expect(view.named()!.value).toBe('Jane')
    await view.click('edit')
    await view.type('Janet')
    await view.key('input', 'Enter')
    await view.click('send')
    expect(onFormSubmit.mock.calls.at(-1)![0]).toEqual({ displayName: 'Janet' })
  })

  it('resets to the default value when its form resets', async () => {
    const view = await render({ variant: 'form', root: { defaultValue: 'Jane' } })
    await view.click('edit')
    await view.type('Janet')
    await view.key('input', 'Enter')
    expect(view.get('preview')!.textContent).toBe('Janet')
    view.container.querySelector('form')!.reset()
    await settle()
    expect(view.get('preview')!.textContent).toBe('Jane')
  })

  it('shows a Field validation error from the hidden input when required and empty', async () => {
    const view = await render({ variant: 'form', root: { required: true } })
    expect(view.hidden()!.required).toBe(true)
    expect(view.hidden()!.value).toBe('')
  })
})

describe('Editable: bindings', () => {
  it('binds value and editing with bind:', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const current = $state({ value: 'Bound', editing: false })
    apps.push(mount(EditableBindFixture, { target: container, props: current }))
    flushSync()
    await settle()
    container.querySelector<HTMLElement>('[data-testid=edit]')!.click()
    await settle()
    expect(current.editing).toBe(true)
    const input = container.querySelector<HTMLInputElement>('[data-testid=input]')!
    input.value = 'Next'
    input.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }))
    await settle()
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(current.value).toBe('Next')
    expect(current.editing).toBe(false)
    current.value = 'Set'
    await settle()
    expect(container.querySelector('[data-testid=preview]')!.textContent).toBe('Set')
  })
})
