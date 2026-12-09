import { createApp, createSSRApp, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { GridList } from '../src/grid-list'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockClear(): void; mockRestore(): void }[] = []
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
  await nextTick()
  await nextTick()
  await new Promise((resolve) => setTimeout(resolve, 0))
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const key = (element: Element, name: string, init: KeyboardEventInit = {}) =>
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
const clearLogs = () => {
  for (const log of logs) log.mockClear()
}
const logged = () => logs.flatMap((log) => log.mock.calls).join(' ')

const NAMES: Record<string, string> = { a: 'Alpha', b: 'Beta', c: 'Gamma' }

const row = (value: string, props: Record<string, unknown> = {}, extra: VNode[] = []) =>
  h(GridList.Item, { key: value, value, 'data-testid': `row-${value}`, ...props }, () =>
    h(GridList.ItemContent, { 'data-testid': `content-${value}` }, () => [
      h(GridList.ItemText, { 'data-testid': `text-${value}` }, () => NAMES[value] ?? value),
      h(
        GridList.ItemDescription,
        { 'data-testid': `description-${value}` },
        () => `About ${value}`,
      ),
      h(GridList.ItemIndicator, { 'data-testid': `indicator-${value}` }, () => 'x'),
      ...extra,
    ]),
  )

const grid = (
  props: Record<string, unknown> = {},
  values: string[] = ['a', 'b', 'c'],
  rowProps: Record<string, Record<string, unknown>> = {},
) =>
  h(
    GridList.Root,
    { 'aria-label': 'Files', 'data-testid': 'root', ...props },
    {
      default: () => [
        ...values.map((value) => row(value, rowProps[value])),
        h(GridList.Empty, { 'data-testid': 'empty' }, () => 'No files'),
      ],
    },
  )

const serverRender = () =>
  h('div', [grid({ selectable: true, defaultValue: 'b', layout: 'grid', columns: 2 })])

describe('GridList: the idioms of the Grid List before the primitive', () => {
  it('renders a grid of rows with one gridcell each, named by their text and described, with the status region after', async () => {
    const container = mount(() => grid())
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.getAttribute('aria-label')).toBe('Files')
    expect(root.getAttribute('data-layout')).toBe('list')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    const first = byId(container, 'row-a')
    expect(first.tagName).toBe('DIV')
    expect(first.getAttribute('role')).toBe('row')
    expect(first.id).toMatch(/^base-ui-/)
    expect(byId(container, 'content-a').getAttribute('role')).toBe('gridcell')
    expect(byId(container, 'content-a').tagName).toBe('DIV')
    const text = byId(container, 'text-a')
    expect(text.tagName).toBe('SPAN')
    expect(text.id).toMatch(/^base-ui-/)
    expect(first.getAttribute('aria-labelledby')).toBe(text.id)
    expect(first.getAttribute('aria-describedby')).toBe(byId(container, 'description-a').id)
    const status = root.nextElementSibling as HTMLElement
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(byId(container, 'empty')).toBeNull()
  })

  it('exposes the Root and a row element as $el', async () => {
    const rootRef = ref<{ $el: Element } | null>(null)
    const itemRef = ref<{ $el: Element } | null>(null)
    const container = mount(() =>
      h(GridList.Root, { ref: rootRef, 'aria-label': 'x', 'data-testid': 'root' }, () =>
        h(GridList.Item, { ref: itemRef, value: 'a', 'data-testid': 'row-a' }, () =>
          h(GridList.ItemContent),
        ),
      ),
    )
    await settle()
    expect(rootRef.value!.$el).toBe(byId(container, 'root'))
    expect(itemRef.value!.$el).toBe(byId(container, 'row-a'))
  })

  it('makes the first row the only tab stop and the arrow keys move the focus', async () => {
    const container = mount(() => grid({}, ['a', 'b', 'c'], { a: { disabled: true } }))
    await settle()
    expect(byId(container, 'row-a').getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'row-a').hasAttribute('data-disabled')).toBe(true)
    const tabbable = [...container.querySelectorAll('[role="row"]')].filter(
      (element) => element.getAttribute('tabindex') === '0',
    )
    expect(tabbable).toHaveLength(1)
    const start = tabbable[0] as HTMLElement
    start.focus()
    const next = start.nextElementSibling as HTMLElement
    key(start, 'ArrowDown')
    await settle()
    expect(document.activeElement).toBe(next)
    await settle()
    expect(next.getAttribute('tabindex')).toBe('0')
    expect(next.hasAttribute('data-highlighted')).toBe(true)
    expect(start.getAttribute('tabindex')).toBe('-1')
  })

  it('sets the state attributes on the Root and the row parts', async () => {
    const container = mount(() =>
      grid({ selectable: true, multiple: true, disabled: true, defaultValue: ['a'] }),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.hasAttribute('data-selectable')).toBe(true)
    expect(root.hasAttribute('data-multiple')).toBe(true)
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(byId(container, 'row-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'content-a').hasAttribute('data-selected')).toBe(true)
    expect(byId(container, 'row-b').hasAttribute('data-selected')).toBe(false)
  })

  it('selects on a press: valueChange then update:value, with the pointer reason, and on Space with the keyboard reason', async () => {
    const valueChange = vi.fn()
    const model = vi.fn()
    const container = mount(() =>
      grid({ selectable: true, onValueChange: valueChange, 'onUpdate:value': model }),
    )
    await settle()
    byId(container, 'row-b').click()
    await settle()
    expect(valueChange).toHaveBeenCalledTimes(1)
    expect(valueChange.mock.calls[0][0]).toBe('b')
    expect(valueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(model.mock.calls).toEqual([['b']])
    expect(byId(container, 'row-b').getAttribute('aria-selected')).toBe('true')
    byId(container, 'row-c').focus()
    key(byId(container, 'row-c'), ' ')
    await settle()
    expect(valueChange.mock.calls.at(-1)![1].reason).toBe('keyboard')
    expect(byId(container, 'row-c').getAttribute('aria-selected')).toBe('true')
    expect(byId(container, 'row-b').getAttribute('aria-selected')).toBe('false')
  })

  it('selects several rows with multiple, in an array, and keeps the last with disallowEmptySelection', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      grid({
        selectable: true,
        multiple: true,
        disallowEmptySelection: true,
        defaultValue: ['a'],
        onValueChange: valueChange,
      }),
    )
    await settle()
    byId(container, 'row-c').click()
    await settle()
    expect(valueChange.mock.calls.map((call) => call[0])).toEqual([['a', 'c']])
    byId(container, 'row-a').click()
    byId(container, 'row-c').click()
    await settle()
    expect(valueChange.mock.calls.at(-1)![0]).not.toEqual([])
    expect(byId(container, 'row-c').getAttribute('aria-selected')).toBe('true')
  })

  it('follows a v-model:value, keeps a controlled value the parent holds and refuses a canceled change', async () => {
    const value = ref<string | null>('a')
    const container = mount(() =>
      grid({
        selectable: true,
        value: value.value,
        'onUpdate:value': (next: string) => (value.value = next),
      }),
    )
    await settle()
    expect(byId(container, 'row-a').getAttribute('aria-selected')).toBe('true')
    byId(container, 'row-b').click()
    await settle()
    expect(value.value).toBe('b')
    expect(byId(container, 'row-b').getAttribute('aria-selected')).toBe('true')

    const held = mount(() => grid({ selectable: true, value: 'a', onValueChange: () => {} }))
    await settle()
    byId(held, 'row-c').click()
    await settle()
    expect(byId(held, 'row-a').getAttribute('aria-selected')).toBe('true')
    expect(byId(held, 'row-c').getAttribute('aria-selected')).toBe('false')

    const canceled = mount(() =>
      grid({
        selectable: true,
        onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await settle()
    byId(canceled, 'row-b').click()
    await settle()
    expect(byId(canceled, 'row-b').getAttribute('aria-selected')).toBe('false')
  })

  it('compares object values with isItemEqualToValue', async () => {
    const values = [{ id: 1 }, { id: 2 }]
    const container = mount(() =>
      h(
        GridList.Root,
        {
          'aria-label': 'x',
          selectable: true,
          value: { id: 2 },
          isItemEqualToValue: (item: { id: number }, selected: { id: number }) =>
            item.id === selected.id,
        },
        () =>
          values.map((value) =>
            h(GridList.Item, { key: value.id, value, 'data-testid': `row-${value.id}` }, () =>
              h(GridList.ItemContent),
            ),
          ),
      ),
    )
    await settle()
    expect(byId(container, 'row-1').getAttribute('aria-selected')).toBe('false')
    expect(byId(container, 'row-2').getAttribute('aria-selected')).toBe('true')
  })

  it('activates a row with Enter, and with a press when it does not select on press, with the action listener', async () => {
    const action = vi.fn()
    const container = mount(() =>
      grid({}, ['a', 'b', 'c'], { a: { onAction: action }, b: { onAction: action } }),
    )
    await settle()
    byId(container, 'row-a').focus()
    key(byId(container, 'row-a'), 'Enter')
    await settle()
    expect(action).toHaveBeenCalledTimes(1)
    byId(container, 'row-b').click()
    await settle()
    expect(action).toHaveBeenCalledTimes(2)
    expect(typeof action.mock.calls[0][0]).toBe('object')
  })

  it('shows the indicator while the row is selected and toggles it with a press on it', async () => {
    const valueChange = vi.fn()
    const container = mount(() =>
      grid({
        selectable: true,
        selectOnPress: false,
        defaultValue: 'a',
        onValueChange: valueChange,
      }),
    )
    await settle()
    const indicator = byId(container, 'indicator-a')
    expect(indicator.tagName).toBe('SPAN')
    expect(indicator.getAttribute('aria-hidden')).toBe('true')
    expect(byId(container, 'indicator-b')).toBeNull()
    byId(container, 'row-c').click()
    await settle()
    expect(valueChange).not.toHaveBeenCalled()
    byId(container, 'row-c').focus()
    key(byId(container, 'row-c'), ' ')
    await settle()
    expect(valueChange.mock.calls.at(-1)![0]).toBe('c')
    await settle()
    expect(byId(container, 'indicator-c')).not.toBeNull()
  })

  it('keeps the indicator mounted with keepMounted', async () => {
    const container = mount(() =>
      h(GridList.Root, { 'aria-label': 'x', selectable: true }, () =>
        h(GridList.Item, { value: 'a' }, () =>
          h(GridList.ItemContent, null, () =>
            h(GridList.ItemIndicator, { keepMounted: true, 'data-testid': 'indicator' }),
          ),
        ),
      ),
    )
    await settle()
    expect(byId(container, 'indicator')).not.toBeNull()
    expect(byId(container, 'indicator').hasAttribute('data-selected')).toBe(false)
  })

  it('shows the Empty part and sets data-empty while there are no rows', async () => {
    const values = ref(['a'])
    const container = mount(() => grid({}, values.value))
    await settle()
    expect(byId(container, 'empty')).toBeNull()
    values.value = []
    await settle()
    expect(byId(container, 'empty').textContent).toBe('No files')
    expect(byId(container, 'root').hasAttribute('data-empty')).toBe(true)
  })

  it('names a Group by its label and renders it as a rowgroup', async () => {
    const container = mount(() =>
      h(GridList.Root, { 'aria-label': 'x' }, () =>
        h(GridList.Group, { 'data-testid': 'group' }, () => [
          h(GridList.GroupLabel, { 'data-testid': 'label' }, () => 'Recent'),
          h(GridList.Item, { value: 'a' }, () => h(GridList.ItemContent)),
        ]),
      ),
    )
    await settle()
    const group = byId(container, 'group')
    expect(group.getAttribute('role')).toBe('rowgroup')
    expect(group.getAttribute('aria-labelledby')).toBe(byId(container, 'label').id)
    expect(byId(container, 'label').getAttribute('aria-hidden')).toBe('true')
  })

  it('renders an ItemHandle as an aria-hidden span and draggable rows with allowMove', async () => {
    const container = mount(() => grid({ allowMove: true }, ['a'], {}))
    await settle()
    expect(byId(container, 'row-a').getAttribute('draggable')).toBe('true')
    const handled = mount(() =>
      h(GridList.Root, { 'aria-label': 'x', allowMove: true }, () =>
        h(GridList.Item, { value: 'a', 'data-testid': 'row' }, () =>
          h(GridList.ItemContent, null, () => h(GridList.ItemHandle, { 'data-testid': 'handle' })),
        ),
      ),
    )
    await settle()
    const handle = byId(handled, 'handle')
    expect(handle.tagName).toBe('SPAN')
    expect(handle.getAttribute('aria-hidden')).toBe('true')
    expect(handle.getAttribute('draggable')).toBe('true')
    expect(byId(handled, 'row').getAttribute('draggable')).toBeNull()
  })

  it('moves rows through actionsRef and reports the move in itemMove', async () => {
    const moved = vi.fn()
    const actions = {
      current: null as null | {
        startMove(): void
        completeMove(target: unknown, position: string): boolean
        cancelMove(): void
      },
    }
    const container = mount(() =>
      grid({
        allowMove: true,
        actionsRef: actions,
        onItemMove: moved,
        selectable: true,
        defaultValue: 'a',
      }),
    )
    await settle()
    expect(typeof actions.current!.startMove).toBe('function')
    byId(container, 'row-a').focus()
    actions.current!.startMove()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-moving')).toBe(true)
    actions.current!.cancelMove()
    await settle()
    expect(byId(container, 'root').hasAttribute('data-moving')).toBe(false)
    actions.current!.startMove()
    expect(actions.current!.completeMove('c', 'after')).toBe(true)
    await settle()
    expect(moved).toHaveBeenCalledTimes(1)
    expect(moved.mock.calls[0][0].target).toBe('c')
    expect(byId(container, 'root').hasAttribute('data-moving')).toBe(false)
    byId(container, 'row-a').focus()
    key(byId(container, 'row-a'), 'x', { ctrlKey: true })
    await settle()
    expect(byId(container, 'root').hasAttribute('data-moving')).toBe(true)
    byId(container, 'row-c').focus()
    key(byId(container, 'row-c'), 'v', { ctrlKey: true })
    await settle()
    expect(moved).toHaveBeenCalledTimes(2)
    expect(moved.mock.calls[1][0].target).toBe('c')
    expect(moved.mock.calls[1][1].reason).toBe('keyboard')
    expect(byId(container, 'root').hasAttribute('data-moving')).toBe(false)
  })

  it('reports the highlighted row with highlightChange and follows highlightedValue', async () => {
    const highlighted = vi.fn()
    const target = ref('a')
    const container = mount(() =>
      grid({ highlightedValue: target.value, onHighlightChange: highlighted }),
    )
    await settle()
    byId(container, 'row-b').focus()
    await settle()
    expect(highlighted.mock.calls.at(-1)![0]).toBe('b')
    byId(container, 'row-b').blur()
    await settle()
    expect(highlighted.mock.calls.at(-1)![0]).toBeNull()
  })

  it('takes labels for the status region text', async () => {
    const container = mount(() => grid({ selectable: true, labels: { selected: 'Chosen {name}' } }))
    await settle()
    byId(container, 'row-b').click()
    await new Promise((resolve) => setTimeout(resolve, 150))
    const status = byId(container, 'root').nextElementSibling as HTMLElement
    expect(status.textContent).toContain('Chosen')
  })

  it('lays rows out as a grid with columns and moves with the arrow keys across it', async () => {
    const container = mount(() => grid({ layout: 'grid', columns: 2 }, ['a', 'b', 'c', 'd']))
    await settle()
    expect(byId(container, 'root').getAttribute('data-layout')).toBe('grid')
    byId(container, 'row-a').focus()
    key(byId(container, 'row-a'), 'ArrowDown')
    await settle()
    expect(document.activeElement).toBe(byId(container, 'row-c'))
    key(byId(container, 'row-c'), 'ArrowRight')
    await settle()
    expect(document.activeElement).toBe(byId(container, 'row-d'))
  })

  it('takes items, virtualized and index for rows that are not all mounted', async () => {
    const items = Array.from({ length: 50 }, (_, index) => `r${index}`)
    const container = mount(() =>
      h(
        GridList.Root,
        { 'aria-label': 'x', virtualized: true, items, 'data-testid': 'root' },
        () => [
          h(GridList.Item, { value: 'r10', index: 10, 'data-testid': 'row-10' }, () =>
            h(GridList.ItemContent),
          ),
          h(GridList.Item, { value: 'r11', index: 11, 'data-testid': 'row-11' }, () =>
            h(GridList.ItemContent),
          ),
        ],
      ),
    )
    await settle()
    expect(byId(container, 'root').getAttribute('aria-rowcount')).toBe('50')
    expect(byId(container, 'row-10').getAttribute('aria-rowindex')).toBe('11')
  })

  it('takes class, className, style and render on the parts', async () => {
    const container = mount(() =>
      h(
        GridList.Root,
        {
          'aria-label': 'x',
          'data-testid': 'root',
          class: 'own',
          style: { color: 'red' },
          render: h('section'),
        },
        () =>
          h(
            GridList.Item,
            { value: 'a', 'data-testid': 'row', className: 'row-class', style: { top: '1px' } },
            () =>
              h(GridList.ItemContent, null, () =>
                h(GridList.ItemText, { render: h('b'), 'data-testid': 'text' }, () => 'A'),
              ),
          ),
      ),
    )
    await settle()
    const root = byId(container, 'root')
    expect(root.tagName).toBe('SECTION')
    expect(root.classList.contains('own')).toBe(true)
    expect(root.style.color).toBe('red')
    expect(byId(container, 'row').classList.contains('row-class')).toBe(true)
    expect(byId(container, 'row').style.top).toBe('1px')
    expect(byId(container, 'text').tagName).toBe('B')
  })

  it('shows rows the parent adds and removes', async () => {
    const values = ref(['a', 'b'])
    const container = mount(() => grid({ selectable: true, defaultValue: 'a' }, values.value))
    await settle()
    values.value = ['a', 'b', 'c']
    await settle()
    expect(byId(container, 'row-c')).not.toBeNull()
    values.value = ['b', 'c']
    await settle()
    expect(byId(container, 'row-a')).toBeNull()
    expect(
      [...container.querySelectorAll('[role="row"]')].some(
        (r) => r.getAttribute('tabindex') === '0',
      ),
    ).toBe(true)
  })

  it('throws for a part outside a Root or outside an Item', async () => {
    expect(() => mount(() => h(GridList.Item, { value: 'a' }))).toThrow(
      /GridListRootContext is missing/,
    )
    clearLogs()
    expect(() =>
      mount(() => h(GridList.Root, { 'aria-label': 'x' }, () => h(GridList.ItemText))),
    ).toThrow(/GridListItemContext is missing/)
    clearLogs()
    expect(() =>
      mount(() => h(GridList.Root, { 'aria-label': 'x' }, () => h(GridList.GroupLabel))),
    ).toThrow(/GridListGroupContext is missing/)
    clearLogs()
  })

  it('warns while nothing names the Root', async () => {
    mount(() =>
      h(GridList.Root, null, () => h(GridList.Item, { value: 'a' }, () => h(GridList.ItemContent))),
    )
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(logged()).toMatch(/GridList/)
    clearLogs()
  })

  it('renders on the server and hydrates without logging', async () => {
    const html = await renderToString(createSSRApp({ render: serverRender }))
    expect(html).toContain('role="grid"')
    expect(html).toContain('data-layout="grid"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const app = createSSRApp({ render: serverRender })
    app.mount(container)
    cleanups.push(() => {
      app.unmount()
      container.remove()
    })
    await settle()
    expect(container.querySelectorAll('[role="row"]')).toHaveLength(3)
  })
})
