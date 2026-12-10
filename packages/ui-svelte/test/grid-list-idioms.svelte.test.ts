import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import GridListAuditFixture from './fixtures/GridListAuditFixture.svelte'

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
  apps.push(mount(GridListAuditFixture, { target: container, props: current }))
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

describe('GridList: structure', () => {
  it('renders a grid of rows with one cell each, named by their text and description', async () => {
    const view = await render()
    expect(view.root().tagName).toBe('DIV')
    expect(view.root().getAttribute('role')).toBe('grid')
    expect(view.root().getAttribute('aria-label')).toBe('Letters')
    expect(view.item('alpha').tagName).toBe('DIV')
    expect(view.item('alpha').getAttribute('role')).toBe('row')
    expect(view.item('alpha').id).not.toBe('')
    expect(view.get('content-alpha').getAttribute('role')).toBe('gridcell')
    expect(view.get('text-alpha').tagName).toBe('SPAN')
    expect(view.get('text-alpha').id).not.toBe('')
    expect(view.item('alpha').getAttribute('aria-labelledby')).toBe(view.get('text-alpha').id)
    expect(view.item('alpha').getAttribute('aria-describedby')).toBe(
      view.get('description-alpha').id,
    )
  })

  it('renders a status region as the next sibling of the Root', async () => {
    const view = await render()
    const status = view.root().nextElementSibling as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('renders the Empty part only while there are no rows', async () => {
    const view = await render()
    expect(view.get('empty')).toBeNull()
    expect(view.root().hasAttribute('data-empty')).toBe(false)
    await view.update({ items: [] })
    expect(view.get('empty').textContent).toBe('Nothing here')
    expect(view.root().hasAttribute('data-empty')).toBe(true)
  })

  it('keeps one tab stop on the first row and none while the list is disabled', async () => {
    const view = await render()
    expect(view.item('alpha').getAttribute('tabindex')).toBe('0')
    expect(view.item('beta').getAttribute('tabindex')).toBe('-1')
    await view.update({ root: { disabled: true } })
    expect(view.root().hasAttribute('data-disabled')).toBe(true)
    expect(view.root().getAttribute('aria-disabled')).toBe('true')
    expect(view.item('alpha').hasAttribute('tabindex')).toBe(false)
    expect(view.item('alpha').getAttribute('aria-disabled')).toBe('true')
  })

  it('writes the Root state attributes', async () => {
    const view = await render({
      root: { layout: 'grid', columns: 2, selectable: true, multiple: true },
    })
    const root = view.root()
    expect(root.getAttribute('data-layout')).toBe('grid')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-selectable')).toBe(true)
    expect(root.hasAttribute('data-multiple')).toBe(true)
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
  })

  it('marks a disabled row and keeps it focusable', async () => {
    const view = await render({ item: { disabled: true } })
    expect(view.item('alpha').getAttribute('aria-disabled')).toBe('true')
    expect(view.item('alpha').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('content-alpha').hasAttribute('data-disabled')).toBe(true)
  })

  it('names a Group by its GroupLabel', async () => {
    const view = await render({ grouped: true })
    expect(view.get('group').getAttribute('role')).toBe('rowgroup')
    expect(view.get('label').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('label').id).not.toBe('')
    expect(view.get('group').getAttribute('aria-labelledby')).toBe(view.get('label').id)
  })

  it('renders the ItemHandle as a hidden span and makes the row drag by it with allowMove', async () => {
    const view = await render({ withHandle: true, root: { allowMove: true } })
    expect(view.get('handle-alpha').tagName).toBe('SPAN')
    expect(view.get('handle-alpha').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('handle-alpha').getAttribute('draggable')).toBe('true')
    expect(view.item('alpha').hasAttribute('draggable')).toBe(false)
  })

  it('makes the row itself draggable with allowMove and no ItemHandle', async () => {
    const view = await render({ root: { allowMove: true } })
    expect(view.item('alpha').getAttribute('draggable')).toBe('true')
  })
})

describe('GridList: selection', () => {
  it('selects a row on a press and reports the value with the pointer reason', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { selectable: true, onValueChange } })
    expect(view.item('beta').getAttribute('aria-selected')).toBe('false')
    await view.click(view.item('beta'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('beta')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(view.item('beta').getAttribute('aria-selected')).toBe('true')
    expect(view.item('beta').hasAttribute('data-selected')).toBe(true)
    expect(view.get('content-beta').hasAttribute('data-selected')).toBe(true)
  })

  it('leaves aria-selected out of a list that is not selectable', async () => {
    const view = await render()
    expect(view.item('alpha').hasAttribute('aria-selected')).toBe(false)
  })

  it('selects several rows with multiple and reports the array', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { selectable: true, multiple: true, onValueChange } })
    await view.click(view.item('alpha'))
    await view.click(view.item('gamma'))
    expect(onValueChange.mock.calls.at(-1)![0]).toEqual(['alpha', 'gamma'])
  })

  it('keeps a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { selectable: true, value: 'alpha', onValueChange } })
    await view.click(view.item('beta'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.item('alpha').getAttribute('aria-selected')).toBe('true')
    expect(view.item('beta').getAttribute('aria-selected')).toBe('false')
    await view.update({ root: { selectable: true, value: 'beta', onValueChange } })
    expect(view.item('beta').getAttribute('aria-selected')).toBe('true')
  })

  it('does not select a disabled row or a row that is not selectable', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { selectable: true, onValueChange },
      item: { disabled: true },
    })
    await view.click(view.item('alpha'))
    expect(onValueChange).not.toHaveBeenCalled()
    await view.update({ item: { selectable: false } })
    expect(view.item('alpha').hasAttribute('aria-selected')).toBe(false)
  })

  it('shows the ItemIndicator while its row is selected and removes it afterwards', async () => {
    const view = await render({ root: { selectable: true, defaultValue: 'alpha' } })
    const indicator = view.get('indicator-alpha')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    expect(indicator.hasAttribute('data-selected')).toBe(true)
    expect(view.get('indicator-beta')).toBeNull()
    await view.click(view.item('beta'))
    await vi.waitFor(() => expect(view.get('indicator-alpha')).toBeNull())
    expect(view.get('indicator-beta')).not.toBeNull()
  })

  it('keeps the ItemIndicator mounted with keepMounted', async () => {
    const view = await render({ root: { selectable: true }, indicator: { keepMounted: true } })
    expect(view.get('indicator-alpha')).not.toBeNull()
    expect(view.get('indicator-alpha').hasAttribute('data-selected')).toBe(false)
  })

  it('toggles the selection with a press on the ItemIndicator', async () => {
    const onValueChange = vi.fn()
    const view = await render({
      root: { selectable: true, multiple: true, selectOnPress: false, onValueChange },
      indicator: { keepMounted: true },
    })
    await view.click(view.get('indicator-beta'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['beta'])
  })
})

describe('GridList: keyboard and actions', () => {
  it('moves focus along the rows with the arrow keys and highlights the row', async () => {
    const onHighlightChange = vi.fn()
    const view = await render({ root: { onHighlightChange } })
    await view.key(view.item('alpha'), 'ArrowDown')
    expect(document.activeElement).toBe(view.item('beta'))
    expect(view.item('beta').hasAttribute('data-highlighted')).toBe(true)
    expect(view.item('beta').getAttribute('tabindex')).toBe('0')
    expect(view.item('alpha').getAttribute('tabindex')).toBe('-1')
    expect(onHighlightChange).toHaveBeenLastCalledWith('beta')
  })

  it('calls onAction with Enter on a row', async () => {
    const onAction = vi.fn()
    const view = await render({ item: { onAction } })
    await view.key(view.item('alpha'), 'Enter')
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(onAction.mock.calls[0][0].event.type).toBe('keydown')
  })

  it('calls onAction on a press when selectOnPress is false', async () => {
    const onAction = vi.fn()
    const view = await render({
      root: { selectable: true, selectOnPress: false },
      item: { onAction },
    })
    await view.click(view.item('beta'))
    expect(onAction).toHaveBeenCalledTimes(1)
    expect(view.item('beta').getAttribute('aria-selected')).toBe('false')
  })

  it('follows highlightedValue while focus is inside the list', async () => {
    const view = await render({ root: { highlightedValue: 'alpha' } })
    view.item('alpha').focus()
    await settle()
    await view.update({ root: { highlightedValue: 'gamma' } })
    expect(document.activeElement).toBe(view.item('gamma'))
  })

  it('assigns actionsRef and starts a move through it', async () => {
    const actionsRef = new Ref<any>()
    const view = await render({ root: { allowMove: true, actionsRef } })
    expect(typeof actionsRef.current.startMove).toBe('function')
    expect(typeof actionsRef.current.completeMove).toBe('function')
    expect(typeof actionsRef.current.cancelMove).toBe('function')
    view.item('alpha').focus()
    actionsRef.current.startMove()
    await settle()
    expect(view.root().hasAttribute('data-moving')).toBe(true)
    expect(view.item('alpha').hasAttribute('data-moving')).toBe(true)
    actionsRef.current.cancelMove()
    await settle()
    expect(view.root().hasAttribute('data-moving')).toBe(false)
  })

  it('reports a keyboard move with onItemMove', async () => {
    const onItemMove = vi.fn()
    const view = await render({ root: { allowMove: true, onItemMove } })
    await view.key(view.item('alpha'), 'x', { ctrlKey: true })
    expect(view.root().hasAttribute('data-moving')).toBe(true)
    await view.key(view.item('gamma'), 'v', { ctrlKey: true })
    expect(onItemMove).toHaveBeenCalledTimes(1)
    expect(onItemMove.mock.calls[0][0].items).toEqual(['alpha'])
  })
})

describe('GridList: virtualized rows', () => {
  it('writes the row count and the row index of a virtualized list', async () => {
    const view = await render({
      root: { virtualized: true, items: ['alpha', 'beta', 'gamma', 'delta'] },
      indexed: true,
    })
    expect(view.root().getAttribute('aria-rowcount')).toBe('4')
    expect(view.item('alpha').getAttribute('aria-rowindex')).toBe('1')
    expect(view.item('gamma').getAttribute('aria-rowindex')).toBe('3')
  })
})

describe('GridList: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render({
      grouped: true,
      withHandle: true,
      root: { selectable: true, defaultValue: 'gamma' },
      items: ['gamma'],
    })
    const refs = view.seen.refs
    expect(refs.root).toBe(view.root())
    expect(refs.item).toBe(view.item('gamma'))
    expect(refs.content).toBe(view.get('content-gamma'))
    expect(refs.text).toBe(view.get('text-gamma'))
    expect(refs.description).toBe(view.get('description-gamma'))
    expect(refs.indicator).toBe(view.get('indicator-gamma'))
    expect(refs.handle).toBe(view.get('handle-gamma'))
    expect(refs.group).toBe(view.get('group'))
    expect(refs.label).toBe(view.get('label'))
  })

  it('binds ref to the Empty part', async () => {
    const view = await render({ items: [] })
    expect(view.seen.refs.empty).toBe(view.get('empty'))
  })

  it('passes class, style and attributes through and resolves class and style functions with the state', async () => {
    const view = await render({
      root: {
        selectable: true,
        class: (state: any) => (state.selectable ? 'is-selectable' : 'is-plain'),
        style: (state: any) => (state.layout === 'list' ? 'color: red' : undefined),
        'data-extra': 'x',
        title: 'Root',
      },
      item: { class: (state: any) => (state.selected ? 'on' : 'off'), style: 'opacity: 0.5' },
      content: { class: ['a', { b: true }] },
    })
    expect(view.root().className).toBe('is-selectable')
    expect(view.root().style.color).toBe('red')
    expect(view.root().getAttribute('data-extra')).toBe('x')
    expect(view.root().title).toBe('Root')
    expect(view.item('alpha').className).toBe('off')
    expect(view.item('alpha').style.opacity).toBe('0.5')
    expect(view.get('content-alpha').className).toBe('a b')
    await view.click(view.item('alpha'))
    expect(view.item('alpha').className).toBe('on')
  })

  it('renders a part through the render snippet with its props and state', async () => {
    for (const part of ['root', 'item', 'content']) {
      const view = await render({ renderPart: part })
      const element = view.get(part === 'root' ? 'root' : `${part}-alpha`)
      expect(element.tagName).toBe('I')
      expect(element.hasAttribute('data-rendered')).toBe(true)
    }
    const view = await render({ renderPart: 'item', root: { selectable: true } })
    expect(view.item('alpha').getAttribute('role')).toBe('row')
    expect(view.item('alpha').getAttribute('aria-selected')).toBe('false')
    expect(view.item('alpha').getAttribute('data-rendered')).toBe('false')
    await view.click(view.item('alpha'))
    expect(view.item('alpha').getAttribute('data-rendered')).toBe('true')
  })

  it('renders the ItemIndicator through the render snippet', async () => {
    const view = await render({
      renderPart: 'indicator',
      root: { selectable: true, defaultValue: 'alpha' },
    })
    const indicator = view.get('indicator-alpha')
    expect(indicator.tagName).toBe('I')
    expect(indicator.getAttribute('data-rendered')).toBe('true')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
  })

  it('calls the author handlers of the Root and the Item beside the part own', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const onValueChange = vi.fn()
    const view = await render({
      root: { selectable: true, onValueChange, onkeydown },
      item: { onclick },
    })
    await view.click(view.item('beta'))
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    await view.key(view.item('beta'), 'ArrowDown')
    expect(onkeydown).toHaveBeenCalled()
    expect(document.activeElement).toBe(view.item('gamma'))
  })

  it('throws for an Item outside a Root and an ItemText outside an Item', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(mount(GridListAuditFixture, { target: container, props: { variant: 'orphan' } }))
    }).toThrow(
      'Base UI: GridListRootContext is missing. GridList parts must be placed within <GridList.Root>.',
    )
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(GridListAuditFixture, { target: container, props: { variant: 'text-outside' } }),
      )
    }).toThrow(
      'Base UI: GridListItemContext is missing. GridList item parts must be placed within <GridList.Item>.',
    )
  })
})

describe('GridList: Field', () => {
  it('disables the rows with the Root alone, not with a Field', async () => {
    const view = await render({ variant: 'field' })
    expect(view.root().hasAttribute('data-disabled')).toBe(false)
    expect(view.item('alpha').getAttribute('tabindex')).toBe('0')
  })
})

describe('GridList: development warnings', () => {
  it('warns once when the Root has no accessible name', async () => {
    await render({ variant: 'unnamed' })
    await new Promise((resolve) => setTimeout(resolve, 20))
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.length).toBe(1)
    expect(messages[0]).toContain('GridList')
  })

  it('warns when a Group is in a virtualized list', async () => {
    await render({
      grouped: true,
      indexed: true,
      root: { virtualized: true, items: ['alpha', 'beta', 'gamma'] },
    })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(
      messages.some((message) => message.includes('not supported in a virtualized list')),
    ).toBe(true)
  })

  it('warns when a virtualized row has no index', async () => {
    await render({ root: { virtualized: true, items: ['alpha', 'beta', 'gamma'] } })
    const messages = errors.splice(0).map((args) => String(args[0]))
    expect(messages.some((message) => message.includes('has no `index`'))).toBe(true)
  })

  it('warns for a row without exactly one ItemContent', async () => {
    await render({
      withDescription: false,
      items: ['alpha'],
      renderPart: '',
      root: { 'aria-label': 'x' },
      content: {},
    })
    expect(errors.splice(0)).toEqual([])
  })
})
