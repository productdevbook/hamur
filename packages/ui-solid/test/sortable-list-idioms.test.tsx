import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { vi } from 'vitest'
import { Field } from '../src/field'
import { SortableList } from '../src/sortable-list'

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
const keyUp = async (element: Element, name: string) => {
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const order = (container: Element) =>
  [...container.querySelectorAll<HTMLElement>('li')].map((item) => item.dataset.testid)

const FRUITS = ['apple', 'banana', 'cherry']

function list(
  rootProps: Record<string, unknown> = {},
  itemProps: (item: string) => Record<string, unknown> = () => ({}),
) {
  return (
    <SortableList.Root data-testid="root" defaultValue={FRUITS} {...rootProps}>
      <SortableList.List data-testid="list" aria-label="Fruits">
        {(item: string) => (
          <SortableList.Item data-testid={`item-${item}`} value={item} {...itemProps(item)}>
            <SortableList.Handle data-testid={`handle-${item}`} />
            <span>{item}</span>
            <SortableList.MoveButton data-testid={`next-${item}`} to="next">
              v
            </SortableList.MoveButton>
            <SortableList.MoveButton data-testid={`previous-${item}`} to="previous">
              ^
            </SortableList.MoveButton>
          </SortableList.Item>
        )}
      </SortableList.List>
    </SortableList.Root>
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

describe('SortableList idioms', () => {
  beforeEach(() => {
    reset()
  })

  it('renders a div Root, an ol List with role list and li Items in the value order', async () => {
    const { container } = render(() => list())
    await settle()
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('data-sorting')).toBe(false)
    const ol = q(container, 'list')
    expect(ol.tagName).toBe('OL')
    expect(ol.getAttribute('role')).toBe('list')
    expect(ol.getAttribute('aria-label')).toBe('Fruits')
    expect(order(container)).toEqual(['item-apple', 'item-banana', 'item-cherry'])
    const item = q(container, 'item-banana')
    expect(item.tagName).toBe('LI')
    expect(item.getAttribute('role')).toBe('listitem')
    expect(item.getAttribute('data-index')).toBe('1')
  })

  it('names the Handle after its item, describes it by the instructions and renders the status region', async () => {
    const { container } = render(() => list())
    await settle()
    const handle = q(container, 'handle-banana')
    expect(handle.tagName).toBe('BUTTON')
    expect(handle.getAttribute('aria-label')).toBe('Reorder banana')
    expect(handle.getAttribute('aria-pressed')).toBe('false')
    expect(handle.hasAttribute('aria-keyshortcuts')).toBe(true)
    const describedBy = handle.getAttribute('aria-describedby')!
    const instructions = container.querySelector<HTMLElement>(`[id="${describedBy}"]`)!
    expect(instructions.hasAttribute('hidden')).toBe(true)
    expect(instructions.textContent).toContain('Press Space or Enter to pick up')
    const status = container.querySelector<HTMLElement>('[role="status"]')!
    expect(status.getAttribute('aria-live')).toBe('polite')
    expect(q(container, 'root').contains(status)).toBe(true)
  })

  it('picks an item up with Space, moves it with the arrow keys and drops it with Space', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => list({ onValueChange }))
    await settle()
    const handle = q(container, 'handle-apple')
    handle.focus()
    await settle()
    await key(handle, ' ')
    expect(handle.getAttribute('aria-pressed')).toBe('true')
    expect(q(container, 'item-apple').hasAttribute('data-grabbed')).toBe(true)
    expect(q(container, 'item-apple').hasAttribute('data-dragging')).toBe(true)
    expect(q(container, 'root').hasAttribute('data-sorting')).toBe(true)
    await key(handle, 'ArrowDown')
    await key(handle, ' ')
    expect(handle.getAttribute('aria-pressed')).toBe('false')
    expect(q(container, 'root').hasAttribute('data-sorting')).toBe(false)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['banana', 'apple', 'cherry'])
    expect(onValueChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(order(container)).toEqual(['item-banana', 'item-apple', 'item-cherry'])
  })

  it('cancels a grab with Escape and leaves the value alone', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => list({ onValueChange }))
    await settle()
    const handle = q(container, 'handle-apple')
    handle.focus()
    await settle()
    await key(handle, 'Enter')
    await keyUp(handle, 'Enter')
    await key(handle, 'ArrowDown')
    await key(handle, 'Escape')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(handle.getAttribute('aria-pressed')).toBe('false')
    expect(order(container)).toEqual(['item-apple', 'item-banana', 'item-cherry'])
  })

  it('moves an item one place with a MoveButton and disables it at the edge', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => list({ onValueChange }))
    await settle()
    const up = q(container, 'previous-apple')
    expect(up.getAttribute('aria-label')).toBe('Move apple up')
    expect(up.getAttribute('aria-disabled')).toBe('true')
    expect(up.hasAttribute('data-disabled')).toBe(true)
    expect(up.hasAttribute('disabled')).toBe(false)
    const down = q(container, 'next-apple')
    expect(down.getAttribute('aria-label')).toBe('Move apple down')
    expect(down.hasAttribute('aria-disabled')).toBe(false)
    expect(down.getAttribute('data-to')).toBe('next')
    await click(down)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toEqual(['banana', 'apple', 'cherry'])
    expect(order(container)).toEqual(['item-banana', 'item-apple', 'item-cherry'])
    await click(up)
    expect(onValueChange.mock.calls[1][0]).toEqual(['apple', 'banana', 'cherry'])
  })

  it('follows a controlled value and a canceled change goes nowhere', async () => {
    const [value, setValue] = createSignal<string[]>(FRUITS)
    const onValueChange = vi.fn((_: string[], details: { cancel(): void }) => details.cancel())
    const { container } = render(() =>
      list({
        defaultValue: undefined,
        get value() {
          return value()
        },
        onValueChange,
      }),
    )
    await settle()
    await click(q(container, 'next-apple'))
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(order(container)).toEqual(['item-apple', 'item-banana', 'item-cherry'])
    setValue(['cherry', 'apple', 'banana'])
    await settle()
    expect(order(container)).toEqual(['item-cherry', 'item-apple', 'item-banana'])
    expect(q(container, 'item-cherry').getAttribute('data-index')).toBe('0')
  })

  it('submits one hidden input per item in order, named by name or the Field', async () => {
    const { container } = render(() => list({ name: 'fruits' }))
    await settle()
    const inputs = [
      ...container.querySelectorAll<HTMLInputElement>('input[type="hidden"][name="fruits"]'),
    ]
    expect(inputs.map((input) => input.value)).toEqual(FRUITS)
    await click(q(container, 'next-apple'))
    expect(
      [...container.querySelectorAll<HTMLInputElement>('input[name="fruits"]')]
        .filter((input) => input.type === 'hidden')
        .map((input) => input.value),
    ).toEqual(['banana', 'apple', 'cherry'])
  })

  it('takes the hidden input name and the dirty state from a Field', async () => {
    const { container } = render(() => (
      <Field.Root name="basket" data-testid="field">
        {list()}
      </Field.Root>
    ))
    await settle()
    expect(
      [...container.querySelectorAll<HTMLInputElement>('input[name="basket"]')]
        .filter((input) => input.type === 'hidden')
        .map((input) => input.value),
    ).toEqual(FRUITS)
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(false)
    await click(q(container, 'next-apple'))
    expect(q(container, 'root').hasAttribute('data-dirty')).toBe(true)
  })

  it('ignores a disabled root and a disabled item, and keeps the handle focusable', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() =>
      list({ onValueChange }, (item) => ({ disabled: item === 'banana' })),
    )
    await settle()
    const handle = q(container, 'handle-banana')
    expect(handle.getAttribute('aria-disabled')).toBe('true')
    expect(handle.hasAttribute('data-disabled')).toBe(true)
    expect(handle.hasAttribute('disabled')).toBe(false)
    expect(q(container, 'next-banana').getAttribute('aria-disabled')).toBe('true')
    handle.focus()
    await settle()
    await key(handle, ' ')
    expect(handle.getAttribute('aria-pressed')).toBe('false')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('holds every move while it is disabled or read-only', async () => {
    const onValueChange = vi.fn()
    const disabled = render(() => list({ disabled: true, onValueChange }))
    await settle()
    expect(q(disabled.container, 'root').hasAttribute('data-disabled')).toBe(true)
    await click(q(disabled.container, 'next-apple'))
    expect(onValueChange).not.toHaveBeenCalled()
    disabled.unmount()
    const readOnly = render(() => list({ readOnly: true, name: 'fruits', onValueChange }))
    await settle()
    expect(q(readOnly.container, 'root').hasAttribute('data-readonly')).toBe(true)
    expect(q(readOnly.container, 'handle-apple').getAttribute('aria-disabled')).toBe('true')
    await click(q(readOnly.container, 'next-apple'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(readOnly.container.querySelectorAll('input[name="fruits"]').length).toBeGreaterThan(0)
  })

  it('asks canMove before a move and passes over a refused place', async () => {
    const canMove = vi.fn(({ to }: { to: number }) => to !== 1)
    const onValueChange = vi.fn()
    const { container } = render(() => list({ canMove, onValueChange }))
    await settle()
    expect(canMove).toHaveBeenCalled()
    expect(q(container, 'next-apple').hasAttribute('aria-disabled')).toBe(false)
    await click(q(container, 'next-apple'))
    expect(onValueChange.mock.calls[0][0]).toEqual(['banana', 'cherry', 'apple'])
    const refused = render(() => list({ canMove: () => false }))
    await settle()
    expect(q(refused.container, 'next-apple').getAttribute('aria-disabled')).toBe('true')
  })

  it('takes the texts from labels and turns the instructions off with an empty one', async () => {
    const { container } = render(() =>
      list({
        labels: { handle: 'Deplacer {name}', moveDown: 'Descendre {name}', instructions: '' },
      }),
    )
    await settle()
    const handle = q(container, 'handle-apple')
    expect(handle.getAttribute('aria-label')).toBe('Deplacer apple')
    expect(q(container, 'next-apple').getAttribute('aria-label')).toBe('Descendre apple')
    expect(handle.hasAttribute('aria-describedby')).toBe(false)
    expect(container.querySelector('[hidden]')).toBeNull()
  })

  it('moves through actionsRef', async () => {
    const onValueChange = vi.fn()
    const actionsRef: { current: SortableList.Root.Actions | null } = { current: null }
    const { container } = render(() => list({ onValueChange, actionsRef }))
    await settle()
    expect(actionsRef.current).not.toBeNull()
    actionsRef.current!.move('apple', 2)
    await settle()
    expect(onValueChange.mock.calls[0][0]).toEqual(['banana', 'cherry', 'apple'])
    expect(order(container)).toEqual(['item-banana', 'item-cherry', 'item-apple'])
  })

  it('marks the Root empty and renders nothing in an empty List', async () => {
    const { container } = render(() => list({ defaultValue: [] }))
    await settle()
    expect(q(container, 'root').hasAttribute('data-empty')).toBe(true)
    expect(order(container)).toEqual([])
  })

  it('gives className, style and render the part state', async () => {
    const { container } = render(() => (
      <SortableList.Root
        data-testid="root"
        defaultValue={['a']}
        className={(state: { orientation: string }) => `root-${state.orientation}`}
        style={(state: { sorting: boolean }) => ({ outline: state.sorting ? 'none' : '1px solid' })}
      >
        <SortableList.List>
          {(item: string) => (
            <SortableList.Item
              data-testid="item"
              value={item}
              className={(state: { dragging: boolean }) => `item-${state.dragging}`}
              render={(props: Record<string, unknown>, state: { index: number }) => (
                <section {...props} data-rendered={String(state.index)} />
              )}
            >
              <SortableList.Handle data-testid="handle" aria-label="Move it" />
            </SortableList.Item>
          )}
        </SortableList.List>
      </SortableList.Root>
    ))
    await settle()
    expect(q(container, 'root').className).toBe('root-vertical')
    expect(q(container, 'root').style.outlineStyle).toBe('solid')
    const item = q(container, 'item')
    expect(item.tagName).toBe('SECTION')
    expect(item.className).toBe('item-false')
    expect(item.getAttribute('data-rendered')).toBe('0')
    expect(item.getAttribute('role')).toBe('listitem')
    expect(q(container, 'handle').getAttribute('aria-label')).toBe('Move it')
  })

  it('merges the author attributes and handlers and calls refs with the elements', async () => {
    const onClick = vi.fn()
    let root: HTMLElement | undefined
    let item: HTMLElement | undefined
    const { container } = render(() => (
      <SortableList.Root
        data-testid="root"
        defaultValue={['a']}
        ref={(element: HTMLElement) => (root = element)}
        data-extra="x"
      >
        <SortableList.List>
          {(entry: string) => (
            <SortableList.Item
              value={entry}
              id="my-item"
              ref={(element: HTMLElement) => (item = element)}
            >
              <SortableList.Handle data-testid="handle" onClick={onClick} />
            </SortableList.Item>
          )}
        </SortableList.List>
      </SortableList.Root>
    ))
    await settle()
    expect(root).toBe(q(container, 'root'))
    expect(root?.getAttribute('data-extra')).toBe('x')
    expect(item?.id).toBe('my-item')
    await click(q(container, 'handle'))
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('warns once when a Handle is placed outside an Item', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => (
      <SortableList.Root defaultValue={['a']}>
        <SortableList.Handle aria-label="orphan" />
      </SortableList.Root>
    ))
    await settle()
    const warnings = warnSpy.mock.calls.map((call) => String(call[0]))
    warnSpy.mockRestore()
    expect(warnings.length).toBeGreaterThan(0)
  })

  it('renders each item of the value for a function child and follows the value', async () => {
    const [value, setValue] = createSignal(['a', 'b'])
    const { container } = render(() => (
      <SortableList.Root data-testid="root" value={value()}>
        <SortableList.List>
          {(item: string, index: number) => (
            <SortableList.Item data-testid={`item-${item}`} value={item}>
              {item}:{index}
            </SortableList.Item>
          )}
        </SortableList.List>
      </SortableList.Root>
    ))
    await settle()
    expect([...container.querySelectorAll('li')].map((li) => li.textContent)).toEqual([
      'a:0',
      'b:1',
    ])
    setValue(['b', 'a', 'c'])
    await settle()
    expect([...container.querySelectorAll('li')].map((li) => li.textContent.split(':')[0])).toEqual(
      ['b', 'a', 'c'],
    )
  })

  it('throws outside a Root, naming the parts that need one', () => {
    for (const part of [
      () => <SortableList.List />,
      () => <SortableList.Item value="a" />,
      () => <SortableList.MoveButton to="next" />,
    ]) {
      expect(message(part)).toBe(
        'Base UI: SortableListRootContext is missing. SortableList parts must be placed within <SortableList.Root>.',
      )
    }
  })
})
