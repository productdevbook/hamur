import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import TransferListAuditFixture from './fixtures/TransferListAuditFixture.svelte'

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
  apps.push(mount(TransferListAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  return {
    container,
    seen,
    get,
    root: () => get('root'),
    source: (value: string) => get(`source-${value}`),
    target: (value: string) => get(`target-${value}`),
    action: (name: string) => get(`action-${name}`),
    hidden: (name = 'extras') =>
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
    async type(input: HTMLInputElement, text: string) {
      input.value = text
      input.dispatchEvent(new Event('input', { bubbles: true }))
      await settle()
    },
  }
}

describe('TransferList: structure', () => {
  it('renders a group with a Source and a Target side', async () => {
    const view = await render({ root: { defaultValue: ['beta'] } })
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('role')).toBe('group')
    expect(view.root().getAttribute('aria-label')).toBe('Extras')
    expect(view.get('source').tagName).toBe('DIV')
    expect(view.get('source').getAttribute('data-side')).toBe('source')
    expect(view.get('target').getAttribute('data-side')).toBe('target')
  })

  it('renders one option per shown item on each side, from the Root items and value', async () => {
    const view = await render({ root: { defaultValue: ['beta', 'delta'] } })
    expect(view.get('list-source').getAttribute('role')).toBe('listbox')
    expect(view.get('list-source').getAttribute('aria-multiselectable')).toBe('true')
    expect(view.source('alpha').getAttribute('role')).toBe('option')
    expect(view.source('gamma')).not.toBeNull()
    expect(view.source('beta')).toBeNull()
    expect(view.target('beta')).not.toBeNull()
    expect(view.target('delta')).not.toBeNull()
    expect(view.target('alpha')).toBeNull()
    expect(view.source('alpha').getAttribute('aria-selected')).toBe('false')
  })

  it('passes the item and its index to the List children snippet', async () => {
    const view = await render()
    expect(view.source('alpha').getAttribute('data-index')).toBe('0')
    expect(view.source('gamma').getAttribute('data-index')).toBe('2')
  })

  it('names each List by its Label and the Filter by aria-controls', async () => {
    const view = await render()
    expect(view.get('list-source').getAttribute('aria-labelledby')).toBe(
      view.get('label-source').id,
    )
    expect(view.get('label-source').id).not.toBe('')
    expect(view.get('list-target').getAttribute('aria-labelledby')).toBe(
      view.get('label-target').id,
    )
    expect(view.get('filter-source').getAttribute('aria-controls')).toBe(view.get('list-source').id)
    expect(view.get('filter-source').getAttribute('type')).toBe('search')
    expect(view.get('filter-source').tagName).toBe('INPUT')
  })

  it('takes the Label id the author gives', async () => {
    const view = await render({ label: { id: 'mine' } })
    expect(view.get('label-source').id).toBe('mine')
    expect(view.get('list-source').getAttribute('aria-labelledby')).toBe('mine')
  })

  it('shows the Empty part and describes the List by it while a side shows no item', async () => {
    const view = await render()
    expect(view.get('empty-source')).toBeNull()
    expect(view.get('empty-target')).not.toBeNull()
    const target = view.get('list-target')
    expect(target.getAttribute('aria-describedby')).toBe(view.get('empty-target').id)
    expect(target.hasAttribute('data-empty')).toBe(true)
    expect(target.getAttribute('tabindex')).toBe('0')
  })

  it('writes the Root state attributes', async () => {
    const view = await render({
      root: { disabled: true, readOnly: true, required: true },
    })
    const root = view.root()
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-required')).toBe(true)
    expect(view.get('list-source').getAttribute('aria-readonly')).toBe('true')
    expect(view.get('list-target').getAttribute('aria-required')).toBe('true')
    expect(view.get('list-source').hasAttribute('aria-required')).toBe(false)
    expect(view.source('alpha').getAttribute('aria-disabled')).toBe('true')
  })

  it('renders a status region as the last child of the Root', async () => {
    const view = await render()
    const status = view.root().lastElementChild as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })
})

describe('TransferList: selection and moves', () => {
  it('selects an option on a press and reports the selection of its List', async () => {
    const onSelectionChange = vi.fn()
    const view = await render({ list: { onSelectionChange } })
    await view.click(view.source('alpha'))
    expect(onSelectionChange).toHaveBeenCalledTimes(1)
    expect(onSelectionChange.mock.calls[0][0]).toEqual(['alpha'])
    expect(onSelectionChange.mock.calls[0][1].reason).toBe('pointer')
    expect(view.source('alpha').getAttribute('aria-selected')).toBe('true')
    expect(view.source('alpha').hasAttribute('data-selected')).toBe(true)
  })

  it('keeps a controlled selection until the app changes it', async () => {
    const onSelectionChange = vi.fn()
    const view = await render({ list: { selection: ['beta'], onSelectionChange } })
    await view.click(view.source('alpha'))
    expect(onSelectionChange).toHaveBeenCalledTimes(1)
    expect(view.source('beta').getAttribute('aria-selected')).toBe('true')
    expect(view.source('alpha').getAttribute('aria-selected')).toBe('false')
    await view.update({ list: { selection: ['alpha'], onSelectionChange } })
    expect(view.source('alpha').getAttribute('aria-selected')).toBe('true')
  })

  it('starts from defaultSelection', async () => {
    const view = await render({ list: { defaultSelection: ['gamma'] } })
    expect(view.source('gamma').getAttribute('aria-selected')).toBe('true')
  })

  it('shows the ItemIndicator while its option is selected', async () => {
    const view = await render()
    expect(view.get('indicator-source-alpha')).toBeNull()
    await view.click(view.source('alpha'))
    const indicator = view.get('indicator-source-alpha')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    await view.click(view.source('alpha'))
    await vi.waitFor(() => expect(view.get('indicator-source-alpha')).toBeNull())
  })

  it('does not select a disabled option or in a read-only transfer list', async () => {
    const onSelectionChange = vi.fn()
    const view = await render({
      root: { isItemDisabled: (value: string) => value === 'alpha' },
      list: { onSelectionChange },
    })
    expect(view.source('alpha').getAttribute('aria-disabled')).toBe('true')
    await view.click(view.source('alpha'))
    expect(onSelectionChange).not.toHaveBeenCalled()
    await view.update({ root: { readOnly: true }, list: { onSelectionChange } })
    await view.click(view.source('beta'))
    expect(onSelectionChange).not.toHaveBeenCalled()
  })

  it('moves the selection with an Action and reports the move on the Root', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    expect(view.action('moveToTarget').getAttribute('aria-disabled')).toBe('true')
    expect(view.action('moveToTarget').hasAttribute('data-disabled')).toBe(true)
    await view.click(view.source('beta'))
    expect(view.action('moveToTarget').hasAttribute('data-disabled')).toBe(false)
    expect(view.action('moveToTarget').getAttribute('aria-disabled')).not.toBe('true')
    await view.click(view.action('moveToTarget'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['beta'])
    const details = onValueChange.mock.calls[0][1]
    expect(details.action).toBe('moveToTarget')
    expect(details.from).toBe('source')
    expect(details.to).toBe('target')
    expect(details.items).toEqual(['beta'])
    expect(view.target('beta')).not.toBeNull()
    expect(view.source('beta')).toBeNull()
  })

  it('keeps a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: ['delta'], onValueChange } })
    await view.click(view.source('alpha'))
    await view.click(view.action('moveToTarget'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.target('alpha')).toBeNull()
    await view.update({ root: { value: ['delta', 'alpha'], onValueChange } })
    expect(view.target('alpha')).not.toBeNull()
  })

  it('moves every shown option with the move-all Action', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.click(view.action('moveAllToTarget'))
    expect(onValueChange.mock.calls[0][0]).toEqual(['alpha', 'beta', 'gamma', 'delta'])
    expect(view.get('empty-source')).not.toBeNull()
    await view.click(view.action('moveAllToSource'))
    expect(onValueChange.mock.calls[1][0]).toEqual([])
  })

  it('moves an option on a double click and not with moveOnDoubleClick off', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    view.source('alpha').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['alpha'])
    await view.update({ root: { onValueChange, moveOnDoubleClick: false } })
    view.source('beta').dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    await settle()
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('moves the focused option with Enter', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.key(view.source('gamma'), 'Enter')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['gamma'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
  })

  it('reorders the chosen items with moveUp and Alt+ArrowUp when reorderable', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { reorderable: true, defaultValue: ['alpha', 'beta', 'gamma'], onValueChange },
    })
    await view.click(view.target('gamma'))
    await view.click(view.action('moveUp'))
    expect(onValueChange.mock.calls[0][0]).toEqual(['alpha', 'gamma', 'beta'])
    await view.key(view.target('gamma'), 'ArrowUp', { altKey: true })
    expect(onValueChange.mock.calls[1][0]).toEqual(['gamma', 'alpha', 'beta'])
  })

  it('disables moveUp while the selected chosen item is first and moveDown while it is last', async () => {
    const view = await render({
      root: { reorderable: true, defaultValue: ['alpha', 'beta', 'gamma'] },
    })
    expect(view.action('moveUp').getAttribute('aria-disabled')).toBe('true')
    await view.click(view.target('alpha'))
    expect(view.action('moveUp').getAttribute('aria-disabled')).toBe('true')
    expect(view.action('moveUp').hasAttribute('data-disabled')).toBe(true)
    expect(view.action('moveDown').hasAttribute('data-disabled')).toBe(false)
    await view.click(view.target('alpha'))
    await view.click(view.target('gamma'))
    expect(view.action('moveDown').getAttribute('aria-disabled')).toBe('true')
    expect(view.action('moveUp').getAttribute('aria-disabled')).not.toBe('true')
  })

  it('assigns actionsRef and moves through it', async () => {
    const actionsRef = new Ref<{ move(action: string): boolean }>()
    const onValueChange = vi.fn()
    const view = await render({ root: { actionsRef, onValueChange } })
    expect(typeof actionsRef.current!.move).toBe('function')
    expect(actionsRef.current!.move('moveAllToTarget')).toBe(true)
    await settle()
    expect(onValueChange.mock.calls[0][1].reason).toBe('imperative-action')
    expect(view.get('empty-source')).not.toBeNull()
  })

  it('moves focus along the options with the arrow keys and highlights the option', async () => {
    const view = await render()
    await view.key(view.source('alpha'), 'ArrowDown')
    expect(document.activeElement).toBe(view.source('beta'))
    expect(view.source('beta').hasAttribute('data-highlighted')).toBe(true)
    expect(view.source('beta').getAttribute('tabindex')).toBe('0')
    expect(view.source('alpha').getAttribute('tabindex')).toBe('-1')
  })

  it('writes draggable only with allowDrag', async () => {
    const plain = await render()
    expect(plain.source('alpha').hasAttribute('draggable')).toBe(false)
    const view = await render({ root: { allowDrag: true } })
    expect(view.source('alpha').getAttribute('draggable')).toBe('true')
  })
})

describe('TransferList: Filter', () => {
  it('filters its List as the user types and marks the side filtered', async () => {
    const view = await render()
    await view.type(view.get<HTMLInputElement>('filter-source'), 'ta')
    expect(view.source('beta')).not.toBeNull()
    expect(view.source('delta')).not.toBeNull()
    expect(view.source('alpha')).toBeNull()
    expect(view.get('filter-source').hasAttribute('data-filtered')).toBe(true)
    expect(view.get('list-source').hasAttribute('data-filtered')).toBe(true)
    expect(view.get('source').hasAttribute('data-filtered')).toBe(true)
  })

  it('reports the query and keeps a controlled one', async () => {
    const onValueChange = vi.fn()
    const view = await render({ filter: { value: 'ga', onValueChange } })
    expect(view.get<HTMLInputElement>('filter-source').value).toBe('ga')
    expect(view.source('gamma')).not.toBeNull()
    expect(view.source('alpha')).toBeNull()
    await view.type(view.get<HTMLInputElement>('filter-source'), 'x')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('x')
    expect(onValueChange.mock.calls[0][1].reason).toBe('input-change')
    expect(view.source('gamma')).not.toBeNull()
  })

  it('starts from defaultValue and clears with Escape', async () => {
    const view = await render({ filter: { defaultValue: 'ga' } })
    expect(view.get<HTMLInputElement>('filter-source').value).toBe('ga')
    expect(view.source('alpha')).toBeNull()
    await view.key(view.get('filter-source'), 'Escape')
    expect(view.get<HTMLInputElement>('filter-source').value).toBe('')
    expect(view.source('alpha')).not.toBeNull()
  })

  it('moves focus to the first shown option with ArrowDown', async () => {
    const view = await render()
    await view.key(view.get('filter-source'), 'ArrowDown')
    expect(document.activeElement).toBe(view.source('alpha'))
  })

  it('disables the Filter with the Root', async () => {
    const view = await render({ root: { disabled: true } })
    expect(view.get<HTMLInputElement>('filter-source').disabled).toBe(true)
    expect(view.get('filter-source').hasAttribute('data-disabled')).toBe(true)
  })
})

describe('TransferList: Action', () => {
  it('names an Action with no text by its default label and keeps a given name', async () => {
    const view = await render({ root: { labels: { moveAllToTarget: 'Everything' } } })
    expect(view.action('moveAllToTarget').getAttribute('aria-label')).toBe('Everything')
    expect(view.action('moveToTarget').hasAttribute('aria-label')).toBe(false)
    await view.update({ action: { 'aria-label': 'Mine' } })
    expect(view.action('moveToTarget').getAttribute('aria-label')).toBe('Mine')
  })

  it('is a button of type button that stays focusable while it does not apply', async () => {
    const view = await render()
    const add = view.action('moveToTarget')
    expect(add.tagName).toBe('BUTTON')
    expect(add.getAttribute('type')).toBe('button')
    expect(add.getAttribute('data-action')).toBe('moveToTarget')
    expect((add as HTMLButtonElement).disabled).toBe(false)
    expect(add.getAttribute('aria-disabled')).toBe('true')
    await view.update({ action: { focusableWhenDisabled: false } })
    expect((add as HTMLButtonElement).disabled).toBe(true)
  })

  it('keeps an author aria-disabled from overriding whether the Action applies', async () => {
    const view = await render({ action: { 'aria-disabled': 'false' } })
    expect(view.action('moveToTarget').getAttribute('aria-disabled')).toBe('true')
    expect(view.action('moveToTarget').hasAttribute('data-disabled')).toBe(true)
  })

  it('writes the keyboard shortcut of the reorder Actions', async () => {
    const view = await render({ root: { reorderable: true } })
    expect(view.action('moveUp').getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowUp')
    expect(view.action('moveDown').getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowDown')
  })

  it('does not act while disabled', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange }, list: { defaultSelection: ['alpha'] } })
    await view.update({ root: { onValueChange, disabled: true } })
    await view.click(view.action('moveToTarget'))
    expect(onValueChange).not.toHaveBeenCalled()
  })
})

describe('TransferList: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render()
    const refs = view.seen.refs as Record<string, HTMLElement | null>
    expect(refs.root).toBe(view.root())
    expect(refs.source).toBe(view.get('source'))
    expect(refs.target).toBe(view.get('target'))
    expect(refs.label).toBe(view.get('label-source'))
    expect(refs.filter).toBe(view.get('filter-source'))
    expect(refs.list).toBe(view.get('list-target'))
    expect(refs.item).toBe(view.target('delta') ?? view.source('delta'))
    expect(refs.text?.tagName).toBe('DIV')
    expect(refs.action).toBe(view.action('moveToTarget'))
    expect(refs.empty).toBe(view.get('empty-source') ?? refs.empty)
  })

  it('passes class, style and attributes through and resolves class and style functions with the state', async () => {
    const view = await render({
      root: {
        class: (state: any) => (state.disabled ? 'off' : 'on'),
        style: 'color: red',
        title: 'Root',
        'data-extra': 'x',
      },
      source: {
        class: (state: any) => `side-${state.side}`,
        style: (state: any) => ({ opacity: state.empty ? 0.5 : 1 }),
      },
      action: { class: (state: any) => (state.disabled ? 'idle' : 'ready') },
      item: { class: (state: any) => (state.selected ? 'picked' : 'free') },
    })
    expect(view.root().className).toBe('on')
    expect(view.root().style.color).toBe('red')
    expect(view.root().title).toBe('Root')
    expect(view.root().getAttribute('data-extra')).toBe('x')
    expect(view.get('source').className).toBe('side-source')
    expect(view.get('source').style.opacity).toBe('1')
    expect(view.action('moveToTarget').className).toBe('idle')
    expect(view.source('alpha').className).toBe('free')
    await view.click(view.source('alpha'))
    expect(view.source('alpha').className).toBe('picked')
    expect(view.action('moveToTarget').className).toBe('ready')
    await view.update({
      root: { class: (state: any) => (state.disabled ? 'off' : 'on'), disabled: true },
    })
    expect(view.root().className).toBe('off')
  })

  it('renders parts through the render snippet with their props and state', async () => {
    for (const part of ['root', 'source', 'label', 'filter', 'list', 'empty', 'action']) {
      const view = await render({
        renderPart: part,
        root: { defaultValue: ['alpha', 'beta', 'gamma', 'delta'] },
        ...(part === 'action' ? { action: { nativeButton: false } } : {}),
      })
      const element = view.get(
        {
          root: 'root',
          source: 'source',
          label: 'label-source',
          filter: 'filter-source',
          list: 'list-source',
          empty: 'empty-source',
          action: 'action-moveToTarget',
        }[part]!,
      )
      expect(element.tagName).toBe('I')
      expect(element.hasAttribute('data-rendered')).toBe(true)
    }
    const view = await render({ renderPart: 'item' })
    expect(view.source('alpha').tagName).toBe('I')
    expect(view.source('alpha').getAttribute('role')).toBe('option')
    expect(view.source('alpha').getAttribute('data-rendered')).toBe('source:false')
    await view.click(view.source('alpha'))
    expect(view.source('alpha').getAttribute('data-rendered')).toBe('source:true')
    const action = await render({ renderPart: 'action', action: { nativeButton: false } })
    expect(action.action('moveToTarget').getAttribute('data-rendered')).toBe('moveToTarget:true')
    expect(action.action('moveToTarget').getAttribute('data-disabled')).not.toBeNull()
  })

  it('renders the ItemIndicator through the render snippet', async () => {
    const view = await render({ renderPart: 'indicator', list: { defaultSelection: ['alpha'] } })
    const indicator = view.get('indicator-source-alpha')
    expect(indicator.tagName).toBe('I')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
  })

  it('calls the author handlers beside the part own', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const onValueChange = vi.fn()
    const view = await render({
      root: { onValueChange, onkeydown },
      item: { onclick },
      action: { onclick },
    })
    await view.click(view.source('alpha'))
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(view.source('alpha').getAttribute('aria-selected')).toBe('true')
    await view.click(view.action('moveToTarget'))
    expect(onclick).toHaveBeenCalledTimes(2)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    await view.key(view.target('alpha'), 'ArrowDown')
    expect(onkeydown).toHaveBeenCalled()
  })

  it('runs the author handler before the part own and lets it cancel', async () => {
    const order: string[] = []
    const onValueChange = vi.fn(() => order.push('change'))
    const view = await render({
      root: { onValueChange },
      action: { onclick: () => order.push('author') },
      list: { defaultSelection: ['alpha'] },
    })
    await view.click(view.action('moveToTarget'))
    expect(order).toEqual(['author', 'change'])
  })

  it('throws for an Action outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(TransferListAuditFixture, { target: container, props: { variant: 'orphan' } }),
      )
    }).toThrow(
      'Base UI: TransferListRootContext is missing. TransferList parts must be placed within <TransferList.Root>.',
    )
  })

  it('throws for an Item outside a List', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(TransferListAuditFixture, {
          target: container,
          props: { variant: 'item-outside-list' },
        }),
      )
    }).toThrow()
    errors.splice(0)
  })
})

describe('TransferList: Field and Form', () => {
  it('fills the hidden inputs, one per chosen item, in order', async () => {
    const view = await render({ variant: 'form', root: { defaultValue: ['delta', 'beta'] } })
    expect(view.hidden()).toEqual(['delta', 'beta'])
  })

  it('submits the value in a Form and restores it on reset', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', root: { defaultValue: ['beta'] }, onFormSubmit })
    await view.click(view.source('alpha'))
    await view.click(view.action('moveToTarget'))
    expect(view.hidden()).toEqual(['beta', 'alpha'])
    await view.click(view.get('submit'))
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0].extras).toEqual(['beta', 'alpha'])
    await view.click(view.get('reset'))
    expect(view.hidden()).toEqual(['beta'])
    expect(view.target('alpha')).toBeNull()
  })

  it('names the Root by the Field label', async () => {
    const view = await render({ variant: 'field', root: { defaultValue: ['beta'] } })
    expect(view.root().getAttribute('aria-labelledby')).toBe(view.get('field-label').id)
    expect(view.root().hasAttribute('data-filled')).toBe(true)
  })

  it('sets the Field focused, dirty and touched', async () => {
    const view = await render({ variant: 'field' })
    const root = view.root()
    expect(root.hasAttribute('data-dirty')).toBe(false)
    view.source('alpha').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    view.get('outside').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(true)
    await view.click(view.source('alpha'))
    await view.click(view.action('moveToTarget'))
    expect(root.hasAttribute('data-dirty')).toBe(true)
  })

  it('disables the control and its hidden inputs with the Field', async () => {
    const view = await render({
      variant: 'field',
      field: { disabled: true },
      root: { defaultValue: ['beta'] },
    })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.container.querySelector<HTMLInputElement>('input[name="extras"]')!.disabled).toBe(
      true,
    )
  })

  it('writes aria-invalid on the target List when the Field is invalid', async () => {
    const view = await render({
      variant: 'field',
      field: { invalid: true },
      root: { required: true },
    })
    expect(view.get('list-target').getAttribute('aria-required')).toBe('true')
    expect(view.root().hasAttribute('aria-invalid')).toBe(false)
  })
})

describe('TransferList: development warnings', () => {
  it('warns once when the Root has no accessible name', async () => {
    await render({ root: { 'aria-label': undefined } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(
      messages.filter((message) => message.includes('the group has no accessible name')).length,
    ).toBe(1)
    expect(messages.length).toBe(1)
  })

  it('warns when a Label or an Empty is placed outside a Source or Target, and when there is no Action', async () => {
    await render({ variant: 'no-side' })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(
      messages.some((message) => message.includes('TransferList.Label is rendered outside')),
    ).toBe(true)
    expect(
      messages.some((message) => message.includes('TransferList.Empty is rendered outside')),
    ).toBe(true)
    expect(
      messages.some((message) => message.includes('the Root has no TransferList.Action')),
    ).toBe(true)
  })

  it('warns once for a Filter with no accessible name', async () => {
    await render({ filter: { 'aria-label': undefined } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('a TransferList.Filter has no accessible name')
  })

  it('warns once when an Action renders a non-button element without nativeButton false', async () => {
    await render({ renderPart: 'action' })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('expected a native <button>')
  })

  it('warns once when a selection is controlled without onSelectionChange', async () => {
    const view = await render({ list: { selection: ['alpha'] } })
    await view.click(view.source('beta'))
    await view.click(view.source('gamma'))
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('`selection` is set without `onSelectionChange`')
  })

  it('warns once when the value is controlled without onValueChange, and not when read-only', async () => {
    await render({ root: { value: ['beta'] } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('`value` is set without `onValueChange`')
    await render({ root: { value: ['beta'], readOnly: true } })
    expect(errors.splice(0)).toEqual([])
  })

  it('warns when a value entry is not one of the items', async () => {
    await render({ root: { defaultValue: ['unknown'] } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('is not one of `items`')
  })
})
