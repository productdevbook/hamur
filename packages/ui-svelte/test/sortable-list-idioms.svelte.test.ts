import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import SortableListAuditFixture from './fixtures/SortableListAuditFixture.svelte'

const errors: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void errors.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void errors.push(args))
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
  apps.push(mount(SortableListAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const get = <T extends HTMLElement = HTMLElement>(id: string) =>
    container.querySelector<T>(`[data-testid="${id}"]`)!
  return {
    container,
    seen,
    get,
    order: () =>
      [...container.querySelectorAll<HTMLElement>('[data-testid^="item-"]')].map((node) =>
        node.getAttribute('data-testid')!.slice(5),
      ),
    entries: (name = 'fruit') =>
      [...container.querySelectorAll<HTMLInputElement>(`input[name="${name}"]`)].map(
        (input) => input.value,
      ),
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
    async click(id: string) {
      get(id).click()
      await settle()
    },
    async key(id: string, key: string, init: KeyboardEventInit = {}) {
      const element = get(id)
      element.focus()
      element.dispatchEvent(
        new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }),
      )
      await settle()
      element.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true, ...init }))
      await settle()
    },
  }
}

describe('SortableList: structure', () => {
  it('renders the Root as a div, the List as an ol and each Item as an li in the value order', async () => {
    const view = await render()
    expect(view.get('root').tagName).toBe('DIV')
    expect(view.get('list').tagName).toBe('OL')
    expect(view.get('list').getAttribute('role')).toBe('list')
    expect(view.order()).toEqual(['Apples', 'Bananas', 'Cherries'])
    expect(view.get('item-Apples').tagName).toBe('LI')
    expect(view.get('item-Apples').getAttribute('role')).toBe('listitem')
    expect(view.get('item-Bananas').getAttribute('data-index')).toBe('1')
  })

  it('renders the Handle and the MoveButtons as buttons named by the item', async () => {
    const view = await render()
    const handle = view.get('handle-Apples')
    expect(handle.tagName).toBe('BUTTON')
    expect(handle.getAttribute('aria-label')).toBe('Reorder Apples')
    expect(handle.getAttribute('aria-pressed')).toBe('false')
    expect(handle.getAttribute('aria-keyshortcuts')).toBe('Alt+ArrowUp Alt+ArrowDown')
    expect(view.get('previous-Bananas').tagName).toBe('BUTTON')
    expect(view.get('previous-Bananas').getAttribute('aria-label')).toBe('Move Bananas up')
    expect(view.get('next-Bananas').getAttribute('aria-label')).toBe('Move Bananas down')
    expect(view.get('previous-Bananas').getAttribute('data-to')).toBe('previous')
  })

  it('disables the MoveButtons whose move does not apply and keeps them focusable', async () => {
    const view = await render()
    const first = view.get('previous-Apples')
    expect(first.getAttribute('aria-disabled')).toBe('true')
    expect(first.hasAttribute('data-disabled')).toBe(true)
    expect(first.hasAttribute('disabled')).toBe(false)
    expect(view.get('next-Apples').hasAttribute('aria-disabled')).toBe(false)
  })

  it('describes the Handle by the hidden instructions and renders the status region', async () => {
    const view = await render()
    const instructions = view.container.querySelector<HTMLElement>('span[hidden]')!
    expect(instructions.textContent).toContain('Press Space or Enter to pick up')
    expect(view.get('handle-Apples').getAttribute('aria-describedby')).toBe(instructions.id)
    const status = view.get('root').querySelector<HTMLElement>('[aria-live]')!
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('leaves the instructions out when labels.instructions is empty', async () => {
    const view = await render({ root: { labels: { instructions: '' } } })
    expect(view.container.querySelector('span[hidden]')).toBeNull()
    expect(view.get('handle-Apples').hasAttribute('aria-describedby')).toBe(false)
  })

  it('writes the Root state attributes', async () => {
    const view = await render({ root: { orientation: 'horizontal', readOnly: true } })
    const root = view.get('root')
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    expect(root.hasAttribute('data-readonly')).toBe(true)
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(view.get('list').hasAttribute('data-empty')).toBe(false)
  })

  it('marks an empty value on the Root and the List', async () => {
    const view = await render({ root: { defaultValue: [] } })
    expect(view.get('root').hasAttribute('data-empty')).toBe(true)
    expect(view.get('list').hasAttribute('data-empty')).toBe(true)
  })

  it('names the Handles from the labels', async () => {
    const view = await render({ root: { labels: { handle: 'Grab {name}' } } })
    expect(view.get('handle-Apples').getAttribute('aria-label')).toBe('Grab Apples')
  })

  it('keeps an author aria-label on the Handle', async () => {
    const view = await render({ handle: { 'aria-label': 'Mine' } })
    expect(view.get('handle-Apples').getAttribute('aria-label')).toBe('Mine')
  })
})

describe('SortableList: moving', () => {
  it('moves an item with a MoveButton and reports the move', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.click('next-Apples')
    expect(view.order()).toEqual(['Bananas', 'Apples', 'Cherries'])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['Bananas', 'Apples', 'Cherries'])
    const details = onValueChange.mock.calls[0][1]
    expect(details.item).toBe('Apples')
    expect(details.from).toBe(0)
    expect(details.to).toBe(1)
    expect(view.entries()).toEqual(['Bananas', 'Apples', 'Cherries'])
  })

  it('keeps a controlled value until the app changes it', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { value: ['Apples', 'Bananas'], onValueChange } })
    await view.click('next-Apples')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.order()).toEqual(['Apples', 'Bananas'])
    await view.update({ root: { value: ['Bananas', 'Apples'], onValueChange } })
    expect(view.order()).toEqual(['Bananas', 'Apples'])
  })

  it('keeps the order when onValueChange cancels the move', async () => {
    const view = await render({
      root: { onValueChange: (_: unknown, details: any) => details.cancel() },
    })
    await view.click('next-Apples')
    expect(view.order()).toEqual(['Apples', 'Bananas', 'Cherries'])
  })

  it('picks an item up with Space, moves it with the arrow keys and drops it with Space', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.key('handle-Apples', ' ')
    expect(view.get('handle-Apples').getAttribute('aria-pressed')).toBe('true')
    expect(view.get('item-Apples').hasAttribute('data-grabbed')).toBe(true)
    expect(view.get('item-Apples').hasAttribute('data-dragging')).toBe(true)
    expect(view.get('root').hasAttribute('data-sorting')).toBe(true)
    await view.key('handle-Apples', 'ArrowDown')
    await view.key('handle-Apples', ' ')
    expect(view.get('root').hasAttribute('data-sorting')).toBe(false)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(view.order()).toEqual(['Bananas', 'Apples', 'Cherries'])
  })

  it('cancels a pick-up with Escape', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    await view.key('handle-Apples', ' ')
    await view.key('handle-Apples', 'ArrowDown')
    await view.key('handle-Apples', 'Escape')
    expect(view.get('root').hasAttribute('data-sorting')).toBe(false)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(view.order()).toEqual(['Apples', 'Bananas', 'Cherries'])
  })

  it('moves one place with Alt and the arrow keys without a pick-up', async () => {
    const view = await render()
    await view.key('handle-Bananas', 'ArrowUp', { altKey: true })
    expect(view.order()).toEqual(['Bananas', 'Apples', 'Cherries'])
  })

  it('refuses a place canMove refuses', async () => {
    const canMove = vi.fn(() => false)
    const view = await render({ root: { canMove } })
    await view.click('next-Apples')
    expect(canMove).toHaveBeenCalled()
    expect(view.order()).toEqual(['Apples', 'Bananas', 'Cherries'])
  })

  it('does not move anything while disabled or read-only', async () => {
    const view = await render({ root: { readOnly: true } })
    expect(view.get('next-Apples').getAttribute('aria-disabled')).toBe('true')
    expect(view.get('handle-Apples').getAttribute('aria-disabled')).toBe('true')
    await view.click('next-Apples')
    expect(view.order()).toEqual(['Apples', 'Bananas', 'Cherries'])
    await view.update({ root: { disabled: true } })
    expect(view.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('item-Apples').hasAttribute('data-disabled')).toBe(true)
    await view.key('handle-Apples', ' ')
    expect(view.get('root').hasAttribute('data-sorting')).toBe(false)
  })

  it('does not move a disabled item', async () => {
    const view = await render({ item: { disabled: true } })
    expect(view.get('item-Apples').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('handle-Apples').hasAttribute('data-disabled')).toBe(true)
    await view.key('handle-Apples', ' ')
    expect(view.get('root').hasAttribute('data-sorting')).toBe(false)
  })

  it('assigns actionsRef and moves through it', async () => {
    const actionsRef = new Ref<any>()
    const view = await render({ root: { actionsRef } })
    expect(typeof actionsRef.current.move).toBe('function')
    expect(typeof actionsRef.current.cancel).toBe('function')
    expect(actionsRef.current.move('Apples', 2)).toBe(true)
    await settle()
    expect(view.order()).toEqual(['Bananas', 'Cherries', 'Apples'])
  })
})

describe('SortableList: Svelte idioms', () => {
  it('binds ref to each part element', async () => {
    const view = await render()
    const refs = view.seen.refs
    expect(refs.root).toBe(view.get('root'))
    expect(refs.list).toBe(view.get('list'))
    expect(refs.item).toBe(view.get('item-Cherries'))
    expect(refs.handle).toBe(view.get('handle-Cherries'))
    expect(refs.move).toBe(view.get('previous-Cherries'))
  })

  it('passes class, style and attributes through and resolves class and style functions with the state', async () => {
    const view = await render({
      root: {
        class: (state: any) => (state.sorting ? 'is-sorting' : 'is-idle'),
        style: (state: any) => (state.sorting ? 'color: red' : undefined),
        'data-extra': 'x',
        title: 'Root',
      },
      item: { class: 'item-class', style: 'opacity: 0.5' },
      handle: { class: ['a', { b: true }] },
    })
    expect(view.get('root').className).toBe('is-idle')
    expect(view.get('root').getAttribute('data-extra')).toBe('x')
    expect(view.get('root').title).toBe('Root')
    expect(view.get('item-Apples').className).toBe('item-class')
    expect(view.get('item-Apples').style.opacity).toBe('0.5')
    expect(view.get('handle-Apples').className).toBe('a b')
    await view.key('handle-Apples', ' ')
    expect(view.get('root').className).toBe('is-sorting')
    expect(view.get('root').style.color).toBe('red')
  })

  it('renders a part through the render snippet with its props and state', async () => {
    for (const part of ['root', 'list', 'item', 'handle', 'move']) {
      const view = await render({
        renderPart: part,
        handle: part === 'handle' ? { nativeButton: false } : {},
        move: part === 'move' ? { nativeButton: false } : {},
      })
      const element = view.container.querySelector<HTMLElement>('i[data-rendered]')!
      expect(element.tagName).toBe('I')
      expect(element.hasAttribute('data-testid')).toBe(true)
    }
    const view = await render({ renderPart: 'handle', handle: { nativeButton: false } })
    const rendered = view.get('handle-Apples')
    expect(rendered.getAttribute('aria-pressed')).toBe('false')
    expect(rendered.getAttribute('aria-label')).toBe('Reorder Apples')
    expect(rendered.getAttribute('data-rendered')).toBe('false')
  })

  it('calls the author handlers of the Handle and the MoveButton beside the part own', async () => {
    const onclick = vi.fn()
    const onkeydown = vi.fn()
    const view = await render({ handle: { onkeydown }, move: { onclick } })
    await view.click('next-Apples')
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(view.order()).toEqual(['Bananas', 'Apples', 'Cherries'])
    await view.key('handle-Apples', ' ')
    expect(onkeydown).toHaveBeenCalled()
    expect(view.get('handle-Apples').getAttribute('aria-pressed')).toBe('true')
  })

  it('throws for a part outside a Root', async () => {
    expect(() => {
      const container = document.createElement('div')
      document.body.append(container)
      apps.push(
        mount(SortableListAuditFixture, { target: container, props: { variant: 'orphan' } }),
      )
    }).toThrow(
      'Base UI: SortableListRootContext is missing. SortableList parts must be placed within <SortableList.Root>.',
    )
  })
})

describe('SortableList: Field and Form', () => {
  it('names the List by the Field label and describes it by the Field description', async () => {
    const view = await render({ variant: 'field' })
    const list = view.get('list')
    expect(list.getAttribute('aria-labelledby')).toBe(view.get('label').id)
    expect(list.getAttribute('aria-describedby')).toContain(view.get('description').id)
    expect(view.get('root').hasAttribute('data-filled')).toBe(true)
    expect(view.entries()).toEqual(['Apples', 'Bananas', 'Cherries'])
  })

  it('sets the Field focused, dirty and touched', async () => {
    const view = await render({ variant: 'field' })
    const root = view.get('root')
    expect(root.hasAttribute('data-dirty')).toBe(false)
    view.get('handle-Apples').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    await view.click('next-Apples')
    expect(root.hasAttribute('data-dirty')).toBe(true)
    view.get('outside').focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(false)
    expect(root.hasAttribute('data-touched')).toBe(true)
  })

  it('does not touch the Field while focus moves inside the Root', async () => {
    const view = await render({ variant: 'field' })
    view.get('handle-Apples').focus()
    await settle()
    view.get('handle-Bananas').focus()
    await settle()
    expect(view.get('root').hasAttribute('data-touched')).toBe(false)
    expect(view.get('root').hasAttribute('data-focused')).toBe(true)
  })

  it('disables the control with the Field', async () => {
    const view = await render({ variant: 'field', field: { disabled: true } })
    expect(view.get('root').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('item-Apples').hasAttribute('data-disabled')).toBe(true)
    expect(view.container.querySelector<HTMLInputElement>('input[name="fruit"]')!.disabled).toBe(
      true,
    )
  })

  it('submits the order in a Form and restores it on reset', async () => {
    const onFormSubmit = vi.fn()
    const view = await render({ variant: 'form', onFormSubmit })
    await view.click('next-Apples')
    expect(view.order()).toEqual(['Bananas', 'Apples', 'Cherries'])
    await view.click('submit')
    expect(onFormSubmit).toHaveBeenCalledTimes(1)
    expect(onFormSubmit.mock.calls[0][0].fruit).toEqual(['Bananas', 'Apples', 'Cherries'])
    await view.click('reset')
    expect(view.order()).toEqual(['Apples', 'Bananas', 'Cherries'])
  })
})

describe('SortableList: development warnings', () => {
  it('warns once when a Handle is outside an Item', async () => {
    await render({ variant: 'outside-item' })
    expect(errors.splice(0).map((args) => String(args[0]))).toEqual([
      expect.stringContaining('Handle'),
    ])
  })
})
