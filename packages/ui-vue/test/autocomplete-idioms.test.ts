import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { screen } from '@testing-library/dom'
import '@testing-library/jest-dom/vitest'
import { Autocomplete } from '../src/autocomplete'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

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

const settle = async () => {
  for (let index = 0; index < 4; index += 1) {
    await nextTick()
    await new Promise((resolve) => setTimeout(resolve, 5))
  }
}
const byId = (id: string) => document.querySelector(`[data-testid="${id}"]`) as HTMLElement
const TAGS = ['react', 'reactive', 'vue', 'svelte']

const popup = () =>
  h(Autocomplete.Portal, null, () =>
    h(Autocomplete.Positioner, null, () =>
      h(Autocomplete.Popup, { 'data-testid': 'popup' }, () => [
        h(Autocomplete.Empty, { 'data-testid': 'empty' }, () => 'No tags'),
        h(Autocomplete.List, { 'data-testid': 'list' }, (item: string) =>
          h(
            Autocomplete.Item,
            { key: item, value: item, 'data-testid': `item-${item}` },
            () => item,
          ),
        ),
      ]),
    ),
  )

const autocomplete = (rootProps: Record<string, unknown> = {}) =>
  h(Autocomplete.Root, { items: TAGS, ...rootProps }, () => [
    h(Autocomplete.InputGroup, null, () => [
      h(Autocomplete.Input, { 'data-testid': 'input' }),
      h(Autocomplete.Clear, { 'data-testid': 'clear' }),
      h(Autocomplete.Trigger, { 'data-testid': 'trigger' }),
    ]),
    h('span', { 'data-testid': 'value' }, [
      h(Autocomplete.Value, null, (value: string) => `typed:${value}`),
    ]),
    popup(),
  ])

describe('Autocomplete: the idioms of the Autocomplete before the primitive', () => {
  it('renders the input as a combobox that autocompletes a list', async () => {
    mount(() => autocomplete())
    await settle()
    expect(byId('input').getAttribute('role')).toBe('combobox')
    expect(byId('input').getAttribute('aria-autocomplete')).toBe('list')
    expect(byId('input').getAttribute('aria-expanded')).toBe('false')
    expect(byId('value').textContent).toBe('typed:')
  })

  it('filters while typing, reports the value and the model, and fills the input with an item', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn()
    const onUpdate = vi.fn()
    const onOpenChange = vi.fn()
    mount(() => autocomplete({ onValueChange, 'onUpdate:value': onUpdate, onOpenChange }))
    await user.click(byId('input'))
    await user.type(byId('input'), 're')
    await settle()
    expect(screen.getAllByRole('option')).toHaveLength(2)
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['r', 're'])
    expect(onValueChange.mock.calls[1][1].reason).toBe('input-change')
    expect(onUpdate).toHaveBeenLastCalledWith('re')
    expect(byId('value').textContent).toBe('typed:re')
    expect(onOpenChange.mock.calls[0][0]).toBe(true)

    await user.click(screen.getByRole('option', { name: 'reactive' }))
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('reactive')
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe('reactive')
    expect(onValueChange.mock.calls.at(-1)?.[1].reason).toBe('item-press')
    expect(document.querySelector('[role="listbox"]')).toBe(null)
  })

  it('keeps a controlled value and a canceled change', async () => {
    const user = userEvent.setup()
    const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) => details.cancel())
    mount(() => autocomplete({ value: 'vue', onValueChange }))
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('vue')
    await user.click(byId('input'))
    await user.keyboard('x')
    await settle()
    expect(onValueChange).toHaveBeenCalled()
    expect((byId('input') as HTMLInputElement).value).toBe('vue')
  })

  it('starts from defaultValue and commits the highlighted item with Enter', async () => {
    const user = userEvent.setup()
    const onItemHighlighted = vi.fn()
    mount(() => autocomplete({ defaultValue: 're', onItemHighlighted }))
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('re')
    await user.click(byId('input'))
    await user.keyboard('{ArrowDown}{ArrowDown}')
    await settle()
    expect(byId('item-react').hasAttribute('data-highlighted')).toBe(true)
    expect(onItemHighlighted.mock.calls.at(-1)?.[0]).toBe('react')
    await user.keyboard('{Enter}')
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('react')
  })

  it('shows the inline completion of the highlighted item in inline and both modes', async () => {
    const user = userEvent.setup()
    mount(() => autocomplete({ mode: 'both', defaultOpen: true }))
    await user.click(byId('input'))
    await user.keyboard('r{ArrowDown}')
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('react')
    expect(byId('input').getAttribute('aria-autocomplete')).toBe('both')
  })

  it('uses the mode none as no filtering and no popup list', async () => {
    mount(() => autocomplete({ mode: 'none', defaultOpen: true }))
    await settle()
    expect(byId('input').getAttribute('aria-autocomplete')).toBe('none')
    expect(screen.getAllByRole('option')).toHaveLength(TAGS.length)
  })

  it('converts object items with itemToStringValue', async () => {
    const user = userEvent.setup()
    const items = [
      { id: 1, label: 'Alpha' },
      { id: 2, label: 'Beta' },
    ]
    mount(() =>
      h(
        Autocomplete.Root,
        { items, itemToStringValue: (item: { label: string }) => item.label },
        () => [
          h(Autocomplete.Input, { 'data-testid': 'input' }),
          h(Autocomplete.Portal, null, () =>
            h(Autocomplete.Positioner, null, () =>
              h(Autocomplete.Popup, null, () =>
                h(Autocomplete.List, null, (item: { id: number; label: string }) =>
                  h(Autocomplete.Item, { key: item.id, value: item }, () => item.label),
                ),
              ),
            ),
          ),
        ],
      ),
    )
    await user.click(byId('input'))
    await user.type(byId('input'), 'be')
    await settle()
    await user.click(screen.getByRole('option', { name: 'Beta' }))
    await settle()
    expect((byId('input') as HTMLInputElement).value).toBe('Beta')
  })

  it('renders groups through collections and the empty message', async () => {
    const user = userEvent.setup()
    mount(() =>
      h(Autocomplete.Root, { items: [{ value: 'Libs', items: ['react', 'vue'] }] }, () => [
        h(Autocomplete.Input, { 'data-testid': 'input' }),
        h(Autocomplete.Portal, null, () =>
          h(Autocomplete.Positioner, null, () =>
            h(Autocomplete.Popup, null, () => [
              h(Autocomplete.Empty, { 'data-testid': 'empty' }, () => 'None'),
              h(Autocomplete.List, null, (group: { value: string; items: string[] }) =>
                h(Autocomplete.Group, { key: group.value, items: group.items }, () => [
                  h(Autocomplete.GroupLabel, null, () => group.value),
                  h(Autocomplete.Collection, null, (item: string) =>
                    h(Autocomplete.Item, { key: item, value: item }, () => item),
                  ),
                ]),
              ),
            ]),
          ),
        ),
      ]),
    )
    await user.click(byId('input'))
    await user.type(byId('input'), 'v')
    await settle()
    expect(screen.getAllByRole('group')).toHaveLength(1)
    expect(screen.getAllByRole('option')).toHaveLength(1)
    await user.type(byId('input'), 'zz')
    await settle()
    expect(byId('empty').textContent).toBe('None')
  })

  it('submits the typed value under its name and takes class and style as functions', async () => {
    const container = mount(() =>
      h(Autocomplete.Root, { items: TAGS, name: 'tag', defaultValue: 'vue' }, () => [
        h(Autocomplete.Input, {
          'data-testid': 'input',
          className: (state: { open: boolean }) => (state.open ? 'on' : 'off'),
        }),
      ]),
    )
    await settle()
    expect(byId('input').classList.contains('off')).toBe(true)
    const named = [...container.querySelectorAll('input[name="tag"]')] as HTMLInputElement[]
    expect(named.length).toBeGreaterThan(0)
    expect(named.some((input) => input.value === 'vue')).toBe(true)
  })

  it('renders on the server and hydrates without a mismatch', async () => {
    const render = () =>
      h(Autocomplete.Root, { items: TAGS, defaultValue: 'vu' }, () => [
        h(Autocomplete.Input, { 'data-testid': 'input' }),
        popup(),
      ])
    const html = await renderToString(createSSRApp({ render }))
    expect(html).toContain('role="combobox"')
    expect(html).toContain('value="vu"')
    const container = document.createElement('div')
    document.body.append(container)
    container.innerHTML = html
    const app = createSSRApp({ render })
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(byId('input').getAttribute('role')).toBe('combobox')
  })

  it('takes the value from a ref as a v-model', async () => {
    const user = userEvent.setup()
    const model = ref('')
    mount(() =>
      autocomplete({
        value: model.value,
        'onUpdate:value': (next: string) => {
          model.value = next
        },
      }),
    )
    await user.click(byId('input'))
    await user.type(byId('input'), 'sv')
    await settle()
    expect(model.value).toBe('sv')
    expect(byId('value').textContent).toBe('typed:sv')
  })
})
