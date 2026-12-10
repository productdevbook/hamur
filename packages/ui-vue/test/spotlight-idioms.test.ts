import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Spotlight } from '../src/spotlight'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void; mockClear(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

const settle = async () => {
  for (let index = 0; index < 4; index += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement | null
const dialog = () => document.querySelector('[role="dialog"]') as HTMLElement | null
const options = () => [...document.querySelectorAll('[role="option"]')] as HTMLElement[]
const input = () => byId('input') as HTMLInputElement
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}
const type = async (text: string) => {
  const field = input()
  field.value = text
  field.dispatchEvent(new Event('input', { bubbles: true }))
  await settle()
}
const key = async (target: Element, name: string, init: KeyboardEventInit = {}) => {
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}

const COMMANDS = [
  {
    value: 'Navigation',
    items: [
      { id: 'dashboard', label: 'Go to Dashboard' },
      { id: 'projects', label: 'Go to Projects' },
    ],
  },
  { value: 'Actions', items: [{ id: 'invite', label: 'Invite teammate' }] },
]

type Parts = Record<string, Record<string, unknown>>

function palette(root: Record<string, unknown> = {}, parts: Parts = {}, extra = true): VNode {
  return h(Spotlight.Root, { items: COMMANDS, ...root }, () => [
    h(Spotlight.Trigger, { 'data-testid': 'trigger', ...parts.trigger }, () => 'Open'),
    h(Spotlight.Portal, { 'data-testid': 'portal' }, () => [
      h(Spotlight.Backdrop, { 'data-testid': 'backdrop' }),
      h(Spotlight.Popup, { 'data-testid': 'popup', ...parts.popup }, () => [
        h(Spotlight.Title, { 'data-testid': 'title' }, () => 'Commands'),
        h(Spotlight.Description, { 'data-testid': 'description' }, () => 'Type to filter.'),
        h(Spotlight.Input, {
          'data-testid': 'input',
          'aria-label': 'Search commands',
          ...parts.input,
        }),
        h(Spotlight.Empty, { 'data-testid': 'empty' }, () => 'No commands match.'),
        h(Spotlight.List, { 'data-testid': 'list' }, () =>
          h(Spotlight.Collection, null, (group: (typeof COMMANDS)[number]) =>
            h(Spotlight.Group, { key: group.value, items: group.items }, () => [
              h(Spotlight.GroupLabel, null, () => group.value),
              h(Spotlight.Collection, null, (command: (typeof COMMANDS)[0]['items'][0]) =>
                h(
                  Spotlight.Item,
                  {
                    key: command.id,
                    value: command,
                    'data-testid': `item-${command.id}`,
                    ...parts[command.id],
                    ...parts.item,
                  },
                  () => command.label,
                ),
              ),
            ]),
          ),
        ),
        extra
          ? h(
              Spotlight.Status,
              { 'data-testid': 'status', ...parts.status },
              (state: { count: number; settled: boolean }) =>
                h('span', { 'data-testid': 'count' }, `${state.count}:${state.settled}`),
            )
          : null,
        h(Spotlight.Close, { 'data-testid': 'close' }, () => 'Close'),
      ]),
    ]),
  ])
}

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

const open = async () => {
  await press(byId('trigger')!)
  await vi.waitFor(() => expect(dialog()).not.toBeNull())
  await settle()
}

describe('Spotlight idioms', () => {
  it('renders the Trigger alone while closed, as a button with the dialog attributes', async () => {
    mount(() => palette())
    await settle()
    const trigger = byId('trigger')!
    expect(trigger.tagName).toBe('BUTTON')
    expect(trigger.getAttribute('aria-haspopup')).toBe('dialog')
    expect(trigger.getAttribute('aria-expanded')).toBe('false')
    expect(dialog()).toBeNull()
    expect(options()).toHaveLength(0)
  })

  it('opens from the Trigger as a dialog named by its Title and described by its Description', async () => {
    mount(() => palette())
    await open()
    const popup = dialog()!
    expect(popup).toBe(byId('popup'))
    expect(popup.getAttribute('aria-labelledby')).toBe(byId('title')!.id)
    expect(popup.getAttribute('aria-describedby')).toBe(byId('description')!.id)
    expect(byId('trigger')!.getAttribute('aria-expanded')).toBe('true')
  })

  it('focuses the Input, a combobox over the list, and highlights the first command', async () => {
    mount(() => palette())
    await open()
    const field = input()
    await vi.waitFor(() => expect(document.activeElement).toBe(field))
    expect(field.getAttribute('role')).toBe('combobox')
    expect(field.getAttribute('aria-autocomplete')).toBe('list')
    expect(field.getAttribute('aria-expanded')).toBe('true')
    expect(field.getAttribute('aria-controls')).toBe(byId('list')!.id)
    expect(options().map((option) => option.textContent)).toEqual([
      'Go to Dashboard',
      'Go to Projects',
      'Invite teammate',
    ])
    expect(field.getAttribute('aria-activedescendant')).toBe(options()[0].id)
    expect(options().map((option) => option.getAttribute('aria-selected'))).toEqual([
      'true',
      null,
      null,
    ])
    expect(options()[0].hasAttribute('data-highlighted')).toBe(true)
  })

  it('groups the commands with labelled groups', async () => {
    mount(() => palette())
    await open()
    const groups = [...document.querySelectorAll('[role="group"]')]
    expect(
      groups.map(
        (group) => document.getElementById(group.getAttribute('aria-labelledby')!)?.textContent,
      ),
    ).toEqual(['Navigation', 'Actions'])
  })

  it('filters with the query and shows the Empty when nothing matches', async () => {
    mount(() => palette())
    await open()
    await type('go')
    expect(options()).toHaveLength(2)
    expect(byId('empty')!.textContent).toBe('')
    await type('zzz')
    expect(options()).toHaveLength(0)
    expect(byId('empty')!.textContent).toBe('No commands match.')
  })

  it('moves the highlight with the arrow keys and keeps focus on the Input', async () => {
    mount(() => palette())
    await open()
    await key(input(), 'ArrowDown')
    expect(input().getAttribute('aria-activedescendant')).toBe(options()[1].id)
    expect(options()[1].getAttribute('aria-selected')).toBe('true')
    expect(options()[0].getAttribute('aria-selected')).toBeNull()
    expect(document.activeElement).toBe(input())
  })

  it('runs an Item @click then closes with the item-press reason, and focus returns to the Trigger', async () => {
    const ran = vi.fn()
    const changes: [boolean, string][] = []
    mount(() =>
      palette(
        {
          onOpenChange: (next: boolean, details: { reason: string }) =>
            changes.push([next, details.reason]),
        },
        { item: { onClick: ran } },
      ),
    )
    await open()
    await press(byId('item-projects')!)
    expect(ran).toHaveBeenCalledTimes(1)
    expect(changes).toEqual([
      [true, 'trigger-press'],
      [false, 'item-press'],
    ])
    await vi.waitFor(() => expect(dialog()).toBeNull())
    expect(document.activeElement).toBe(byId('trigger'))
  })

  it('runs the highlighted command on Enter', async () => {
    const ran = vi.fn()
    mount(() => palette({}, { item: { onClick: ran } }))
    await open()
    await key(input(), 'Enter')
    expect(ran).toHaveBeenCalledTimes(1)
    await vi.waitFor(() => expect(dialog()).toBeNull())
  })

  it('keeps the palette open for an Item with closeOnClick false', async () => {
    mount(() => palette({}, { dashboard: { closeOnClick: false } }))
    await open()
    await press(byId('item-dashboard')!)
    expect(dialog()).not.toBeNull()
    await press(byId('item-projects')!)
    await vi.waitFor(() => expect(dialog()).toBeNull())
  })

  it('does not render closeOnClick as an attribute', async () => {
    mount(() => palette({}, { dashboard: { closeOnClick: false } }))
    await open()
    expect(byId('item-dashboard')!.hasAttribute('closeonclick')).toBe(false)
  })

  it('closes with Escape and with Close, and v-model:open follows', async () => {
    const isOpen = ref(false)
    const reasons: string[] = []
    mount(() =>
      palette({
        open: isOpen.value,
        'onUpdate:open': (next: boolean) => (isOpen.value = next),
        onOpenChange: (_: boolean, details: { reason: string }) => reasons.push(details.reason),
      }),
    )
    await press(byId('trigger')!)
    expect(isOpen.value).toBe(true)
    await key(input(), 'Escape')
    expect(isOpen.value).toBe(false)
    await press(byId('trigger')!)
    await press(byId('close')!)
    expect(isOpen.value).toBe(false)
    expect(reasons).toEqual(['trigger-press', 'escape-key', 'trigger-press', 'close-press'])
  })

  it('opens from a controlled open and closes when it turns false', async () => {
    const isOpen = ref(true)
    mount(() => palette({ open: isOpen.value }))
    await settle()
    expect(dialog()).not.toBeNull()
    isOpen.value = false
    await settle()
    await vi.waitFor(() => expect(dialog()).toBeNull())
  })

  it('holds the query with v-model:value, and clears it when the palette opens again', async () => {
    const query = ref('')
    mount(() =>
      palette({
        value: query.value,
        'onUpdate:value': (next: string) => (query.value = next),
      }),
    )
    await open()
    await type('invite')
    expect(query.value).toBe('invite')
    expect(options()).toHaveLength(1)
    await key(input(), 'Escape')
    await vi.waitFor(() => expect(dialog()).toBeNull())
    await open()
    expect(query.value).toBe('')
    expect(input().value).toBe('')
    expect(options()).toHaveLength(3)
  })

  it('calls onValueChange with the query and the details', async () => {
    const onValueChange = vi.fn()
    mount(() => palette({ onValueChange }))
    await open()
    await type('go')
    expect(onValueChange).toHaveBeenCalledWith(
      'go',
      expect.objectContaining({ reason: 'input-change' }),
    )
  })

  it('reads a filter prop and a limit', async () => {
    mount(() => palette({ filter: null, limit: 1 }))
    await open()
    await type('zzz')
    expect(options()).toHaveLength(1)
  })

  it('renders the Status children once the query settled, with count and settled in the slot', async () => {
    mount(() => palette({}, { status: { delay: 120 } }))
    await open()
    expect(byId('count')).toBeNull()
    await type('go')
    expect(byId('count')).toBeNull()
    await vi.waitFor(() => expect(byId('count')?.textContent).toBe('2:true'))
    await type('')
    expect(byId('count')).toBeNull()
  })

  it('has no region inside the List and logs nothing for a complete palette', async () => {
    mount(() => palette())
    await open()
    await settle()
    expect(byId('list')!.querySelector('[role="status"]')).toBeNull()
  })

  it('toggles with the hotkey, writes aria-keyshortcuts on the Trigger and prevents the browser action', async () => {
    mount(() => palette({ hotkey: 'Mod+K' }))
    await settle()
    await vi.waitFor(() => expect(byId('trigger')!.getAttribute('aria-keyshortcuts')).toMatch(/K$/))
    const keys = byId('trigger')!.getAttribute('aria-keyshortcuts')!
    const init = { key: 'k', ctrlKey: keys.startsWith('Control'), metaKey: keys.startsWith('Meta') }
    const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true })
    document.body.dispatchEvent(event)
    await settle()
    expect(event.defaultPrevented).toBe(true)
    expect(dialog()).not.toBeNull()
    document.activeElement!.dispatchEvent(
      new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true }),
    )
    await settle()
    await vi.waitFor(() => expect(dialog()).toBeNull())
  })

  it('opens and closes through a handle with a detached Trigger', async () => {
    const handle = Spotlight.createHandle()
    mount(() => [
      h(Spotlight.Trigger, { handle, 'data-testid': 'detached' }, () => 'Detached'),
      h(Spotlight.Root, { handle, items: COMMANDS }, () =>
        h(Spotlight.Portal, null, () =>
          h(Spotlight.Popup, { 'data-testid': 'popup' }, () => [
            h(Spotlight.Title, null, () => 'Commands'),
            h(Spotlight.Input, { 'aria-label': 'Search', 'data-testid': 'input' }),
            h(Spotlight.Close, null, () => 'Close'),
          ]),
        ),
      ),
    ])
    await settle()
    expect(handle.isOpen).toBe(false)
    await press(byId('detached')!)
    await vi.waitFor(() => expect(dialog()).not.toBeNull())
    expect(handle.isOpen).toBe(true)
    handle.close()
    await settle()
    await vi.waitFor(() => expect(dialog()).toBeNull())
  })

  it('exposes the actions through actionsRef', async () => {
    const actions: { current: { close(): void; unmount(): void } | null } = { current: null }
    mount(() => palette({ actionsRef: actions }))
    await open()
    actions.current!.close()
    await settle()
    await vi.waitFor(() => expect(dialog()).toBeNull())
  })

  it('takes className, style and render on the parts', async () => {
    mount(() =>
      palette(
        {},
        {
          popup: { className: 'p', style: { color: 'red' } },
          input: { className: (state: { disabled: boolean }) => (state.disabled ? 'off' : 'on') },
        },
      ),
    )
    await open()
    expect(byId('popup')!.classList.contains('p')).toBe(true)
    expect(byId('popup')!.style.color).toBe('red')
    expect(input().classList.contains('on')).toBe(true)
  })

  it('moves focus to a ref given as initialFocus', async () => {
    const target = ref<HTMLElement | null>(null)
    mount(() =>
      h('div', [
        h('button', { ref: target, 'data-testid': 'other' }, 'x'),
        palette({}, { popup: { initialFocus: target } }),
      ]),
    )
    await open()
    await vi.waitFor(() => expect(document.activeElement).toBe(byId('other')))
  })

  it('warns once, in development, for a Popup with no name', async () => {
    mount(() =>
      h(Spotlight.Root, { items: COMMANDS }, () => [
        h(Spotlight.Trigger, { 'data-testid': 'trigger' }, () => 'Open'),
        h(Spotlight.Portal, null, () =>
          h(Spotlight.Popup, null, () => [
            h(Spotlight.Input, { 'aria-label': 'Search' }),
            h(Spotlight.Close, null, () => 'Close'),
          ]),
        ),
      ]),
    )
    await open()
    await settle()
    const messages = logs.flatMap((log) => log.mock.calls).map((call) => String(call[0]))
    expect(messages.filter((message) => message.includes('Spotlight'))).toHaveLength(1)
    for (const log of logs) log.mockClear()
  })

  it('throws for a part outside its Root', async () => {
    const container = document.createElement('div')
    const app = createApp({ render: () => h(Spotlight.Popup, null, () => 'x') })
    let error: Error | undefined
    app.config.errorHandler = (caught) => {
      error = caught as Error
    }
    app.mount(container)
    await settle()
    app.unmount()
    for (const log of logs) log.mockClear()
    expect(error?.message).toMatch(/^Base UI: SpotlightRootContext is missing/)
  })

  it('renders the Trigger on the server and hydrates it without a mismatch, open or not', async () => {
    for (const props of [{}, { defaultOpen: true }, { hotkey: 'Mod+K' }]) {
      const component = defineComponent({ render: () => palette(props) })
      const html = await renderToString(createSSRApp(component))
      expect(html).toContain('aria-haspopup="dialog"')
      expect(html).not.toContain('role="dialog"')
      expect(html).not.toContain('aria-keyshortcuts')
      const container = document.createElement('div')
      container.innerHTML = html
      document.body.append(container)
      const app = createSSRApp(component)
      app.mount(container)
      await settle()
      app.unmount()
      container.remove()
    }
  })
})
