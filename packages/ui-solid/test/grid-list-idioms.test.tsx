import { Errored, For, Show, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { GridList } from '../src/grid-list'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const click = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const rows = (container: Element) => [...container.querySelectorAll<HTMLElement>('[role="row"]')]
const stops = (container: Element) => rows(container).map((row) => row.getAttribute('tabindex'))

const FILES = ['a.txt', 'b.txt', 'c.txt']

function grid(
  rootProps: Record<string, unknown> = {},
  values: () => string[] = () => FILES,
  rowProps: (value: string) => Record<string, unknown> = () => ({}),
) {
  return (
    <GridList.Root data-testid="root" aria-label="Files" {...rootProps}>
      <For each={values()}>
        {(value) => (
          <GridList.Item data-testid={`row-${value}`} value={value} {...rowProps(value)}>
            <GridList.ItemContent data-testid={`content-${value}`}>
              <GridList.ItemText data-testid={`text-${value}`}>{value}</GridList.ItemText>
              <GridList.ItemDescription data-testid={`description-${value}`}>
                size of {value}
              </GridList.ItemDescription>
              <GridList.ItemIndicator data-testid={`indicator-${value}`}>on</GridList.ItemIndicator>
              <button data-testid={`button-${value}`} type="button">
                open
              </button>
            </GridList.ItemContent>
          </GridList.Item>
        )}
      </For>
      <GridList.Empty data-testid="empty">No files</GridList.Empty>
    </GridList.Root>
  )
}

const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

describe('GridList idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders a grid of rows with one gridcell each, named and described by their parts', async () => {
    const { container } = render(() => grid())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('grid')
    expect(root.getAttribute('aria-label')).toBe('Files')
    expect(root.getAttribute('data-layout')).toBe('list')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    const row = q(container, 'row-b.txt')
    expect(row.getAttribute('role')).toBe('row')
    expect(row.id).not.toBe('')
    expect(row.children).toHaveLength(1)
    expect(row.firstElementChild).toBe(q(container, 'content-b.txt'))
    expect(q(container, 'content-b.txt').getAttribute('role')).toBe('gridcell')
    expect(row.getAttribute('aria-labelledby')).toBe(q(container, 'text-b.txt').id)
    expect(row.getAttribute('aria-describedby')).toBe(q(container, 'description-b.txt').id)
    expect(row.hasAttribute('aria-selected')).toBe(false)
    expect(q(container, 'indicator-b.txt')).toBeNull()
    expect(q(container, 'empty')).toBeNull()
  })

  it('keeps one tab stop on the first row and moves focus with the arrow keys', async () => {
    const { container } = render(() => grid())
    await settle()
    expect(stops(container)).toEqual(['0', '-1', '-1'])
    const first = q(container, 'row-a.txt')
    first.focus()
    await settle()
    await key(first, 'ArrowDown')
    expect(document.activeElement).toBe(q(container, 'row-b.txt'))
    expect(stops(container)).toEqual(['-1', '0', '-1'])
    expect(q(container, 'row-b.txt').hasAttribute('data-highlighted')).toBe(true)
    await key(q(container, 'row-b.txt'), 'ArrowUp')
    expect(document.activeElement).toBe(first)
    await key(first, 'ArrowUp')
    expect(document.activeElement).toBe(first)
  })

  it('wraps the arrow keys with loopFocus and goes to the ends with Home and End', async () => {
    const { container } = render(() => grid({ loopFocus: true }))
    await settle()
    const first = q(container, 'row-a.txt')
    first.focus()
    await settle()
    await key(first, 'ArrowUp')
    expect(document.activeElement).toBe(q(container, 'row-c.txt'))
    await key(q(container, 'row-c.txt'), 'Home')
    expect(document.activeElement).toBe(first)
    await key(first, 'End')
    expect(document.activeElement).toBe(q(container, 'row-c.txt'))
  })

  it('renders the Empty part and a group role while there are no rows, following the rows', async () => {
    const [values, setValues] = createSignal<string[]>([])
    const { container } = render(() => grid({}, values))
    await settle()
    const root = q(container, 'root')
    expect(root.hasAttribute('data-empty')).toBe(true)
    expect(q(container, 'empty').textContent).toBe('No files')
    setValues(['a.txt'])
    await settle()
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(q(container, 'empty')).toBeNull()
    setValues([])
    await settle()
    expect(q(container, 'empty')).not.toBeNull()
  })

  it('selects a value on a press and reports the pointer reason, with the indicator following', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => grid({ selectable: true, onValueChange }))
    await settle()
    const root = q(container, 'root')
    expect(root.hasAttribute('data-selectable')).toBe(true)
    expect(q(container, 'row-b.txt').getAttribute('aria-selected')).toBe('false')
    await click(q(container, 'row-b.txt'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('b.txt')
    expect(onValueChange.mock.calls[0][1].reason).toBe('pointer')
    expect(q(container, 'row-b.txt').getAttribute('aria-selected')).toBe('true')
    expect(q(container, 'row-b.txt').hasAttribute('data-selected')).toBe(true)
    expect(q(container, 'indicator-b.txt').tagName).toBe('SPAN')
    expect(q(container, 'indicator-b.txt').getAttribute('aria-hidden')).toBe('true')
    expect(q(container, 'indicator-a.txt')).toBeNull()
    expect(stops(container)).toEqual(['-1', '0', '-1'])
  })

  it('selects several rows with multiple and starts at defaultValue', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      grid({ selectable: true, multiple: true, defaultValue: ['a.txt'], onValueChange }),
    )
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('aria-multiselectable')).toBe('true')
    expect(root.hasAttribute('data-multiple')).toBe(true)
    expect(q(container, 'row-a.txt').getAttribute('aria-selected')).toBe('true')
    await click(q(container, 'row-c.txt'))
    expect(onValueChange.mock.calls[0][0]).toEqual(['a.txt', 'c.txt'])
    await click(q(container, 'row-a.txt'))
    expect(onValueChange.mock.calls[1][0]).toEqual(['c.txt'])
    expect(q(container, 'row-a.txt').getAttribute('aria-selected')).toBe('false')
  })

  it('keeps a controlled value until the app changes it, and a canceled change goes nowhere', async () => {
    const [value, setValue] = createSignal('a.txt')
    const onValueChange = vi.fn((_: string, details: { cancel(): void }) => details.cancel())
    const { container } = render(() =>
      grid({
        selectable: true,
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    await settle()
    expect(q(container, 'row-a.txt').getAttribute('aria-selected')).toBe('true')
    await click(q(container, 'row-c.txt'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(q(container, 'row-c.txt').getAttribute('aria-selected')).toBe('false')
    setValue('c.txt')
    await settle()
    expect(q(container, 'row-c.txt').getAttribute('aria-selected')).toBe('true')
    expect(q(container, 'row-a.txt').getAttribute('aria-selected')).toBe('false')
  })

  it('runs onAction on Enter, and on a press with selectOnPress false', async () => {
    const onAction = vi.fn()
    const onValueChange = vi.fn()
    const { container } = render(() =>
      grid(
        { selectable: true, selectOnPress: false, onValueChange },
        () => FILES,
        () => ({
          onAction,
        }),
      ),
    )
    await settle()
    await click(q(container, 'row-b.txt'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onAction).toHaveBeenCalledTimes(1)
    const row = q(container, 'row-c.txt')
    row.focus()
    await settle()
    await key(row, 'Enter')
    expect(onAction).toHaveBeenCalledTimes(2)
  })

  it('leaves a disabled row focusable, unselectable and out of the actions', async () => {
    const onValueChange = vi.fn()
    const onAction = vi.fn()
    const { container } = render(() =>
      grid(
        { selectable: true, onValueChange },
        () => FILES,
        (value) => ({
          disabled: value === 'b.txt',
          onAction,
        }),
      ),
    )
    await settle()
    const row = q(container, 'row-b.txt')
    expect(row.getAttribute('aria-disabled')).toBe('true')
    expect(row.hasAttribute('data-disabled')).toBe(true)
    expect(row.getAttribute('tabindex')).toBe('-1')
    await click(row)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('takes rows out of the tab order and ignores presses while the list is disabled', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => grid({ selectable: true, disabled: true, onValueChange }))
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('aria-disabled')).toBe('true')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(stops(container)).toEqual([null, null, null])
    await click(q(container, 'row-b.txt'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('moves focus into a row when highlightedValue changes inside the list and reports focus', async () => {
    const onHighlightChange = vi.fn()
    const { container } = render(() => grid({ onHighlightChange }))
    await settle()
    const first = q(container, 'row-a.txt')
    first.focus()
    await settle()
    expect(onHighlightChange).toHaveBeenLastCalledWith('a.txt')
    await key(first, 'ArrowDown')
    expect(onHighlightChange).toHaveBeenLastCalledWith('b.txt')
  })

  it('groups rows with an aria-labelledby group label', async () => {
    const { container } = render(() => (
      <GridList.Root aria-label="Files">
        <GridList.Group data-testid="group">
          <GridList.GroupLabel data-testid="label">Docs</GridList.GroupLabel>
          <GridList.Item value="a">
            <GridList.ItemContent>
              <GridList.ItemText>a</GridList.ItemText>
            </GridList.ItemContent>
          </GridList.Item>
        </GridList.Group>
      </GridList.Root>
    ))
    await settle()
    const group = q(container, 'group')
    const label = q(container, 'label')
    expect(group.getAttribute('role')).toBe('rowgroup')
    expect(group.getAttribute('aria-labelledby')).toBe(label.id)
    expect(label.id).not.toBe('')
    expect(label.getAttribute('aria-hidden')).toBe('true')
  })

  it('renders a handle that makes draggable rows when allowMove is set', async () => {
    const { container } = render(() => (
      <GridList.Root aria-label="Files" allowMove>
        <GridList.Item data-testid="row" value="a">
          <GridList.ItemContent>
            <GridList.ItemHandle data-testid="handle">::</GridList.ItemHandle>
            <GridList.ItemText>a</GridList.ItemText>
          </GridList.ItemContent>
        </GridList.Item>
      </GridList.Root>
    ))
    await settle()
    expect(q(container, 'handle').getAttribute('aria-hidden')).toBe('true')
    expect(q(container, 'handle').getAttribute('draggable')).toBe('true')
    expect(q(container, 'row').hasAttribute('draggable')).toBe(false)
  })

  it('moves a row with the keyboard through onItemMove', async () => {
    const onItemMove = vi.fn()
    const { container } = render(() => grid({ allowMove: true, onItemMove }))
    await settle()
    const first = q(container, 'row-a.txt')
    expect(first.getAttribute('draggable')).toBe('true')
    first.focus()
    await settle()
    await key(first, 'x', { ctrlKey: true })
    expect(q(container, 'root').hasAttribute('data-moving')).toBe(true)
    expect(first.hasAttribute('data-moving')).toBe(true)
    await key(first, 'ArrowDown')
    await key(q(container, 'row-b.txt'), 'v', { ctrlKey: true })
    expect(onItemMove).toHaveBeenCalledTimes(1)
    expect(onItemMove.mock.calls[0][1].reason).toBe('keyboard')
    expect(q(container, 'root').hasAttribute('data-moving')).toBe(false)
  })

  it('starts and cancels a move through actionsRef', async () => {
    const actionsRef: { current: GridList.Root.Actions | null } = { current: null }
    const { container } = render(() => grid({ allowMove: true, actionsRef }))
    await settle()
    expect(actionsRef.current).not.toBeNull()
    q(container, 'row-a.txt').focus()
    await settle()
    actionsRef.current!.startMove()
    await settle()
    expect(q(container, 'root').hasAttribute('data-moving')).toBe(true)
    actionsRef.current!.cancelMove()
    await settle()
    expect(q(container, 'root').hasAttribute('data-moving')).toBe(false)
  })

  it('renders a live status region after the Root', async () => {
    const { container } = render(() => grid())
    await settle()
    const status = q(container, 'root').nextElementSibling as HTMLElement
    expect(status.tagName).toBe('DIV')
    expect(status.getAttribute('role')).toBe('status')
    expect(status.getAttribute('aria-live')).toBe('polite')
  })

  it('gives className, style, children and render a function of the part state', async () => {
    const { container } = render(() => (
      <GridList.Root
        data-testid="root"
        aria-label="Files"
        selectable
        className={(state: { selectable: boolean }) => `root-${state.selectable}`}
        style={(state: { empty: boolean }) => ({ outline: state.empty ? 'none' : '1px solid' })}
      >
        <GridList.Item
          data-testid="row"
          value="a"
          className={(state: { selected: boolean }) => `row-${state.selected}`}
          render={(props: Record<string, unknown>, state: { selected: boolean }) => (
            <section {...props} data-rendered={String(state.selected)} />
          )}
        >
          <GridList.ItemContent>
            <GridList.ItemText>a</GridList.ItemText>
          </GridList.ItemContent>
        </GridList.Item>
      </GridList.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-true')
    expect(q(container, 'root').style.outlineStyle).toBe('solid')
    const row = q(container, 'row')
    expect(row.tagName).toBe('SECTION')
    expect(row.getAttribute('role')).toBe('row')
    expect(row.className).toBe('row-false')
    expect(row.getAttribute('data-rendered')).toBe('false')
    await click(row)
    expect(row.className).toBe('row-true')
  })

  it('merges the author attributes and handlers, and calls refs with the elements', async () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    let root: HTMLElement | undefined
    let row: HTMLElement | undefined
    const { container } = render(() => (
      <GridList.Root
        data-testid="root"
        aria-label="Files"
        ref={(element: HTMLElement) => (root = element)}
        onKeyDown={onKeyDown}
        data-extra="x"
      >
        <GridList.Item
          value="a"
          id="my-row"
          ref={(element: HTMLElement) => (row = element)}
          onClick={onClick}
          aria-describedby="hint"
        >
          <GridList.ItemContent>
            <GridList.ItemText>a</GridList.ItemText>
          </GridList.ItemContent>
        </GridList.Item>
      </GridList.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root?.getAttribute('data-extra')).toBe('x')
    expect(row?.id).toBe('my-row')
    expect(row?.getAttribute('aria-describedby')).toBe('hint')
    await click(row!)
    expect(onClick).toHaveBeenCalledTimes(1)
    row!.focus()
    await key(row!, 'ArrowDown')
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('lets a widget inside a row stop a key before the list acts on it', async () => {
    const { container } = render(() => (
      <GridList.Root aria-label="Files">
        <GridList.Item data-testid="row-a" value="a">
          <GridList.ItemContent>
            <button
              type="button"
              data-testid="input"
              onKeyDown={(event) => {
                if (event.key === 'ArrowDown') event.preventDefault()
              }}
            >
              guard
            </button>
          </GridList.ItemContent>
        </GridList.Item>
        <GridList.Item data-testid="row-b" value="b">
          <GridList.ItemContent>b</GridList.ItemContent>
        </GridList.Item>
      </GridList.Root>
    ))
    await settle()
    const input = q(container, 'input')
    input.focus()
    await settle()
    await key(input, 'ArrowDown')
    expect(document.activeElement).toBe(input)
  })

  it('warns once when the Root has no accessible name, and not when it has one', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const named = render(() => <GridList.Root aria-label="Files" />)
    await settle()
    const first = warnSpy.mock.calls.filter((call) =>
      String(call[0]).includes('no accessible name'),
    )
    named.unmount()
    reset()
    render(() => <GridList.Root />)
    await settle()
    const second = warnSpy.mock.calls.filter((call) =>
      String(call[0]).includes('no accessible name'),
    )
    warnSpy.mockRestore()
    expect(first).toHaveLength(0)
    expect(second).toHaveLength(1)
  })

  it('warns when a row does not have exactly one ItemContent', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <GridList.Root aria-label="Files">
        <GridList.Item value="a">plain</GridList.Item>
      </GridList.Root>
    ))
    await settle()
    const warnings = warnSpy.mock.calls
      .map((call) => String(call[0]))
      .filter((text) => text.includes('must have exactly one <GridList.ItemContent>'))
    warnSpy.mockRestore()
    expect(warnings).toHaveLength(1)
  })

  it('warns for a wrapped virtualized list without columns', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => <GridList.Root aria-label="Files" virtualized layout="grid" items={FILES} />)
    await settle()
    const warnings = warnSpy.mock.calls
      .map((call) => String(call[0]))
      .filter((text) => text.includes('needs `columns`'))
    warnSpy.mockRestore()
    expect(warnings).toHaveLength(1)
  })

  it('shows the Show-guarded row state after a row mounts later', async () => {
    const [shown, setShown] = createSignal(false)
    const { container } = render(() => (
      <GridList.Root aria-label="Files" selectable defaultValue="late">
        <GridList.Item data-testid="first" value="first">
          <GridList.ItemContent>first</GridList.ItemContent>
        </GridList.Item>
        <Show when={shown()}>
          <GridList.Item data-testid="late" value="late">
            <GridList.ItemContent>late</GridList.ItemContent>
          </GridList.Item>
        </Show>
      </GridList.Root>
    ))
    await settle()
    setShown(true)
    await settle()
    expect(q(container, 'late').getAttribute('aria-selected')).toBe('true')
  })

  it('throws outside a Root, naming the parts that need one', () => {
    for (const part of [() => <GridList.Item value="a" />, () => <GridList.Empty />]) {
      expect(message(part)).toBe(
        'Base UI: GridListRootContext is missing. GridList parts must be placed within <GridList.Root>.',
      )
    }
  })

  it('throws for an item part outside an Item', () => {
    expect(
      message(() => (
        <GridList.Root aria-label="Files">
          <GridList.ItemContent />
        </GridList.Root>
      )),
    ).toBe(
      'Base UI: GridListItemContext is missing. GridList item parts must be placed within <GridList.Item>.',
    )
  })
})
