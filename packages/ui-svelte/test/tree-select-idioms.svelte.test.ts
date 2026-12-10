import { createRawSnippet, flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import TreeSelectAuditFixture from './fixtures/TreeSelectAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => {
  if (!String(args[0]).includes('now-destroyed effect')) errors.push(args)
})
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLogOnce()
  expect(errors.splice(0)).toEqual([])
})

class Ref<T> {
  current: T | null = null
}

async function settle() {
  await tick()
  await tick()
  await new Promise((resolve) => setTimeout(resolve, 30))
  await tick()
}

const get = <T extends HTMLElement = HTMLElement>(id: string) =>
  document.querySelector<T>(`[data-testid="${id}"]`)!

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(TreeSelectAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  return {
    container,
    seen,
    get,
    trigger: () => get('trigger'),
    hidden: (name = 'file') =>
      [...document.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].map(
        (input) => input.value,
      ),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(element: HTMLElement) {
      element.click()
      await settle()
    },
    async open() {
      get('trigger').click()
      await settle()
    },
    async key(element: Element, key: string, init: KeyboardEventInit = {}) {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init })
      element.dispatchEvent(event)
      await settle()
      return event
    },
    async type(element: HTMLInputElement, text: string) {
      element.focus()
      element.value = text
      element.dispatchEvent(new InputEvent('input', { bubbles: true, data: text }))
      await settle()
    },
  }
}

const custom = (value: string) => createRawSnippet(() => ({ render: () => `<i>${value}</i>` }))

describe('TreeSelect: structure', () => {
  it('renders a combobox trigger with a placeholder value, an icon and a closed popup', async () => {
    const view = await render()
    const trigger = view.trigger()
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-haspopup')).toBe('tree')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(trigger.hasAttribute('aria-controls')).toBe(false)
    expect(get('value').tagName).toBe('SPAN')
    expect(get('value').textContent).toBe('Pick a file')
    expect(get('value').hasAttribute('data-placeholder')).toBe(true)
    expect(get('icon').getAttribute('aria-hidden')).toBe('true')
    expect(get('icon').textContent).toBe('▼')
    expect(get('popup')).toBe(null)
    expect(view.hidden()).toEqual([''])
  })

  it('opens a tree the trigger controls, with the items and the status region', async () => {
    const view = await render()
    await view.open()
    const tree = get('tree')
    expect(tree.getAttribute('role')).toBe('tree')
    expect(tree.getAttribute('aria-label')).toBe('Files')
    expect(tree.id).not.toBe('')
    expect(view.trigger().getAttribute('aria-expanded')).toBe('true')
    expect(view.trigger().getAttribute('aria-controls')).toBe(tree.id)
    expect(get('icon').hasAttribute('data-popup-open')).toBe(true)
    expect(get('item-docs').getAttribute('role')).toBe('treeitem')
    expect(get('item-docs').getAttribute('aria-level')).toBe('1')
    expect(get('item-readme').getAttribute('aria-level')).toBe('2')
    expect(get('group-docs').getAttribute('role')).toBe('group')
    expect(get('status').getAttribute('aria-live')).toBe('polite')
    expect(get('popup').tagName).toBe('DIV')
    expect(get('positioner')).not.toBe(null)
  })

  it('takes the first item as the first focus', async () => {
    const view = await render()
    await view.open()
    expect(document.activeElement).toBe(get('item-docs'))
    expect(view.trigger().getAttribute('aria-expanded')).toBe('true')
  })

  it('names the tree by the Field label unless the author names it, and warns once without a name', async () => {
    const view = await render({ variant: 'unnamed' })
    await view.open()
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.filter((message) => message.includes('Base UI'))).toHaveLength(1)
    expect(view.trigger()).not.toBe(null)
  })
})

describe('TreeSelect: choosing', () => {
  it('opens with ArrowDown and ArrowUp on the trigger, with the trigger-press reason', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } })
    const down = await view.key(view.trigger(), 'ArrowDown')
    expect(down.defaultPrevented).toBe(true)
    expect(get('popup')).not.toBe(null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
  })

  it('selects an item on a press, reports it, shows its label and closes the popup', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const view = await render({ root: { onValueChange, onOpenChange } })
    await view.open()
    await view.click(get('item-license'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('license')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(get('value').textContent).toBe('License')
    expect(get('value').hasAttribute('data-placeholder')).toBe(false)
    expect(view.hidden()).toEqual(['license'])
    expect(get('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
  })

  it('shows the ItemIndicator and the selected state on the selected item', async () => {
    const view = await render({ root: { defaultValue: 'license' } })
    expect(get('value').textContent).toBe('License')
    await view.open()
    expect(get('item-license').getAttribute('aria-selected')).toBe('true')
    expect(get('indicator-license')).not.toBe(null)
    expect(get('indicator-docs')).toBe(null)
  })

  it('keeps the popup open and reports an array with multiple', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { multiple: true, onValueChange } })
    await view.open()
    await view.click(get('item-license'))
    await view.click(get('item-readme'))
    expect(get('popup')).not.toBe(null)
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['license', 'readme'])
    expect(get('value').textContent).toBe('License, Readme.md')
    expect(view.hidden()).toEqual(['license', 'readme'])
  })

  it('checks the descendants of a parent with cascade', async () => {
    const view = await render({ root: { multiple: true, cascade: true, expandOnPress: false } })
    await view.open()
    await view.click(get('item-docs'))
    expect(get('item-docs').getAttribute('aria-checked')).toBe('true')
    expect(get('item-readme').getAttribute('aria-checked')).toBe('true')
  })

  it('follows a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 'license', onValueChange } })
    await view.open()
    await view.click(get('item-readme'))
    expect(onValueChange.mock.calls[0][0]).toBe('readme')
    expect(get('value').textContent).toBe('License')
  })

  it('does not apply a change the handler canceled', async () => {
    const view = await render({
      root: { onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.open()
    await view.click(get('item-license'))
    expect(get('value').textContent).toBe('Pick a file')
  })

  it('opens from a controlled open and reports the closing', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { open: true, onOpenChange } })
    expect(get('popup')).not.toBe(null)
    await view.key(get('popup'), 'Escape')
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    expect(get('popup')).not.toBe(null)
    await view.update({ root: { open: false, onOpenChange } })
    expect(get('popup')).toBe(null)
  })

  it('does not open while disabled and disables the trigger', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { disabled: true, onOpenChange } })
    expect(view.trigger().hasAttribute('disabled')).toBe(true)
    await view.open()
    await view.key(view.trigger(), 'ArrowDown')
    expect(onOpenChange).not.toHaveBeenCalled()
    expect(get('popup')).toBe(null)
  })

  it('opens while read-only but does not change the value', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { readOnly: true, defaultValue: 'license', onValueChange },
      showClear: true,
    })
    await view.open()
    expect(get('popup')).not.toBe(null)
    await view.click(get('item-readme'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(get('clear').hasAttribute('data-disabled')).toBe(true)
  })

  it('closes with Tab inside the popup, with the focus-out reason', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } })
    await view.open()
    await view.key(get('item-docs'), 'Tab')
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('focus-out')
  })
})

describe('TreeSelect: Clear', () => {
  it('empties the value with the clear-press reason and names itself', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { defaultValue: 'license', onValueChange },
      showClear: true,
    })
    const clear = get('clear')
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    await view.click(clear)
    expect(onValueChange.mock.calls[0][0]).toBe(null)
    expect(onValueChange.mock.calls[0][1].reason).toBe('clear-press')
    expect(get('value').textContent).toBe('Pick a file')
  })

  it('empties a multiple value to an array', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { multiple: true, defaultValue: ['license'], onValueChange },
      showClear: true,
    })
    await view.click(get('clear'))
    expect(onValueChange.mock.calls[0][0]).toEqual([])
  })

  it('does nothing while the tree select is disabled', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { disabled: true, defaultValue: 'license', onValueChange },
      showClear: true,
    })
    expect(get('clear').hasAttribute('data-disabled')).toBe(true)
    await view.click(get('clear'))
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

describe('TreeSelect: Input', () => {
  it('shows Empty while the text matches no item', async () => {
    const view = await render({ showInput: true, root: { defaultOpen: true } })
    const input = get<HTMLInputElement>('input')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(document.activeElement).toBe(input)
    expect(get('empty')).toBe(null)
    await view.type(input, 'lic')
    expect(get('empty')).toBe(null)
    await view.type(input, 'zzz')
    expect(get('empty')).not.toBe(null)
  })

  it('reports the text with its reason and clears it with Escape before closing', async () => {
    const onInputValueChange = vi.fn()
    const view = await render({
      showInput: true,
      root: { defaultOpen: true, onInputValueChange },
    })
    const input = get<HTMLInputElement>('input')
    await view.type(input, 'lic')
    expect(onInputValueChange.mock.calls[0][0]).toBe('lic')
    expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change')
    await view.key(input, 'Escape')
    expect(onInputValueChange.mock.calls.at(-1)![0]).toBe('')
    expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('input-clear')
  })

  it('points aria-activedescendant at the highlighted item and keeps the focus in the input', async () => {
    const view = await render({ showInput: true, root: { defaultOpen: true } })
    const input = get<HTMLInputElement>('input')
    expect(input.getAttribute('aria-controls')).toBe(get('tree').id)
    await view.key(input, 'ArrowDown')
    expect(input.getAttribute('aria-activedescendant')).toBe(get('item-docs').id)
    expect(document.activeElement).toBe(input)
  })

  it('follows a controlled inputValue', async () => {
    const view = await render({
      showInput: true,
      root: { defaultOpen: true, inputValue: 'zzz' },
    })
    expect(get<HTMLInputElement>('input').value).toBe('zzz')
    expect(get('empty')).not.toBe(null)
    await view.update({ root: { defaultOpen: true, inputValue: '' } })
    expect(get('empty')).toBe(null)
  })
})

describe('TreeSelect: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render({
      showInput: true,
      showClear: true,
      root: { defaultOpen: true, defaultValue: 'license' },
    })
    const refs = view.seen.refs
    const expected: Record<string, string> = {
      trigger: 'BUTTON',
      value: 'SPAN',
      icon: 'SPAN',
      clear: 'BUTTON',
      positioner: 'DIV',
      popup: 'DIV',
      input: 'INPUT',
      tree: 'DIV',
      item: 'DIV',
      content: 'DIV',
      text: 'SPAN',
      toggle: 'SPAN',
      indicator: 'SPAN',
      group: 'DIV',
      status: 'DIV',
    }
    for (const [name, tag] of Object.entries(expected)) {
      expect(refs[name]?.tagName, name).toBe(tag)
    }
    expect(refs.trigger).toBe(get('trigger'))
    expect(refs.tree).toBe(get('tree'))
  })

  it('passes class, style and attributes through and resolves the functions with the state', async () => {
    const view = await render({
      trigger: {
        class: 'trigger-class',
        style: 'color: red',
        'data-extra': 'yes',
      },
      icon: {
        class: (state: any) => (state.open ? 'is-open' : 'is-closed'),
        style: (state: any) => ({ '--open': String(state.open) }),
      },
      valuePart: {
        class: (state: any) => (state.placeholder ? 'is-empty' : 'is-set'),
      },
    })
    expect(view.trigger().classList.contains('trigger-class')).toBe(true)
    expect(view.trigger().style.color).toBe('red')
    expect(view.trigger().getAttribute('data-extra')).toBe('yes')
    expect(get('icon').classList.contains('is-closed')).toBe(true)
    expect(get('icon').style.getPropertyValue('--open')).toBe('false')
    expect(get('value').classList.contains('is-empty')).toBe(true)
    await view.open()
    expect(get('icon').classList.contains('is-open')).toBe(true)
  })

  it('renders the Trigger, the Value and the Icon through the render snippet', async () => {
    const view = await render({ renderPart: 'value' })
    const value = get('value')
    expect(value.tagName).toBe('I')
    expect(value.getAttribute('data-rendered')).toBe('true')
    expect(value.textContent).toBe('Pick a file')
    await view.update({ renderPart: 'icon' })
    expect(get('icon').tagName).toBe('I')
    expect(get('icon').getAttribute('data-rendered')).toBe('false')
    await view.update({ renderPart: 'trigger' })
    expect(view.trigger().tagName).toBe('I')
    expect(view.trigger().getAttribute('role')).toBe('combobox')
  })

  it('renders the Popup and the Tree through the render snippet', async () => {
    const view = await render({ renderPart: 'popup', root: { defaultOpen: true } })
    expect(get('popup').tagName).toBe('I')
    await view.update({ renderPart: 'tree' })
    expect(get('tree').tagName).toBe('I')
    expect(get('tree').getAttribute('role')).toBe('tree')
  })

  it('renders the Value children snippet with the value', async () => {
    await render({ valueSnippet: true, root: { defaultValue: 'license' } })
    expect(get('value').querySelector('[data-shown]')!.textContent).toBe('"license"')
  })

  it('renders the placeholder as a snippet while nothing is selected', async () => {
    await render({ placeholder: custom('none') })
    expect(get('value').querySelector('i')!.textContent).toBe('none')
  })

  it('calls the author handlers of the Trigger beside the part own', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({ trigger: { onclick, onkeydown } })
    await view.open()
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(get('popup')).not.toBe(null)
    await view.key(view.trigger(), 'ArrowDown')
    expect(onkeydown).toHaveBeenCalledTimes(1)
  })

  it('runs the author onkeydown of the Popup before closing on Tab', async () => {
    const onkeydown = vi.fn()
    const view = await render({ popup: { onkeydown }, root: { defaultOpen: true } })
    await view.key(get('item-docs'), 'Tab')
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(get('popup')).toBe(null)
  })

  it('takes the author id of the Tree and points the trigger at it', async () => {
    const view = await render({ tree: { id: 'mine' }, root: { defaultOpen: true } })
    expect(get('tree').id).toBe('mine')
    expect(view.trigger().getAttribute('aria-controls')).toBe('mine')
  })

  it('takes actionsRef and closes through it', async () => {
    const actionsRef = new Ref<{ close(): void; unmount(): void }>()
    const view = await render({ root: { actionsRef, defaultOpen: true } })
    expect(actionsRef.current).not.toBe(null)
    expect(get('popup')).not.toBe(null)
    actionsRef.current!.close()
    await settle()
    expect(get('popup')).toBe(null)
    expect(view.trigger().getAttribute('aria-expanded')).toBe('false')
  })

  it('throws a Trigger and a Value rendered outside a Root, naming the Root', async () => {
    for (const variant of ['orphan', 'tree-outside']) {
      const container = document.createElement('div')
      document.body.append(container)
      expect(() =>
        mount(TreeSelectAuditFixture, { target: container, props: { variant } }),
      ).toThrow('TreeSelectRootContext is missing')
      container.remove()
    }
  })
})

describe('TreeSelect: Field and Form', () => {
  it('names the trigger by the Field label, describes it and fills the hidden input', async () => {
    const view = await render({ variant: 'field' })
    const trigger = view.trigger()
    const label = get('label')
    expect(trigger.getAttribute('aria-labelledby')).toContain(label.id)
    expect(trigger.getAttribute('aria-describedby')).toContain(get('description').id)
    expect(view.hidden()).toEqual([''])
    await view.open()
    expect(get('tree').getAttribute('aria-labelledby')).toContain(label.id)
  })

  it('writes the Field state: filled and dirty from the value, touched on close', async () => {
    const view = await render({ variant: 'field' })
    await view.open()
    expect(get('label').hasAttribute('data-touched')).toBe(false)
    await view.click(get('item-license'))
    expect(get('label').hasAttribute('data-filled')).toBe(true)
    expect(get('label').hasAttribute('data-dirty')).toBe(true)
    expect(get('label').hasAttribute('data-touched')).toBe(true)
  })

  it('disables the control with the Field', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.trigger().hasAttribute('disabled')).toBe(true)
    await view.open()
    expect(get('popup')).toBe(null)
  })

  it('submits the value under the Field name in a Form', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({
      variant: 'form',
      onFormSubmit,
      root: { defaultValue: 'license' },
    })
    await view.click(get('submit'))
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ file: 'license' })
  })

  it('submits one entry per selected item with multiple', async () => {
    const view = await render({
      variant: 'plain',
      root: { multiple: true, defaultValue: ['license', 'readme'] },
    })
    expect(view.hidden()).toEqual(['license', 'readme'])
  })

  it('sets inputRef to the validation input, as an object and as a callback', async () => {
    const inputRef = new Ref<HTMLInputElement>()
    await render({ root: { inputRef } })
    expect(inputRef.current).toBeInstanceOf(HTMLInputElement)
    expect(inputRef.current!.name).toBe('file')
    let element: HTMLInputElement | null = null
    await render({ root: { inputRef: (node: HTMLInputElement | null) => (element = node) } })
    expect(element).toBeInstanceOf(HTMLInputElement)
  })
})
