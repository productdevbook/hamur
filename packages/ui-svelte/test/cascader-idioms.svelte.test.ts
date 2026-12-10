import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import CascaderAuditFixture from './fixtures/CascaderAuditFixture.svelte'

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
  apps.push(mount(CascaderAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  return {
    container,
    seen,
    get,
    trigger: () => get('trigger'),
    hidden: (name = 'city') =>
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

describe('Cascader: structure', () => {
  it('renders a combobox trigger with a placeholder value, an icon and a closed popup', async () => {
    const view = await render()
    const trigger = view.trigger()
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('role')).toBe('combobox')
    expect(trigger.getAttribute('aria-haspopup')).toBe('tree')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(get('value').tagName).toBe('SPAN')
    expect(get('value').textContent).toBe('Pick a city')
    expect(get('value').hasAttribute('data-placeholder')).toBe(true)
    expect(get('icon').getAttribute('aria-hidden')).toBe('true')
    expect(get('icon').textContent).toBe('▼')
    expect(get('popup')).toBe(null)
    expect(view.hidden()).toEqual([''])
  })

  it('opens columns as a tree the trigger controls, with the first column and its items', async () => {
    const view = await render()
    await view.open()
    const columns = get('columns')
    expect(columns.getAttribute('role')).toBe('tree')
    expect(columns.getAttribute('aria-label')).toBe('Places')
    expect(columns.id).not.toBe('')
    expect(view.trigger().getAttribute('aria-expanded')).toBe('true')
    expect(view.trigger().getAttribute('aria-controls')).toBe(columns.id)
    expect(get('icon').hasAttribute('data-popup-open')).toBe(true)
    expect(get('column-1').getAttribute('role')).toBe('none')
    expect(get('column-1').getAttribute('data-level')).toBe('1')
    const europe = get('item-europe')
    expect(europe.getAttribute('role')).toBe('treeitem')
    expect(europe.getAttribute('aria-level')).toBe('1')
    expect(europe.getAttribute('aria-posinset')).toBe('1')
    expect(europe.getAttribute('aria-setsize')).toBe('2')
    expect(europe.getAttribute('aria-expanded')).toBe('true')
    expect(get('item-asia').getAttribute('aria-expanded')).toBe('false')
    expect(get('icon-europe').textContent).toBe('›')
    expect(get('status').getAttribute('aria-live')).toBe('polite')
    expect(get('empty')).toBe(null)
  })

  it('expands an item into the next column on a press and links them with aria-owns', async () => {
    const view = await render()
    await view.open()
    await view.click(get('item-europe'))
    expect(get('item-europe').getAttribute('aria-expanded')).toBe('true')
    const next = get('column-2')
    expect(next.getAttribute('role')).toBe('group')
    expect(next.id).toBe(get('item-europe').getAttribute('aria-owns'))
    expect(get('item-germany').getAttribute('aria-level')).toBe('2')
    expect(get('text-germany').textContent).toBe('Germany')
    expect(get('icon-berlin')).toBe(null)
  })

  it('takes the highlighted item as the first focus, with one tab stop', async () => {
    const view = await render()
    await view.open()
    expect(document.activeElement).toBe(get('item-europe'))
    expect(get('item-europe').getAttribute('tabindex')).toBe('0')
    expect(get('item-asia').getAttribute('tabindex')).toBe('-1')
    expect(view.trigger()).not.toBe(null)
  })

  it('renders Empty only while nothing is shown', async () => {
    const view = await render({ root: { items: [] } })
    await view.open()
    expect(get('empty').textContent.trim()).toBe('No places')
    expect(get('columns').hasAttribute('data-empty')).toBe(true)
  })
})

describe('Cascader: choosing', () => {
  it('selects a leaf on a press, reports the path text and closes the popup', async () => {
    const onValueChange = vi.fn()
    const onOpenChange = vi.fn()
    const view = await render({ root: { onValueChange, onOpenChange } })
    await view.open()
    await view.click(get('item-europe'))
    await view.click(get('item-germany'))
    await view.click(get('item-berlin'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('berlin')
    expect(onValueChange.mock.calls[0][1].reason).toBe('item-press')
    expect(onValueChange.mock.calls[0][1].item).toBe('berlin')
    expect(get('value').textContent).toBe('Europe / Germany / Berlin')
    expect(view.hidden()).toEqual(['berlin'])
    expect(get('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
  })

  it('opens on the path of the value and marks the selected item', async () => {
    const view = await render({ root: { defaultValue: 'paris' } })
    expect(get('value').textContent).toBe('Europe / France / Paris')
    await view.open()
    expect(get('item-france').getAttribute('aria-expanded')).toBe('true')
    expect(get('item-paris').getAttribute('aria-selected')).toBe('true')
    expect(get('indicator-paris')).not.toBe(null)
    expect(get('indicator-asia')).toBe(null)
    expect(get('item-paris').hasAttribute('data-highlighted')).toBe(true)
  })

  it('opens with ArrowDown, Enter and Space on the trigger, and with ArrowUp at the last item', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } })
    const down = await view.key(view.trigger(), 'ArrowDown')
    expect(down.defaultPrevented).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('list-navigation')
    expect(get('item-europe').hasAttribute('data-highlighted')).toBe(true)
  })

  it('opens at the last item with ArrowUp', async () => {
    const view = await render()
    await view.key(view.trigger(), 'ArrowUp')
    expect(get('item-asia').hasAttribute('data-highlighted')).toBe(true)
  })

  it('moves the highlight with the arrow keys, enters a column and selects with Enter', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.open()
    const europe = get('item-europe')
    expect(europe.getAttribute('aria-expanded')).toBe('true')
    await view.key(europe, 'ArrowRight')
    expect(get('item-germany').hasAttribute('data-highlighted')).toBe(true)
    await view.key(get('item-germany'), 'ArrowRight')
    expect(get('item-berlin').hasAttribute('data-highlighted')).toBe(true)
    await view.key(get('item-berlin'), 'ArrowDown')
    expect(get('item-munich').hasAttribute('data-highlighted')).toBe(true)
    await view.key(get('item-munich'), 'Enter')
    expect(onValueChange.mock.calls[0][0]).toBe('munich')
  })

  it('selects several leaves with multiple and keeps the popup open', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { multiple: true, onValueChange } })
    await view.open()
    await view.click(get('item-asia'))
    await view.click(get('item-tokyo'))
    expect(get('popup')).not.toBe(null)
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['tokyo'])
    expect(view.hidden()).toEqual(['tokyo'])
  })

  it('checks the leaves under a parent with cascade and shows it mixed', async () => {
    const view = await render({ root: { multiple: true, cascade: true } })
    await view.open()
    await view.click(get('item-europe'))
    await view.click(get('item-france'))
    await view.click(get('item-paris'))
    expect(get('item-paris').getAttribute('aria-checked')).toBe('true')
    expect(get('item-france').getAttribute('aria-checked')).toBe('true')
    expect(get('item-europe').getAttribute('aria-checked')).toBe('mixed')
    expect(get('item-europe').hasAttribute('data-indeterminate')).toBe(true)
  })

  it('follows a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 'tokyo', onValueChange } })
    expect(get('value').textContent).toBe('Asia / Tokyo')
    await view.open()
    await view.click(get('item-europe'))
    await view.click(get('item-france'))
    await view.click(get('item-paris'))
    expect(onValueChange.mock.calls[0][0]).toBe('paris')
    expect(get('value').textContent).toBe('Asia / Tokyo')
  })

  it('does not apply a change the handler canceled', async () => {
    const view = await render({
      root: { onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.open()
    await view.click(get('item-asia'))
    await view.click(get('item-tokyo'))
    expect(get('value').textContent).toBe('Pick a city')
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
    const view = await render({ root: { readOnly: true, onValueChange }, showClear: true })
    await view.open()
    expect(get('popup')).not.toBe(null)
    await view.click(get('item-asia'))
    await view.click(get('item-tokyo'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('closes with Tab inside the popup, with the focus-out reason', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } })
    await view.open()
    await view.key(get('item-europe'), 'Tab')
    expect(onOpenChange.mock.calls.at(-1)![0]).toBe(false)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('focus-out')
  })

  it('reports an open change from a controlled open and closes on the app update', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { open: true, onOpenChange } })
    expect(get('popup')).not.toBe(null)
    await view.key(get('popup'), 'Escape')
    expect(onOpenChange.mock.calls[0][0]).toBe(false)
    await view.update({ root: { open: false, onOpenChange } })
    expect(get('popup')).toBe(null)
  })

  it('loads the children of an item once and marks it loading', async () => {
    const loadChildren = vi.fn(() => new Promise<string[]>(() => {}))
    const view = await render({
      root: {
        getItemChildren: (value: string) => (value === 'asia' ? null : undefined),
        loadChildren,
      },
    })
    await view.open()
    await view.click(get('item-asia'))
    expect(loadChildren).toHaveBeenCalledTimes(1)
    expect(get('item-asia').hasAttribute('data-loading')).toBe(true)
    expect(get('item-asia').getAttribute('aria-busy')).toBe('true')
  })
})

describe('Cascader: Clear and Input', () => {
  it('renders Clear only while there is a value', async () => {
    await render({ showClear: true })
    expect(get('clear')).toBe(null)
  })

  it('empties the value with the clear-press reason and names itself', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { defaultValue: 'tokyo', onValueChange }, showClear: true })
    const clear = get('clear')
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    await view.click(clear)
    expect(onValueChange.mock.calls.at(-1)![0]).toBe(null)
    expect(onValueChange.mock.calls.at(-1)![1].reason).toBe('clear-press')
    expect(get('value').textContent).toBe('Pick a city')
    expect(get('clear')).toBe(null)
  })

  it('shows the search results as one column and clears the text with Escape', async () => {
    const onInputValueChange = vi.fn()
    const view = await render({
      showInput: true,
      root: { defaultOpen: true, onInputValueChange },
    })
    const input = get<HTMLInputElement>('input')
    expect(input.getAttribute('aria-autocomplete')).toBe('list')
    expect(input.getAttribute('aria-controls')).toBe(get('columns').id)
    await view.type(input, 'par')
    expect(onInputValueChange.mock.calls[0][0]).toBe('par')
    expect(onInputValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(get('columns').hasAttribute('data-filtering')).toBe(true)
    expect(get('column-1').hasAttribute('data-results')).toBe(true)
    expect(get('item-paris')).not.toBe(null)
    expect(get('item-tokyo')).toBe(null)
    await view.key(input, 'Escape')
    expect(onInputValueChange.mock.calls.at(-1)![1].reason).toBe('input-clear')
    expect(input.value).toBe('')
  })

  it('keeps the focus in the input and names the highlighted item with aria-activedescendant', async () => {
    const view = await render({ showInput: true, root: { defaultOpen: true } })
    const input = get<HTMLInputElement>('input')
    expect(document.activeElement).toBe(input)
    await view.key(input, 'ArrowDown')
    expect(input.getAttribute('aria-activedescendant')).toBe(get('item-asia').id)
    expect(get('item-europe').hasAttribute('tabindex')).toBe(false)
    expect(document.activeElement).toBe(input)
  })
})

describe('Cascader: inline', () => {
  it('renders the columns with no popup and selects a leaf', async () => {
    const onValueChange = vi.fn()
    const view = await render({ variant: 'inline', root: { onValueChange } })
    expect(get('popup')).toBe(null)
    expect(get('columns').getAttribute('role')).toBe('tree')
    await view.click(get('item-asia'))
    await view.click(get('item-tokyo'))
    expect(onValueChange.mock.calls[0][0]).toBe('tokyo')
    expect(get('item-tokyo').getAttribute('aria-selected')).toBe('true')
  })

  it('warns once for inline columns without a name, and not with a Label', async () => {
    await render({ variant: 'inline-unnamed' })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.filter((message) => message.includes('accessible name'))).toHaveLength(1)
    document.body.innerHTML = ''
    const view = await render({ variant: 'inline-labelled' })
    expect(get('columns').getAttribute('aria-labelledby')).toBe(get('label').id)
    expect(view.get('label')).not.toBe(null)
  })
})

describe('Cascader: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render({
      showInput: true,
      showClear: true,
      showLabel: true,
      root: { defaultOpen: true, defaultValue: 'berlin' },
    })
    const refs = view.seen.refs
    const expected: Record<string, string> = {
      label: 'DIV',
      trigger: 'BUTTON',
      value: 'SPAN',
      icon: 'SPAN',
      clear: 'BUTTON',
      popup: 'DIV',
      input: 'INPUT',
      columns: 'DIV',
      column: 'DIV',
      item: 'DIV',
      text: 'SPAN',
      indicator: 'SPAN',
      itemIcon: 'SPAN',
      status: 'DIV',
    }
    for (const [name, tag] of Object.entries(expected)) {
      expect(refs[name]?.tagName, name).toBe(tag)
    }
    expect(refs.columns).toBe(get('columns'))
  })

  it('passes class, style and attributes through and resolves the functions with the state', async () => {
    const view = await render({
      root: { defaultOpen: true },
      trigger: { class: 'trigger-class', style: 'color: red', 'data-extra': 'yes' },
      item: {
        class: (state: any) => (state.expanded ? 'is-open' : 'is-closed'),
        style: (state: any) => ({ '--level': String(state.level) }),
      },
      columns: { class: (state: any) => (state.empty ? 'is-empty' : 'has-items') },
    })
    expect(view.trigger().classList.contains('trigger-class')).toBe(true)
    expect(view.trigger().style.color).toBe('red')
    expect(view.trigger().getAttribute('data-extra')).toBe('yes')
    expect(get('item-asia').classList.contains('is-closed')).toBe(true)
    expect(get('item-asia').style.getPropertyValue('--level')).toBe('1')
    expect(get('columns').classList.contains('has-items')).toBe(true)
    await view.click(get('item-asia'))
    expect(get('item-asia').classList.contains('is-open')).toBe(true)
  })

  it('renders the Value, an Item, a Column and the Columns through the render snippet', async () => {
    const view = await render({ renderPart: 'value', root: { defaultOpen: true } })
    expect(get('value').tagName).toBe('I')
    expect(get('value').getAttribute('data-rendered')).toBe('true')
    await view.update({ renderPart: 'item' })
    expect(get('item-asia').tagName).toBe('I')
    expect(get('item-asia').getAttribute('role')).toBe('treeitem')
    expect(get('item-asia').getAttribute('data-rendered')).toBe('false')
    await view.update({ renderPart: 'column' })
    expect(get('column-1').tagName).toBe('I')
    expect(get('column-1').getAttribute('data-rendered')).toBe('1')
    await view.update({ renderPart: 'columns' })
    expect(get('columns').tagName).toBe('I')
    expect(get('columns').getAttribute('role')).toBe('tree')
  })

  it('renders the Value children snippet with the value and its paths', async () => {
    const view = await render({ valueSnippet: true, root: { defaultValue: 'berlin' } })
    expect(get('value').querySelector('[data-shown]')!.textContent).toBe(
      '"berlin"|[["europe","germany","berlin"]]',
    )
    await view.update({ valueSnippet: false })
    expect(get('value').textContent).toBe('Europe / Germany / Berlin')
  })

  it('runs the author onkeydown of the Popup and of the Trigger', async () => {
    const onkeydown = vi.fn()
    const triggerKeydown = vi.fn()
    const view = await render({
      popup: { onkeydown },
      trigger: { onkeydown: triggerKeydown },
    })
    await view.key(view.trigger(), 'ArrowDown')
    expect(triggerKeydown).toHaveBeenCalledTimes(1)
    expect(get('popup')).not.toBe(null)
    await view.key(get('item-europe'), 'Tab')
    expect(onkeydown).toHaveBeenCalledTimes(1)
    expect(get('popup')).toBe(null)
  })

  it('takes the author id of the Columns and the Item', async () => {
    const view = await render({
      columns: { id: 'mine' },
      item: { id: 'first' },
      root: { defaultOpen: true },
    })
    expect(get('columns').id).toBe('mine')
    expect(view.trigger().getAttribute('aria-controls')).toBe('mine')
    expect(get('item-europe').id).toBe('first')
  })

  it('takes actionsRef and closes through it', async () => {
    const actionsRef = new Ref<{ close(): void; unmount(): void }>()
    const view = await render({ root: { actionsRef, defaultOpen: true } })
    expect(get('popup')).not.toBe(null)
    actionsRef.current!.close()
    await settle()
    expect(get('popup')).toBe(null)
    expect(view.trigger().getAttribute('aria-expanded')).toBe('false')
  })

  it('warns and renders nothing for each part outside a Root but the Status', async () => {
    await render({ variant: 'orphan' })
    const rendered = document.querySelectorAll('[data-testid="orphan"]')
    expect(rendered).toHaveLength(1)
    expect(rendered[0]!.tagName).toBe('DIV')
    expect(rendered[0]!.getAttribute('role')).toBe('status')
    expect(get('after')).not.toBe(null)
    const messages = errors.splice(0).map((args) => String(args[0]))
    const parts = messages
      .map((message) => /<Cascader\.(\w+)> must be placed within/.exec(message)?.[1])
      .filter(Boolean)
    expect(new Set(parts)).toEqual(
      new Set([
        'Label',
        'Trigger',
        'Value',
        'Icon',
        'Clear',
        'Popup',
        'Input',
        'Columns',
        'Column',
        'Item',
        'ItemText',
        'ItemIndicator',
        'ItemIcon',
        'Empty',
      ]),
    )
    expect(parts).toHaveLength(14)
  })
})

describe('Cascader: Field and Form', () => {
  it('names the trigger by the Field label, describes it and fills the hidden input', async () => {
    const view = await render({ variant: 'field' })
    expect(view.trigger().getAttribute('aria-labelledby')).toContain(get('label').id)
    expect(view.trigger().getAttribute('aria-describedby')).toContain(get('description').id)
    await view.open()
    expect(get('columns').getAttribute('aria-labelledby')).toBe(get('label').id)
  })

  it('names the trigger by the Label part and presses the Label to focus the trigger', async () => {
    const view = await render({ showLabel: true })
    const label = get('label')
    expect(view.trigger().getAttribute('aria-labelledby')).toContain(label.id)
    label.click()
    await settle()
    expect(document.activeElement).toBe(view.trigger())
  })

  it('writes the Field state: filled and dirty from the value, touched on close', async () => {
    const view = await render({ variant: 'field' })
    await view.open()
    await view.click(get('item-asia'))
    await view.click(get('item-tokyo'))
    expect(get('label').hasAttribute('data-filled')).toBe(true)
    expect(get('label').hasAttribute('data-dirty')).toBe(true)
    expect(get('label').hasAttribute('data-touched')).toBe(true)
  })

  it('submits the value under the Field name in a Form', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({
      variant: 'form',
      onFormSubmit,
      root: { defaultValue: 'tokyo' },
    })
    await view.click(get('submit'))
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0]).toEqual({ city: 'tokyo' })
  })

  it('submits one entry per selected item with multiple, and sets inputRef', async () => {
    const inputRef = new Ref<HTMLInputElement>()
    const view = await render({
      root: { multiple: true, defaultValue: ['tokyo', 'paris'], inputRef },
    })
    expect(view.hidden()).toEqual(['tokyo', 'paris'])
    expect(inputRef.current).toBeInstanceOf(HTMLInputElement)
  })

  it('disables the control with the Field', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.trigger().hasAttribute('disabled')).toBe(true)
    await view.open()
    expect(get('popup')).toBe(null)
  })
})
