import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { reset as resetLoggedWarnings } from '@hamur/ui-utils/warn'
import { Spotlight } from '../src/spotlight'
import SpotlightAuditFixture from './fixtures/SpotlightAuditFixture.svelte'

const logged: unknown[][] = []
vi.spyOn(console, 'error').mockImplementation((...args) => void logged.push(args))
vi.spyOn(console, 'warn').mockImplementation((...args) => void logged.push(args))
const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  resetLoggedWarnings()
  expect(logged.splice(0)).toEqual([])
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
  'viewport',
  'popup',
  'title',
  'description',
  'input',
  'empty',
  'status',
  'list',
  'group-Navigation',
  'label-Navigation',
  'group-Actions',
  'label-Actions',
  'separator',
  'close',
  'go-dashboard',
  'go-projects',
  'go-settings',
  'create-project',
  'invite',
  'toggle-theme',
  'copy-link',
]

const query = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)

async function render(props: Record<string, any> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const refs: Record<string, HTMLElement | null> = Object.fromEntries(
    NAMES.map((name) => [name, null]),
  )
  const current = $state<Record<string, any>>({ refs, ...props })
  apps.push(mount(SpotlightAuditFixture, { target: container, props: current }))
  flushSync()
  await settle()
  return {
    container,
    current,
    get refs() {
      return current.refs as Record<string, HTMLElement | null>
    },
    query,
    get: (id: string) => query(id)!,
    input: () => query('input') as HTMLInputElement,
    async update(next: Record<string, any>) {
      Object.assign(current, next)
      await settle()
    },
  }
}

const open = async (props: Record<string, any> = {}) => {
  const view = await render({ ...props, root: { defaultOpen: true, ...props.root } })
  await until(() => view.query('popup') != null)
  await settle()
  return view
}

const press = (element: Element) => {
  element.dispatchEvent(
    Object.assign(new MouseEvent('pointerdown', { bubbles: true, button: 0 }), {
      pointerType: 'mouse',
    }),
  )
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, button: 0 }))
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }))
}

const type = (input: HTMLInputElement, text: string) => {
  input.focus()
  input.value = text
  input.dispatchEvent(
    new InputEvent('input', { bubbles: true, data: text, inputType: 'insertText' }),
  )
}

const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, ...init }))

const shortcut = (target: EventTarget = document.body) =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'k', code: 'KeyK', ctrlKey: true, bubbles: true }),
  )

const options = () => [...document.querySelectorAll('[role="option"]')] as HTMLElement[]
const activeOption = (view: { input(): HTMLInputElement }) => {
  const id = view.input().getAttribute('aria-activedescendant')
  return id ? document.getElementById(id) : null
}

function mountOutside(component: any) {
  const container = document.createElement('div')
  document.body.append(container)
  let error: Error | undefined
  try {
    apps.push(mount(component, { target: container }))
    flushSync()
  } catch (thrown) {
    error = thrown as Error
  }
  return error
}

describe('Spotlight idioms: open state', () => {
  it('opens on a trigger press, reports the reason, focuses the input and labels the dialog', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } })
    const trigger = view.get('trigger')
    expect(view.query('popup')).toBe(null)
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    trigger.focus()
    trigger.click()
    await until(() => view.query('popup') != null)
    await settle()
    const [isOpen, details] = onOpenChange.mock.calls[0]
    expect(isOpen).toBe(true)
    expect(details.reason).toBe('trigger-press')
    expect(details.trigger).toBe(trigger)
    const popup = view.get('popup')
    expect(popup.getAttribute('role')).toBe('dialog')
    expect(popup.getAttribute('aria-labelledby')).toBe(view.get('title').id)
    expect(popup.getAttribute('aria-describedby')).toBe(view.get('description').id)
    expect(trigger.getAttribute('aria-expanded')).toBe('true')
    expect(trigger.getAttribute('aria-controls')).toBe(popup.id)
    expect(popup.hasAttribute('data-open')).toBe(true)
    expect(document.activeElement).toBe(view.input())
  })

  it('closes on Escape with its reason and returns focus to the trigger', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { onOpenChange } })
    view.get('trigger').focus()
    view.get('trigger').click()
    await until(() => view.query('popup') != null)
    await settle()
    key(view.input(), 'Escape')
    await until(() => view.query('popup') == null)
    expect(view.query('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('escape-key')
    await until(() => document.activeElement === view.get('trigger'))
    expect(document.activeElement).toBe(view.get('trigger'))
  })

  it('closes with the Close part', async () => {
    const onOpenChange = vi.fn()
    const view = await open({ root: { onOpenChange } })
    view.get('close').click()
    await until(() => view.query('popup') == null)
    expect(view.query('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('close-press')
  })

  it('follows a controlled open', async () => {
    const onOpenChange = vi.fn()
    const view = await render({ root: { open: false, onOpenChange } })
    view.get('trigger').click()
    await settle()
    expect(view.query('popup')).toBe(null)
    expect(onOpenChange).toHaveBeenCalledWith(true, expect.anything())
    await view.update({ root: { open: true, onOpenChange } })
    await until(() => view.query('popup') != null)
    expect(view.query('popup')).not.toBe(null)
    await view.update({ root: { open: false, onOpenChange } })
    await until(() => view.query('popup') == null)
    expect(view.query('popup')).toBe(null)
  })

  it('stays closed when onOpenChange cancels', async () => {
    const onOpenChange = vi.fn((_: boolean, details: any) => details.cancel())
    const view = await render({ root: { onOpenChange } })
    view.get('trigger').click()
    await settle()
    expect(onOpenChange).toHaveBeenCalled()
    expect(view.query('popup')).toBe(null)
  })

  it('gives actionsRef close', async () => {
    const view = await open({ root: { actionsRef: { current: null } } })
    const actions = view.current.root.actionsRef.current
    expect(typeof actions.close).toBe('function')
    actions.close()
    await until(() => view.query('popup') == null)
    expect(view.query('popup')).toBe(null)
  })

  it('moves focus where initialFocus says, and nowhere for false', async () => {
    const focused = await open({
      popup: { initialFocus: () => document.querySelector('[data-testid="close"]') },
    })
    await until(() => document.activeElement === focused.get('close'))
    expect(document.activeElement).toBe(focused.get('close'))
    for (const app of apps.splice(0)) unmount(app)
    document.body.innerHTML = ''
    const none = await open({ popup: { initialFocus: false } })
    expect(document.activeElement).not.toBe(none.input())
  })
})

describe('Spotlight idioms: the command list', () => {
  it('renders the input as a combobox over a listbox of options, the first highlighted', async () => {
    const view = await open()
    const input = view.input()
    expect(input.getAttribute('role')).toBe('combobox')
    expect(input.getAttribute('aria-expanded')).toBe('true')
    expect(input.getAttribute('aria-controls')).toBe(view.get('list').id)
    expect(view.get('list').getAttribute('role')).toBe('listbox')
    expect(options()).toHaveLength(7)
    expect(view.get('group-Navigation').getAttribute('aria-labelledby')).toBe(
      view.get('label-Navigation').id,
    )
    expect(view.get('separator').getAttribute('role')).toBe('presentation')
    const first = view.get('item-go-dashboard')
    expect(first.getAttribute('role')).toBe('option')
    expect(first.hasAttribute('data-highlighted')).toBe(true)
    expect(first.getAttribute('aria-selected')).toBe('true')
    expect(view.get('item-go-projects').hasAttribute('aria-selected')).toBe(false)
    expect(activeOption(view)).toBe(first)
  })

  it('filters by the typed query and shows Empty only when nothing matches', async () => {
    const view = await open()
    type(view.input(), 'proj')
    await settle()
    expect(options().map((option) => option.textContent!.trim())).toEqual([
      'Go to Projects',
      'Create project',
    ])
    expect(view.get('empty').textContent).toBe('')
    type(view.input(), 'zzz')
    await settle()
    expect(options()).toHaveLength(0)
    expect(view.get('empty').textContent).toBe('No commands match.')
  })

  it('moves the highlight with the arrow keys', async () => {
    const view = await open()
    key(view.input(), 'ArrowDown')
    await settle()
    expect(activeOption(view)).toBe(view.get('item-go-projects'))
    key(view.input(), 'ArrowUp')
    await settle()
    expect(activeOption(view)).toBe(view.get('item-go-dashboard'))
  })

  it('runs the command and closes with item-press on Enter', async () => {
    const onRun = vi.fn()
    const onOpenChange = vi.fn()
    const view = await open({ onRun, root: { onOpenChange } })
    key(view.input(), 'ArrowDown')
    await settle()
    key(view.input(), 'Enter')
    await until(() => view.query('popup') == null)
    expect(onRun).toHaveBeenCalledWith('go-projects')
    expect(view.query('popup')).toBe(null)
    expect(onOpenChange.mock.calls.at(-1)![1].reason).toBe('item-press')
  })

  it('runs the command and closes on a press of an item', async () => {
    const onRun = vi.fn()
    const view = await open({ onRun })
    press(view.get('item-invite'))
    await until(() => view.query('popup') == null)
    expect(onRun).toHaveBeenCalledWith('invite')
    expect(view.query('popup')).toBe(null)
  })

  it('stays open after an item with closeOnClick false', async () => {
    const onRun = vi.fn()
    const view = await open({ onRun, keepOpen: ['toggle-theme'] })
    press(view.get('item-toggle-theme'))
    await settle()
    expect(onRun).toHaveBeenCalledWith('toggle-theme')
    expect(view.query('popup')).not.toBe(null)
    press(view.get('item-copy-link'))
    await until(() => view.query('popup') == null)
    expect(view.query('popup')).toBe(null)
  })

  it('renders an item through a render snippet and a class function of its state', async () => {
    const view = await open({
      customItem: true,
      item: { class: (state: { highlighted: boolean }) => (state.highlighted ? 'on' : 'off') },
    })
    const first = view.get('item-go-dashboard')
    expect(first.tagName).toBe('LI')
    expect(first.getAttribute('data-highlighted-state')).toBe('yes')
    expect(first.className).toBe('on')
    expect(view.get('item-go-projects').className).toBe('off')
  })
})

describe('Spotlight idioms: the query', () => {
  it('reports the query and clears it each time the palette opens', async () => {
    const onValueChange = vi.fn()
    const view = await render({ root: { onValueChange } })
    view.get('trigger').click()
    await until(() => view.query('popup') != null)
    await settle()
    type(view.input(), 'inv')
    await settle()
    expect(onValueChange).toHaveBeenCalledWith(
      'inv',
      expect.objectContaining({ reason: 'input-change' }),
    )
    expect(options()).toHaveLength(1)
    key(view.input(), 'Escape')
    await until(() => view.query('popup') == null)
    view.get('trigger').click()
    await until(() => view.query('popup') != null)
    await settle()
    expect(view.input().value).toBe('')
    expect(options()).toHaveLength(7)
  })

  it('shows a controlled value and a default value', async () => {
    const view = await open({ root: { value: 'copy' } })
    expect(view.input().value).toBe('copy')
    expect(options().map((option) => option.textContent!.trim())).toEqual(['Copy link'])
    for (const app of apps.splice(0)) unmount(app)
    document.body.innerHTML = ''
    const uncontrolled = await open({ root: { defaultValue: 'theme' } })
    expect(uncontrolled.input().value).toBe('theme')
    expect(options().map((option) => option.textContent!.trim())).toEqual(['Toggle theme'])
  })
})

describe('Spotlight idioms: Status', () => {
  it('renders its children only once the query has settled for delay', async () => {
    const view = await open({ status: { delay: 40 } })
    expect(view.get('status').textContent).toBe('')
    type(view.input(), 'pro')
    await settle()
    expect(view.get('status').textContent).toBe('')
    await until(() => view.get('status').textContent === 'Results')
    expect(view.get('status').textContent).toBe('Results')
    expect(view.get('status').getAttribute('role')).toBe('status')
    type(view.input(), 'proj')
    await tick()
    expect(view.get('status').textContent).toBe('')
    type(view.input(), 'zzz')
    await new Promise((resolve) => setTimeout(resolve, 80))
    await settle()
    expect(view.get('status').textContent).toBe('')
  })
})

describe('Spotlight idioms: hotkey', () => {
  it('opens and closes on the hotkey, and the trigger names it', async () => {
    const view = await render({ root: { hotkey: 'Mod+K' } })
    await until(() => view.get('trigger').hasAttribute('aria-keyshortcuts'))
    expect(view.get('trigger').getAttribute('aria-keyshortcuts')).toMatch(/K/)
    shortcut()
    await until(() => view.query('popup') != null)
    expect(view.query('popup')).not.toBe(null)
    await settle()
    shortcut(view.input())
    await until(() => view.query('popup') == null)
    expect(view.query('popup')).toBe(null)
  })

  it('has no hotkey and no document listener without the prop while closed', async () => {
    await render()
    const added = vi.spyOn(document, 'addEventListener')
    const view = await render()
    expect(view.get('trigger').hasAttribute('aria-keyshortcuts')).toBe(false)
    expect(added).toHaveBeenCalledTimes(0)
    shortcut()
    await settle()
    expect(view.query('popup')).toBe(null)
    added.mockRestore()
  })
})

describe('Spotlight idioms: parts', () => {
  it('binds a ref on every part', async () => {
    const view = await open({ viewport: true })
    await settle()
    const expected: Record<string, string> = {
      trigger: 'trigger',
      portal: 'portal',
      backdrop: 'backdrop',
      viewport: 'viewport',
      popup: 'popup',
      title: 'title',
      description: 'description',
      input: 'input',
      empty: 'empty',
      status: 'status',
      list: 'list',
      'group-Navigation': 'group-Navigation',
      'label-Navigation': 'label-Navigation',
      'go-dashboard': 'item-go-dashboard',
      separator: 'separator',
      close: 'close',
    }
    for (const [name, id] of Object.entries(expected)) {
      expect(view.refs[name], name).toBe(view.get(id))
    }
  })

  it('opens from a detached trigger of a handle with its payload', async () => {
    const handle = Spotlight.createHandle<string>()
    const view = await render({ handle, trigger: { id: 'detached', payload: 'from-trigger' } })
    view.get('trigger').click()
    await until(() => view.query('popup') != null)
    expect(view.get('payload').textContent).toBe('from-trigger')
    expect(handle.isOpen).toBe(true)
    handle.close()
    await until(() => view.query('popup') == null)
    expect(handle.isOpen).toBe(false)
    handle.open('detached')
    await until(() => view.query('popup') != null)
    expect(view.query('popup')).not.toBe(null)
  })

  it('throws Spotlight’s error for a part outside its Root', async () => {
    const caught = [Spotlight.Input, Spotlight.Item, Spotlight.Popup, Spotlight.Trigger].map(
      (component) => mountOutside(component)?.message,
    )
    expect(caught[0]).toMatch(/SpotlightRootContext is missing/)
    expect(caught[1]).toMatch(/SpotlightRootContext is missing/)
    expect(caught[2]).toMatch(/SpotlightRootContext is missing/)
    expect(caught[3]).toMatch(/must be used within <Spotlight.Root> or provided with a handle/)
    logged.splice(0)
  })
})

describe('Spotlight idioms: development warnings', () => {
  it('warns once for a popup with no name, an input with no name and no Close', async () => {
    const view = await render({ title: false, label: false, close: false })
    view.get('trigger').click()
    await until(() => view.query('popup') != null)
    await settle()
    await until(() => logged.length >= 3)
    const text = logged.splice(0).map((entry) => String(entry[0]))
    expect(
      text.some((line) =>
        line.includes('no accessible name, so screen readers announce an unnamed dialog'),
      ),
    ).toBe(true)
    expect(text.some((line) => line.includes('input has no accessible name'))).toBe(true)
    expect(text.some((line) => line.includes('without a <Spotlight.Close>'))).toBe(true)
  })
})
