import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import MenuAuditFixture from './fixtures/MenuAuditFixture.svelte'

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

async function until(condition: () => boolean) {
  for (let attempt = 0; attempt < 100 && !condition(); attempt += 1) {
    await new Promise((resolve) => setTimeout(resolve, 10))
  }
  await tick()
}

const NAMES = [
  'trigger',
  'portal',
  'backdrop',
  'positioner',
  'popup',
  'arrow',
  'item-a',
  'item-b',
  'separator',
  'link',
  'check',
  'check-indicator',
  'radio-group',
  'radio-1',
  'radio-indicator-1',
  'group',
  'group-label',
  'sub-trigger',
]

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs: Record<string, unknown> = Object.fromEntries(
    [...NAMES, 'input', 'list', 'clear', 'empty', 'area'].map((name) => [name, null]),
  )
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(MenuAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  const query = (id: string) => document.querySelector<HTMLElement>(`[data-testid=${id}]`)
  return {
    container,
    current,
    query,
    get: (id: string) => query(id)!,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

const open = async (props: Record<string, any> = {}) => {
  const view = await render({ ...props, root: { defaultOpen: true, ...props.root } })
  await until(() => view.query('popup') != null)
  return view
}

const expanded = (view: Awaited<ReturnType<typeof render>>, id = 'trigger') =>
  view.get(id).getAttribute('aria-expanded')

describe('Menu: parts', () => {
  it('renders the trigger, the popup and each kind of item with its role', async () => {
    const view = await open()
    const trigger = view.get('trigger')
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu')
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.hasAttribute('data-popup-open')).toBe(true)
    expect(view.get('popup').getAttribute('role')).toBe('menu')
    expect(view.get('popup').getAttribute('aria-labelledby')).toBe(trigger.id)
    expect(view.get('item-a').getAttribute('role')).toBe('menuitem')
    expect(view.get('link').tagName).toBe('A')
    expect(view.get('link').getAttribute('role')).toBe('menuitem')
    expect(view.get('check').getAttribute('role')).toBe('menuitemcheckbox')
    expect(view.get('check').getAttribute('aria-checked')).toBe('false')
    expect(view.get('radio-1').getAttribute('role')).toBe('menuitemradio')
    expect(view.get('radio-1').getAttribute('aria-checked')).toBe('true')
    expect(view.get('radio-group').getAttribute('role')).toBe('group')
    expect(view.get('separator').getAttribute('role')).toBe('separator')
    expect(view.get('group').getAttribute('role')).toBe('group')
    expect(view.get('group').getAttribute('aria-labelledby')).toBe(view.get('group-label').id)
    expect(view.get('sub-trigger').getAttribute('role')).toBe('menuitem')
    expect(view.get('sub-trigger').getAttribute('aria-haspopup')).toBe('menu')
    expect(view.get('sub-trigger').getAttribute('aria-expanded')).toBe('false')
    expect(view.get('positioner').getAttribute('role')).toBe('presentation')
  })

  it('renders the indicators for the checked items only', async () => {
    const view = await open({ checkbox: { defaultChecked: true } })
    expect(view.get('check-indicator').getAttribute('aria-hidden')).toBe('true')
    expect(view.get('check-indicator').hasAttribute('data-checked')).toBe(true)
    expect(view.get('radio-indicator-1')).not.toBeNull()
    expect(view.query('radio-indicator-2')).toBeNull()
    expect(view.get('check').hasAttribute('data-checked')).toBe(true)
  })

  it('does not render the indicator of an unchecked checkbox item', async () => {
    const view = await open()
    expect(view.query('check-indicator')).toBeNull()
  })

  it('renders the flags on the trigger and the items', async () => {
    const view = await open({ root: { disabled: true } })
    expect(view.get('trigger').hasAttribute('data-disabled')).toBe(true)
    expect(view.get('item-a').getAttribute('aria-disabled')).toBe('true')
  })
})

describe('Menu: open state and items', () => {
  it('opens with a press on the trigger and closes with Escape', async () => {
    const user = userEvent.setup()
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } })
    expect(view.query('popup')).toBeNull()
    await user.click(view.get('trigger'))
    await until(() => view.query('popup') != null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(onOpenChange.mock.calls[0][1].reason).toBe('trigger-press')
    await user.keyboard('{Escape}')
    await until(() => view.query('popup') == null)
    expect(onOpenChange.mock.calls[1][0]).toBe(false)
    expect(onOpenChange.mock.calls[1][1].reason).toBe('escape-key')
  })

  it('closes on an item press and runs its click handler', async () => {
    const user = userEvent.setup()
    const onclick = vi.fn()
    const onOpenChange = vi.fn()
    const view = await open({ root: { onOpenChange } })
    view.get('item-a').addEventListener('click', onclick)
    await user.click(view.get('item-a'))
    await until(() => view.query('popup') == null)
    expect(onclick).toHaveBeenCalledTimes(1)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
  })

  it('keeps the menu open on a checkbox press and reports the change', async () => {
    const user = userEvent.setup()
    const onCheckedChange = vi.fn()
    const view = await open({ checkbox: { onCheckedChange } })
    await user.click(view.get('check'))
    await settle()
    expect(onCheckedChange.mock.calls[0][0]).toBe(true)
    expect(onCheckedChange.mock.calls[0][1].reason).toBe('item-press')
    expect(view.get('check').getAttribute('aria-checked')).toBe('true')
    expect(view.get('popup')).not.toBeNull()
  })

  it('follows a controlled checked value and ignores a canceled change', async () => {
    const user = userEvent.setup()
    const view = await open({
      checkbox: { checked: false, onCheckedChange: (_: unknown, details: any) => details.cancel() },
    })
    await user.click(view.get('check'))
    await settle()
    expect(view.get('check').getAttribute('aria-checked')).toBe('false')
    await view.update({ checkbox: { checked: true } })
    expect(view.get('check').getAttribute('aria-checked')).toBe('true')
  })

  it('selects a radio item and reports the value', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const view = await open({ radioGroup: { onValueChange } })
    await user.click(view.get('radio-2'))
    await settle()
    expect(onValueChange.mock.calls[0][0]).toBe('r2')
    expect(view.get('radio-2').getAttribute('aria-checked')).toBe('true')
    expect(view.get('radio-1').getAttribute('aria-checked')).toBe('false')
  })

  it('follows a controlled open state', async () => {
    const view = await render({ root: { open: false } })
    await view.update({ root: { open: true } })
    await until(() => view.query('popup') != null)
    expect(expanded(view)).toBe('true')
    await view.update({ root: { open: false } })
    await until(() => view.query('popup') == null)
    expect(expanded(view)).toBe('false')
  })

  it('closes through actionsRef', async () => {
    class Actions {
      current: any = null
    }
    const actionsRef = new Actions()
    const view = await open({ root: { actionsRef } })
    expect(typeof actionsRef.current.close).toBe('function')
    expect(typeof actionsRef.current.unmount).toBe('function')
    actionsRef.current.close()
    await until(() => expanded(view) === 'false')
    expect(expanded(view)).toBe('false')
  })

  it('calls onOpenChangeComplete after the popup opens', async () => {
    const onOpenChangeComplete = vi.fn()
    await open({ root: { onOpenChangeComplete } })
    await until(() => onOpenChangeComplete.mock.calls.length > 0)
    expect(onOpenChangeComplete).toHaveBeenCalledWith(true)
  })

  it('reports the highlighted item with its reason', async () => {
    const user = userEvent.setup()
    const onItemHighlighted = vi.fn()
    const view = await render({ root: { onItemHighlighted } })
    view.get('trigger').focus()
    await user.keyboard('{ArrowDown}')
    await until(() => view.query('popup') != null)
    await until(() => document.activeElement === view.get('item-a'))
    await user.keyboard('{ArrowDown}')
    await until(() => document.activeElement === view.get('item-b'))
    const [item, details] = onItemHighlighted.mock.calls.at(-1)!
    expect(item).toBe(view.get('item-b'))
    expect(details.reason).toBe('keyboard')
  })

  it('opens a submenu with ArrowRight and closes it with ArrowLeft', async () => {
    const user = userEvent.setup()
    const view = await open()
    view.get('sub-trigger').focus()
    await user.keyboard('{ArrowRight}')
    await until(() => view.query('sub-popup') != null)
    expect(view.get('sub-trigger').getAttribute('aria-expanded')).toBe('true')
    await until(() => document.activeElement === view.get('sub-item'))
    await user.keyboard('{ArrowLeft}')
    await until(() => view.query('sub-popup') == null)
    expect(view.get('sub-trigger').getAttribute('aria-expanded')).toBe('false')
  })

  it('opens from detached triggers with their payload', async () => {
    const user = userEvent.setup()
    const view = await render({ variant: 'handle' })
    await user.click(view.get('one'))
    await until(() => view.query('item') != null)
    expect(view.get('item').textContent).toBe('Item first')
    await user.keyboard('{Escape}')
    await until(() => view.query('popup') == null)
    await user.click(view.get('two'))
    await until(() => view.query('item') != null)
    expect(view.get('item').textContent).toBe('Item second')
  })
})

describe('Menu: filtering', () => {
  it('hides the items a query does not match and shows Empty', async () => {
    const user = userEvent.setup()
    const view = await open({ variant: 'filter' })
    expect(view.get('input').getAttribute('role')).toBe('searchbox')
    expect(view.get('list').getAttribute('role')).toBe('menu')
    expect(view.query('empty')).toBeNull()
    await user.type(view.get('input'), 'an')
    await until(() => view.query('item-a') == null)
    expect(view.query('item-b')).not.toBeNull()
    expect(view.query('item-c')).toBeNull()
    await user.type(view.get('input'), 'zz')
    await until(() => view.query('empty') != null)
    expect(view.get('empty').getAttribute('role')).toBe('status')
  })

  it('clears the query with Clear', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const view = await open({ variant: 'filter', filter: { onValueChange } })
    expect(view.query('clear')).toBeNull()
    await user.type(view.get('input'), 'a')
    await until(() => view.query('clear') != null)
    await user.click(view.get('clear'))
    await until(() => view.query('item-c') != null)
    expect((view.get('input') as HTMLInputElement).value).toBe('')
  })
})

describe('ContextMenu', () => {
  it('opens on a context menu event and renders its parts', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ variant: 'context', root: { onOpenChange } })
    const area = view.get('area')
    expect(area.tagName).toBe('DIV')
    expect(area.hasAttribute('data-popup-open')).toBe(false)
    area.dispatchEvent(
      new MouseEvent('contextmenu', { bubbles: true, cancelable: true, clientX: 10, clientY: 10 }),
    )
    await until(() => view.query('popup') != null)
    expect(onOpenChange.mock.calls[0][0]).toBe(true)
    expect(area.hasAttribute('data-popup-open')).toBe(true)
    expect(view.get('popup').getAttribute('role')).toBe('menu')
    expect(view.get('item-a').getAttribute('role')).toBe('menuitem')
    expect(view.get('check').getAttribute('role')).toBe('menuitemcheckbox')
  })

  it('closes with Escape and opens a submenu with ArrowRight', async () => {
    const user = userEvent.setup()
    const view = await render({ variant: 'context' })
    view.get('area').dispatchEvent(
      new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        clientX: 10,
        clientY: 10,
      }),
    )
    await until(() => view.query('popup') != null)
    await until(() => document.activeElement === view.get('popup'))
    view.get('sub-trigger').focus()
    await user.keyboard('{ArrowRight}')
    await until(() => view.query('sub-popup') != null)
    await user.keyboard('{Escape}')
    await until(() => view.query('sub-popup') == null)
    await user.keyboard('{Escape}')
    await until(() => view.query('popup') == null)
    expect(view.query('popup')).toBeNull()
  })

  it('opens on a long touch press and marks the area while it is pending', async () => {
    const view = await render({ variant: 'context' })
    const area = view.get('area')
    const pointer = (type: string) =>
      area.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          cancelable: true,
          pointerId: 1,
          pointerType: 'touch',
          isPrimary: true,
          clientX: 10,
          clientY: 10,
        }),
      )
    expect(area.hasAttribute('data-pressing')).toBe(false)
    pointer('pointerdown')
    await until(() => area.getAttribute('data-pressing') === '')
    expect(area.getAttribute('data-pressing')).toBe('')
    expect(view.query('popup')).toBe(null)
    await until(() => view.query('popup') != null)
    expect(view.query('popup')).not.toBe(null)
    expect(area.hasAttribute('data-pressing')).toBe(false)
    pointer('pointerup')
  })

  it('opens on mount with defaultOpen', async () => {
    const view = await render({ variant: 'context', root: { defaultOpen: true } })
    await until(() => view.query('popup') != null)
    expect(view.get('area').hasAttribute('data-popup-open')).toBe(true)
  })
})

describe('Menu: the Svelte surface', () => {
  it('passes state to render, class and style', async () => {
    const view = await render({ variant: 'render' })
    await until(() => view.query('item-a') != null)
    expect(view.get('trigger').className).toBe('open')
    expect(view.get('trigger').style.opacity).toBe('1')
    expect(view.get('item-a').className).toBe('on')
    expect(view.get('item-b').tagName).toBe('LI')
    expect(view.get('item-b').getAttribute('data-seen')).toBe('false')
  })

  it('binds ref on every part', async () => {
    const view = await open({ checkbox: { defaultChecked: true } })
    for (const name of NAMES) expect(view.current.refs[name], name).toBe(view.get(name))
  })

  it('binds ref on the filter parts', async () => {
    const view = await open({ variant: 'filter' })
    for (const name of ['input', 'list']) expect(view.current.refs[name], name).toBe(view.get(name))
  })

  it('binds ref on the context menu parts', async () => {
    const view = await render({ variant: 'context', root: { defaultOpen: true } })
    await until(() => view.query('popup') != null)
    for (const name of ['area', 'positioner', 'popup']) {
      expect(view.current.refs[name], name).toBe(view.get(name))
    }
  })

  it('passes attributes and handlers on', async () => {
    const user = userEvent.setup()
    const onclick = vi.fn()
    const view = await render({ trigger: { 'aria-label': 'Mine', onclick } })
    expect(view.get('trigger').getAttribute('aria-label')).toBe('Mine')
    await user.click(view.get('trigger'))
    expect(onclick).toHaveBeenCalled()
  })

  it('throws for a part outside its parent', () => {
    for (const variant of [
      'trigger-outside',
      'submenu-outside',
      'positioner-outside',
      'context-trigger-outside',
    ]) {
      const container = document.createElement('div')
      expect(
        () => mount(MenuAuditFixture, { target: container, props: { variant } }),
        variant,
      ).toThrow()
    }
    errors.splice(0)
  })
})
