import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import TreeAuditFixture from './fixtures/TreeAuditFixture.svelte'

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

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const seen: Record<string, any> = {}
  const current = $state({
    record: (name: string, value: unknown) => (seen[name] = value),
    ...props,
  })
  apps.push(mount(TreeAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  return {
    container,
    seen,
    get,
    root: () => get('root'),
    item: (value: string) => get(`item-${value}`),
    hidden: (name = 'file') =>
      [...container.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].map(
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
    async key(element: HTMLElement, key: string, init: KeyboardEventInit = {}) {
      element.focus()
      element.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
    },
  }
}

describe('Tree: structure', () => {
  it('renders a tree of items with their levels, positions and names', async () => {
    const view = await render({ root: { defaultExpanded: ['docs'] } })
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('role')).toBe('tree')
    expect(view.root().getAttribute('aria-label')).toBe('Files')
    const docs = view.item('docs')
    expect(docs.tagName).toBe('DIV')
    expect(docs.getAttribute('role')).toBe('treeitem')
    expect(docs.getAttribute('aria-level')).toBe('1')
    expect(docs.getAttribute('aria-posinset')).toBe('1')
    expect(docs.getAttribute('aria-setsize')).toBe('3')
    expect(view.item('readme').getAttribute('aria-level')).toBe('2')
    expect(view.item('guide').getAttribute('aria-posinset')).toBe('2')
    expect(view.item('guide').getAttribute('aria-setsize')).toBe('2')
    expect(docs.getAttribute('aria-labelledby')).toBe(view.get('content-docs').id)
    expect(view.get('content-docs').id).not.toBe('')
    expect(view.get('content-readme').style.getPropertyValue('--tree-item-level')).toBe('2')
    expect(view.get('text-docs').tagName).toBe('SPAN')
  })

  it('renders the Group as a group inside its item only while the item is open', async () => {
    const view = await render()
    expect(view.get('group-docs')).toBeNull()
    expect(view.item('docs').getAttribute('aria-expanded')).toBe('false')
    expect(view.item('license').hasAttribute('aria-expanded')).toBe(false)
    await view.click(view.get('toggle-docs'))
    const group = view.get('group-docs')
    expect(group.tagName).toBe('DIV')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.parentElement).toBe(view.item('docs'))
    expect(group.hasAttribute('data-open')).toBe(true)
    expect(view.item('docs').getAttribute('aria-expanded')).toBe('true')
  })

  it('keeps a closed Group in the DOM, hidden, with keepMounted', async () => {
    const view = await render({ group: { keepMounted: true } })
    const group = view.get('group-docs')
    expect(group).not.toBeNull()
    expect(group.hasAttribute('hidden')).toBe(true)
    expect(group.hasAttribute('data-closed')).toBe(true)
    expect(view.item('readme').closest('[hidden]')).toBe(group)
  })

  it('renders the Toggle for a parent only, and for a leaf with keepMounted', async () => {
    const view = await render()
    const toggle = view.get('toggle-docs')
    expect(toggle.tagName).toBe('SPAN')
    expect(toggle.getAttribute('aria-hidden')).toBe('true')
    expect(view.get('toggle-license')).toBeNull()
    await view.update({ toggle: { keepMounted: true } })
    expect(view.get('toggle-license').hasAttribute('data-leaf')).toBe(true)
    expect(view.get('toggle-docs').hasAttribute('data-expanded')).toBe(false)
  })

  it('renders a status region as the next sibling of the Root', async () => {
    const view = await render()
    const status = view.root().nextElementSibling as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('renders the Empty part only while there are no items', async () => {
    const view = await render()
    expect(view.get('empty')).toBeNull()
    expect(view.root().hasAttribute('data-empty')).toBe(false)
    await view.update({ data: [] })
    expect(view.get('empty').textContent).toBe('Nothing here')
    expect(view.root().hasAttribute('data-empty')).toBe(true)
  })

  it('keeps one tab stop on the first item', async () => {
    const view = await render()
    expect(view.item('docs').getAttribute('tabindex')).toBe('0')
    expect(view.item('src').getAttribute('tabindex')).toBe('-1')
  })

  it('writes the Root state attributes', async () => {
    const view = await render({
      root: {
        multiple: true,
        cascade: true,
        readOnly: true,
        required: true,
        orientation: 'horizontal',
      },
    })
    const root = view.root()
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.getAttribute('aria-orientation')).toBe('horizontal')
    expect(root.getAttribute('aria-required')).toBe('true')
    expect(root.hasAttribute('data-multiple')).toBe(true)
    expect(root.hasAttribute('data-cascade')).toBe(true)
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('marks a disabled item and a disabled tree', async () => {
    const view = await render({ item: { disabled: true } })
    expect(view.item('docs').getAttribute('aria-disabled')).toBe('true')
    expect(view.item('docs').hasAttribute('data-disabled')).toBe(true)
    await view.update({ item: {}, root: { disabled: true } })
    expect(view.root().getAttribute('aria-disabled')).toBe('true')
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
  })
})

describe('Tree: expansion', () => {
  it('opens and closes an item with its Toggle and reports the expansion', async () => {
    const onExpandedChange = vi.fn()
    const view = await render({ root: { onExpandedChange } })
    await view.click(view.get('toggle-docs'))
    expect(onExpandedChange).toHaveBeenCalledTimes(1)
    expect(onExpandedChange.mock.calls[0][0]).toEqual(['docs'])
    expect(onExpandedChange.mock.calls[0][1].reason).toBe('pointer')
    expect(onExpandedChange.mock.calls[0][1].item).toBe('docs')
    expect(onExpandedChange.mock.calls[0][1].open).toBe(true)
    expect(view.get('group-docs')).not.toBeNull()
    expect(view.get('toggle-docs').hasAttribute('data-expanded')).toBe(true)
    expect(view.item('docs').hasAttribute('data-expanded')).toBe(true)
    await view.click(view.get('toggle-docs'))
    await vi.waitFor(() => expect(view.get('group-docs')).toBeNull())
  })

  it('opens with ArrowRight and closes with ArrowLeft', async () => {
    const view = await render()
    await view.key(view.item('docs'), 'ArrowRight')
    expect(view.item('docs').getAttribute('aria-expanded')).toBe('true')
    await view.key(view.item('docs'), 'ArrowRight')
    expect(document.activeElement).toBe(view.item('readme'))
    await view.key(view.item('readme'), 'ArrowLeft')
    expect(document.activeElement).toBe(view.item('docs'))
    await view.key(view.item('docs'), 'ArrowLeft')
    expect(view.item('docs').getAttribute('aria-expanded')).toBe('false')
  })

  it('keeps a controlled expansion until the app changes it', async () => {
    const onExpandedChange = vi.fn()
    const view = await render({ root: { expanded: [], onExpandedChange } })
    await view.click(view.get('toggle-docs'))
    expect(onExpandedChange).toHaveBeenCalledTimes(1)
    expect(view.get('group-docs')).toBeNull()
    await view.update({ root: { expanded: ['docs'], onExpandedChange } })
    expect(view.get('group-docs')).not.toBeNull()
  })

  it('moves focus along the visible items with the arrow keys, Home and End', async () => {
    const view = await render({ root: { defaultExpanded: ['docs'] } })
    await view.key(view.item('docs'), 'ArrowDown')
    expect(document.activeElement).toBe(view.item('readme'))
    expect(view.item('readme').hasAttribute('data-highlighted')).toBe(true)
    await view.key(view.item('readme'), 'End')
    expect(document.activeElement).toBe(view.item('license'))
    await view.key(view.item('license'), 'Home')
    expect(document.activeElement).toBe(view.item('docs'))
  })

  it('reveals the group of a loaded branch with loadChildren and marks it loading', async () => {
    let resolve!: () => void
    const loadChildren = vi.fn(() => new Promise<void>((done) => (resolve = done)))
    const view = await render({
      data: [{ value: 'remote' }],
      item: { expandable: true },
      root: { loadChildren },
    })
    await view.click(view.get('toggle-remote'))
    expect(loadChildren).toHaveBeenCalledTimes(1)
    expect(view.item('remote').getAttribute('aria-busy')).toBe('true')
    expect(view.item('remote').hasAttribute('data-loading')).toBe(true)
    resolve()
    await settle()
    expect(view.item('remote').hasAttribute('aria-busy')).toBe(false)
  })
})

describe('Tree: selection', () => {
  it('selects an item on a press and reports the value with the pointer reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    expect(view.item('license').getAttribute('aria-selected')).toBe('false')
    await view.click(view.item('license'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('license')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(onValueChange.mock.calls[0][1].item).toBe('license')
    expect(view.item('license').getAttribute('aria-selected')).toBe('true')
    expect(view.item('license').hasAttribute('data-selected')).toBe(true)
    expect(view.get('content-license').hasAttribute('data-selected')).toBe(true)
  })

  it('selects several items with multiple and reports the array', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { multiple: true, onValueChange } })
    await view.click(view.item('license'))
    await view.click(view.item('src'))
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['license', 'src'])
  })

  it('keeps a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: 'license', onValueChange } })
    await view.click(view.item('src'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.item('license').getAttribute('aria-selected')).toBe('true')
    expect(view.item('src').getAttribute('aria-selected')).toBe('false')
    await view.update({ root: { value: 'src', onValueChange } })
    expect(view.item('src').getAttribute('aria-selected')).toBe('true')
  })

  it('does not select a disabled item or in a read-only tree', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange, readOnly: true } })
    await view.click(view.item('license'))
    expect(onValueChange).not.toHaveBeenCalled()
    await view.update({ root: { onValueChange }, item: { disabled: true } })
    await view.click(view.item('license'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('shows the ItemIndicator while its item is selected', async () => {
    const view = await render({ root: { defaultValue: 'license' } })
    const indicator = view.get('indicator-license')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    expect(indicator.hasAttribute('data-selected')).toBe(true)
    expect(view.get('indicator-src')).toBeNull()
    await view.click(view.item('src'))
    await vi.waitFor(() => expect(view.get('indicator-license')).toBeNull())
    expect(view.get('indicator-src')).not.toBeNull()
  })

  it('keeps the ItemIndicator mounted with keepMounted', async () => {
    const view = await render({ indicator: { keepMounted: true } })
    expect(view.get('indicator-license')).not.toBeNull()
    expect(view.get('indicator-license').hasAttribute('data-selected')).toBe(false)
  })

  it('checks the descendants of a parent with cascade and shows it mixed', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { multiple: true, cascade: true, defaultExpanded: ['docs'], onValueChange },
    })
    expect(view.item('docs').getAttribute('aria-checked')).toBe('false')
    expect(view.item('docs').hasAttribute('aria-selected')).toBe(false)
    await view.click(view.item('readme'))
    expect(view.item('docs').getAttribute('aria-checked')).toBe('mixed')
    expect(view.get('content-docs').hasAttribute('data-indeterminate')).toBe(true)
    expect(view.get('indicator-docs').hasAttribute('data-indeterminate')).toBe(true)
    await view.click(view.item('guide'))
    expect(view.item('docs').getAttribute('aria-checked')).toBe('true')
    expect(view.get('indicator-docs').hasAttribute('data-checked')).toBe(true)
  })

  it('assigns actionsRef and starts a move through it', async () => {
    const actionsRef = new Ref<any>()
    const view = await render({ root: { allowMove: true, actionsRef } })
    expect(typeof actionsRef.current.startMove).toBe('function')
    expect(typeof actionsRef.current.completeMove).toBe('function')
    expect(typeof actionsRef.current.cancelMove).toBe('function')
    view.item('license').focus()
    actionsRef.current.startMove()
    await settle()
    expect(view.root().hasAttribute('data-moving')).toBe(true)
    actionsRef.current.cancelMove()
    await settle()
    expect(view.root().hasAttribute('data-moving')).toBe(false)
  })

  it('follows highlightedValue while focus is inside the tree', async () => {
    const view = await render({ root: { highlightedValue: 'docs' } })
    view.item('docs').focus()
    await settle()
    await view.update({ root: { highlightedValue: 'license' } })
    expect(document.activeElement).toBe(view.item('license'))
  })
})

describe('Tree: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render({
      data: [{ value: 'docs', children: [{ value: 'readme' }] }],
      root: { defaultExpanded: ['docs'], defaultValue: 'readme' },
      showEmpty: false,
    })
    const refs = view.seen.refs
    expect(refs.root).toBe(view.root())
    expect(refs.item).toBe(view.item('readme'))
    expect(refs.content).toBe(view.get('content-readme'))
    expect(refs.toggle).toBe(view.get('toggle-docs'))
    expect(refs.text).toBe(view.get('text-readme'))
    expect(refs.indicator).toBe(view.get('indicator-readme'))
    expect(refs.group).toBe(view.get('group-docs'))
    const empty = await render({ data: [] })
    expect(empty.seen.refs.empty).toBe(empty.get('empty'))
  })

  it('passes class, style and attributes through and resolves class and style functions with the state', async () => {
    const view = await render({
      root: {
        class: (state: any) => (state.multiple ? 'is-multiple' : 'is-single'),
        style: (state: any) => (state.multiple ? undefined : 'color: red'),
        'data-extra': 'x',
        title: 'Root',
      },
      item: { class: (state: any) => (state.selected ? 'on' : 'off'), style: 'opacity: 0.5' },
      content: { class: ['a', { b: true }] },
      group: { keepMounted: true, class: (state: any) => (state.open ? 'open' : 'shut') },
    })
    expect(view.root().className).toBe('is-single')
    expect(view.root().style.color).toBe('red')
    expect(view.root().getAttribute('data-extra')).toBe('x')
    expect(view.root().title).toBe('Root')
    expect(view.item('license').className).toBe('off')
    expect(view.item('license').style.opacity).toBe('0.5')
    expect(view.get('content-license').className).toBe('a b')
    expect(view.get('group-docs').className).toBe('shut')
    await view.click(view.item('license'))
    expect(view.item('license').className).toBe('on')
    await view.click(view.get('toggle-docs'))
    expect(view.get('group-docs').className).toBe('open')
  })

  it('renders a part through the render snippet with its props and state', async () => {
    for (const part of ['root', 'item', 'content', 'toggle']) {
      const view = await render({ renderPart: part })
      const element = view.get(part === 'root' ? 'root' : `${part}-docs`)
      expect(element.tagName).toBe('I')
      expect(element.hasAttribute('data-rendered')).toBe(true)
    }
    const view = await render({ renderPart: 'item' })
    expect(view.item('docs').getAttribute('role')).toBe('treeitem')
    expect(view.item('docs').getAttribute('aria-expanded')).toBe('false')
    expect(view.item('docs').getAttribute('data-rendered')).toBe('false')
    await view.click(view.item('docs'))
    expect(view.item('docs').getAttribute('data-rendered')).toBe('true')
  })

  it('renders the Group and the ItemIndicator through the render snippet', async () => {
    const view = await render({
      renderPart: 'group',
      root: { defaultExpanded: ['docs'] },
    })
    const group = view.get('group-docs')
    expect(group.tagName).toBe('I')
    expect(group.getAttribute('role')).toBe('group')
    expect(group.getAttribute('data-rendered')).toBe('true')
    const selected = await render({ renderPart: 'indicator', root: { defaultValue: 'license' } })
    expect(selected.get('indicator-license').tagName).toBe('I')
    expect(selected.get('indicator-license').getAttribute('aria-hidden')).toBe('true')
  })

  it('calls the author handlers of the Root and the Item beside the part own', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange, onkeydown }, item: { onclick } })
    await view.click(view.item('license'))
    expect(onclick).toHaveBeenCalled()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    await view.key(view.item('license'), 'ArrowUp')
    expect(onkeydown).toHaveBeenCalled()
    expect(document.activeElement).toBe(view.item('src'))
  })

  it('throws for an Item outside a Root and an ItemText outside an Item', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(TreeAuditFixture, { target: container, props: { variant: 'orphan' } }))
    }).toThrow('Base UI: TreeRootContext is missing. Tree parts must be placed within <Tree.Root>.')
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(TreeAuditFixture, { target: container, props: { variant: 'text-outside' } }))
    }).toThrow(
      'Base UI: TreeItemContext is missing. Tree item parts must be placed within <Tree.Item>.',
    )
  })
})

describe('Tree: Field and Form', () => {
  it('names the Root by the Field label and fills the hidden input', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: 'license' } })
    const root = view.root()
    expect(root.getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(view.hidden()).toEqual(['license'])
    expect(root.hasAttribute('data-filled')).toBe(true)
  })

  it('sets the Field focused, dirty and touched', async () => {
    const view = await render({ variant: 'field' })
    const root = view.root()
    expect(root.hasAttribute('data-dirty')).toBe(false)
    view.item('docs').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    await view.click(view.item('license'))
    expect(root.hasAttribute('data-dirty')).toBe(true)
    view.get('outside').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(true)
  })

  it('does not touch the Field while focus moves inside the Root', async () => {
    const view = await render({ variant: 'field' })
    view.item('docs').focus()
    await settle()
    view.item('src').focus()
    await settle()
    expect(view.root().hasAttribute('data-touched')).toBe(false)
    expect(view.root().hasAttribute('data-focused')).toBe(true)
  })

  it('disables the control with the Field', async () => {
    const view = await render({
      variant: 'field',
      field: { disabled: true },
      root: { defaultValue: 'license' },
    })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.root().getAttribute('aria-disabled')).toBe('true')
    expect(view.container.querySelector<HTMLInputElement>('input[name="file"]')!.disabled).toBe(
      true,
    )
  })

  it('submits the value in a Form and restores it on reset', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', root: { defaultValue: 'src' }, onFormSubmit })
    await view.click(view.item('license'))
    expect(view.item('license').getAttribute('aria-selected')).toBe('true')
    await view.click(view.get('submit'))
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0].file).toBe('license')
    await view.click(view.get('reset'))
    expect(view.item('src').getAttribute('aria-selected')).toBe('true')
  })

  it('submits one entry per checked item with multiple', async () => {
    const view = await render({
      variant: 'form',
      root: { multiple: true, defaultValue: ['src', 'license'] },
    })
    expect(view.hidden()).toEqual(['src', 'license'])
  })
})

describe('Tree: development warnings', () => {
  it('warns once when the Root has no accessible name', async () => {
    await render({ variant: 'unnamed' })
    await new Promise((resolve) => setTimeout(resolve, 20))
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('Tree')
  })

  it('warns when cascade has no multiple', async () => {
    await render({ root: { cascade: true } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.some((message) => message.includes('cascade'))).toBe(true)
  })

  it('warns when a Group is not inside an Item', async () => {
    await render({ variant: 'group-outside' })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(
      messages.some((message) => message.includes('must be placed inside a <Tree.Item>')),
    ).toBe(true)
  })

  it('warns when two items share a value', async () => {
    await render({
      data: [{ value: 'a' }, { value: 'b' }].map((entry) => ({ ...entry })),
      item: { value: 'same' },
    })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.some((message) => message.includes('same `value`'))).toBe(true)
  })
})
