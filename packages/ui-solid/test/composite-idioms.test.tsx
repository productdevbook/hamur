import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Composite } from '../src/composite'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const key = async (element: Element, name: string, init: KeyboardEventInit = {}) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init }),
  )
  await settle()
}
const itemsOf = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[data-testid^="item-"]'),
]
const press = (element: Element) => {
  const event = new MouseEvent('mousedown', { bubbles: true, cancelable: true })
  element.dispatchEvent(event)
  return event.defaultPrevented
}
const stops = (container: Element) =>
  itemsOf(container).map((item) => item.getAttribute('tabindex'))
const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

function row(
  rootProps: Record<string, unknown> = {},
  itemProps: (index: number) => Record<string, unknown> = () => ({}),
  count = 4,
) {
  return (
    <Composite.Root data-testid="root" {...rootProps}>
      {Array.from({ length: count }, (_, index) => (
        <Composite.Item data-testid={`item-${index}`} {...itemProps(index)}>
          {`item ${index}`}
        </Composite.Item>
      ))}
    </Composite.Root>
  )
}

describe('Composite idioms', () => {
  it('renders divs with data-orientation and one tab stop on the first item', async () => {
    const { container } = render(() => row())
    await settle()
    const root = container.firstElementChild as HTMLElement
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('data-orientation')).toBe('both')
    const items = itemsOf(container)
    expect(items.every((item) => item.tagName === 'DIV')).toBe(true)
    expect(items.every((item) => item.getAttribute('data-orientation') === 'both')).toBe(true)
    expect(items.every((item) => item.hasAttribute('data-focusable'))).toBe(true)
    expect(stops(container)).toEqual(['0', '-1', '-1', '-1'])
  })

  it('takes render, ref, className, style and children as functions of the state', async () => {
    let rootRef: HTMLElement | null = null
    let itemRef: HTMLElement | null = null
    const { container } = render(() => (
      <Composite.Root
        orientation="horizontal"
        ref={(element) => (rootRef = element)}
        className={(state) => `r-${state.orientation}`}
        style={(state) => ({ '--o': state.orientation })}
        render={(props) => <section {...props} />}
      >
        <Composite.Item
          data-testid="item-0"
          disabled
          ref={(element) => (itemRef = element)}
          className={(state) => `i-${state.orientation}-${state.disabled}-${state.focusable}`}
          style={(state) => ({ '--d': String(state.disabled) })}
          render={(props) => <span {...props} />}
        >
          {(state: { disabled: boolean }) => `disabled ${state.disabled}`}
        </Composite.Item>
      </Composite.Root>
    ))
    await settle()
    const root = container.firstElementChild as HTMLElement
    const item = itemsOf(container)[0]
    expect(root.tagName).toBe('SECTION')
    expect(rootRef).toBe(root)
    expect(root.className).toBe('r-horizontal')
    expect(root.style.getPropertyValue('--o')).toBe('horizontal')
    expect(item.tagName).toBe('SPAN')
    expect(itemRef).toBe(item)
    expect(item.className).toBe('i-horizontal-true-true')
    expect(item.style.getPropertyValue('--d')).toBe('true')
    expect(item.textContent).toBe('disabled true')
  })

  it('moves focus with the arrows of its orientation and loops', async () => {
    const { container } = render(() => row({ orientation: 'horizontal' }, () => ({}), 3))
    await settle()
    const [a, b, c] = itemsOf(container)
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(b)
    expect(stops(container)).toEqual(['-1', '0', '-1'])
    await key(b, 'ArrowDown')
    expect(document.activeElement).toBe(b)
    await key(b, 'ArrowRight')
    await key(c, 'ArrowRight')
    expect(document.activeElement).toBe(a)
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(c)
  })

  it('stops at the ends with loopFocus false and calls onLoop with the indices', async () => {
    const onLoop = vi.fn((_event: KeyboardEvent, _prev: number, next: number) => next)
    const { container } = render(() => (
      <>
        <Composite.Root orientation="vertical" loopFocus={false}>
          <Composite.Item data-testid="item-0" />
          <Composite.Item data-testid="item-1" />
        </Composite.Root>
        <Composite.Root orientation="vertical" onLoop={onLoop}>
          <Composite.Item data-testid="item-2" />
          <Composite.Item data-testid="item-3" />
        </Composite.Root>
      </>
    ))
    await settle()
    const [a, b, c, d] = itemsOf(container)
    b.focus()
    await settle()
    await key(b, 'ArrowDown')
    expect(document.activeElement).toBe(b)
    d.focus()
    await settle()
    await key(d, 'ArrowDown')
    expect(onLoop).toHaveBeenCalledTimes(1)
    expect(onLoop.mock.calls[0].slice(1)).toEqual([1, 0])
    expect(document.activeElement).toBe(c)
    expect(a).toBeTruthy()
  })

  it('moves to the ends with Home and End only when enabled', async () => {
    const { container } = render(() => (
      <>
        {row({ enableHomeAndEndKeys: true }, (index) => ({ 'data-testid': `item-${index}` }), 3)}
        <Composite.Root>
          <Composite.Item data-testid="item-x" />
          <Composite.Item data-testid="item-y" />
        </Composite.Root>
      </>
    ))
    await settle()
    const [a, , c, x, y] = itemsOf(container)
    a.focus()
    await key(a, 'End')
    expect(document.activeElement).toBe(c)
    await key(c, 'Home')
    expect(document.activeElement).toBe(a)
    y.focus()
    await key(y, 'Home')
    expect(document.activeElement).toBe(y)
    expect(x).toBeTruthy()
  })

  it('flips the horizontal arrows in rtl', async () => {
    const { container } = render(() => (
      <DirectionProvider direction="rtl">
        {row({ orientation: 'horizontal' }, () => ({}), 3)}
      </DirectionProvider>
    ))
    await settle()
    const [a, b] = itemsOf(container)
    a.focus()
    await key(a, 'ArrowLeft')
    expect(document.activeElement).toBe(b)
  })

  it('skips a disabled item that is not focusable and stops on one that is', async () => {
    const { container } = render(() =>
      row(
        { orientation: 'horizontal' },
        (index) =>
          index === 1
            ? { disabled: true, focusableWhenDisabled: false }
            : index === 2
              ? { disabled: true }
              : {},
        4,
      ),
    )
    await settle()
    const [a, b, c, d] = itemsOf(container)
    expect(b.getAttribute('aria-disabled')).toBe('true')
    expect(b.hasAttribute('data-disabled')).toBe(true)
    expect(b.hasAttribute('data-focusable')).toBe(false)
    expect(c.hasAttribute('data-focusable')).toBe(true)
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(c)
    await key(c, 'ArrowRight')
    expect(document.activeElement).toBe(d)
  })

  it('prevents the mousedown on a skipped item and not on others', async () => {
    const { container } = render(() =>
      row({}, (index) => (index === 1 ? { disabled: true, focusableWhenDisabled: false } : {})),
    )
    await settle()
    const [a, b] = itemsOf(container)
    expect(press(b)).toBe(true)
    expect(press(a)).toBe(false)
  })

  it('is controlled by highlightedIndex and reports changes with onHighlightedIndexChange', async () => {
    const [index, setIndex] = createSignal(2)
    const onChange = vi.fn()
    const { container } = render(() =>
      row({
        get highlightedIndex() {
          return index()
        },
        onHighlightedIndexChange: onChange,
      }),
    )
    await settle()
    expect(stops(container)).toEqual(['-1', '-1', '0', '-1'])
    const items = itemsOf(container)
    items[2].focus()
    await key(items[2], 'ArrowRight')
    expect(onChange).toHaveBeenCalledTimes(1)
    expect(onChange.mock.calls[0][0]).toBe(3)
    expect(onChange.mock.calls[0][1].reason).toBe('keyboard')
    expect(stops(container)).toEqual(['-1', '-1', '0', '-1'])
    setIndex(1)
    await settle()
    expect(stops(container)).toEqual(['-1', '0', '-1', '-1'])
  })

  it('starts the tab stop at defaultHighlightedIndex and keeps it uncontrolled', async () => {
    const { container } = render(() => row({ defaultHighlightedIndex: 2 }))
    await settle()
    expect(stops(container)).toEqual(['-1', '-1', '0', '-1'])
    const items = itemsOf(container)
    items[2].focus()
    await key(items[2], 'ArrowRight')
    expect(stops(container)).toEqual(['-1', '-1', '-1', '0'])
  })

  it('moves the tab stop to an item that takes focus from its own descendant', async () => {
    const { container } = render(() => (
      <Composite.Root>
        <Composite.Item data-testid="item-0">a</Composite.Item>
        <Composite.Item data-testid="item-1">
          <input data-testid="inner" />
        </Composite.Item>
      </Composite.Root>
    ))
    await settle()
    expect(stops(container)).toEqual(['0', '-1'])
    container.querySelector<HTMLElement>('[data-testid="inner"]')!.focus()
    await settle()
    expect(stops(container)).toEqual(['-1', '0'])
  })

  it('navigates a grid by columns and rows', async () => {
    const { container } = render(() => row({ cols: 2 }, () => ({}), 4))
    await settle()
    const [a, b, c, d] = itemsOf(container)
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(b)
    await key(b, 'ArrowDown')
    expect(document.activeElement).toBe(d)
    await key(d, 'ArrowLeft')
    expect(document.activeElement).toBe(c)
    await key(c, 'ArrowUp')
    expect(document.activeElement).toBe(a)
  })

  it('matches the typed text with typeahead against the label or the text', async () => {
    const { container } = render(() => (
      <Composite.Root typeahead>
        <Composite.Item data-testid="item-0" label="Apple">
          x
        </Composite.Item>
        <Composite.Item data-testid="item-1" label="Banana">
          y
        </Composite.Item>
        <Composite.Item data-testid="item-2">Cherry</Composite.Item>
      </Composite.Root>
    ))
    await settle()
    const [a, b, c] = itemsOf(container)
    a.focus()
    await key(a, 'b')
    expect(document.activeElement).toBe(b)
    await new Promise((resolve) => setTimeout(resolve, 800))
    await key(b, 'c')
    expect(document.activeElement).toBe(c)
  })

  it('orders items by their index prop', async () => {
    const onMapChange = vi.fn()
    const { container } = render(() => (
      <Composite.Root orientation="horizontal" onMapChange={onMapChange}>
        <Composite.Item data-testid="item-0" index={1}>
          second
        </Composite.Item>
        <Composite.Item data-testid="item-1" index={0}>
          first
        </Composite.Item>
      </Composite.Root>
    ))
    await settle()
    const [second, first] = itemsOf(container)
    expect(stops(container)).toEqual(['-1', '0'])
    first.focus()
    await key(first, 'ArrowRight')
    expect(document.activeElement).toBe(second)
  })

  it('publishes the items with their metadata through onMapChange', async () => {
    const onMapChange = vi.fn()
    const meta = { id: 1 }
    render(() => (
      <Composite.Root onMapChange={onMapChange}>
        <Composite.Item data-testid="item-0" metadata={meta} />
        <Composite.Item data-testid="item-1" />
      </Composite.Root>
    ))
    await settle()
    expect(onMapChange).toHaveBeenCalled()
    const map = onMapChange.mock.calls.at(-1)![0] as Map<
      Element,
      { index: number; metadata: unknown }
    >
    expect(map.size).toBe(2)
    const entries = [...map.values()]
    expect(entries.map((entry) => entry.index)).toEqual([0, 1])
    expect(entries[0].metadata).toBe(meta)
  })

  it('takes a disabledIndices list over the derived one', async () => {
    const { container } = render(() => row({ disabledIndices: [1], orientation: 'horizontal' }))
    await settle()
    const [a, , c] = itemsOf(container)
    a.focus()
    await key(a, 'ArrowRight')
    expect(document.activeElement).toBe(c)
  })

  it('leaves a key with a modifier alone unless modifierKeys allows it', async () => {
    const { container } = render(() => (
      <>
        {row({ orientation: 'horizontal' }, (index) => ({ 'data-testid': `item-${index}` }), 2)}
        <Composite.Root orientation="horizontal" modifierKeys={['Shift']}>
          <Composite.Item data-testid="item-s0" />
          <Composite.Item data-testid="item-s1" />
        </Composite.Root>
      </>
    ))
    await settle()
    const [a, b, s0, s1] = itemsOf(container)
    a.focus()
    await key(a, 'ArrowRight', { shiftKey: true })
    expect(document.activeElement).toBe(a)
    s0.focus()
    await key(s0, 'ArrowRight', { shiftKey: true })
    expect(document.activeElement).toBe(s1)
    expect(b).toBeTruthy()
  })

  it('lets a handled key propagate only with stopEventPropagation false', async () => {
    const seen: string[] = []
    const { container } = render(() => (
      <div onKeyDown={(event: KeyboardEvent) => seen.push(event.key)}>
        {row({ orientation: 'horizontal' }, () => ({}), 2)}
        <Composite.Root orientation="horizontal" stopEventPropagation={false}>
          <Composite.Item data-testid="item-p0" />
          <Composite.Item data-testid="item-p1" />
        </Composite.Root>
      </div>
    ))
    await settle()
    const [a, , p0] = itemsOf(container)
    a.focus()
    await key(a, 'ArrowRight')
    expect(seen).toEqual([])
    p0.focus()
    await key(p0, 'ArrowRight')
    expect(seen).toEqual(['ArrowRight'])
  })

  it('follows items that appear later and leaves the tab stop on the first', async () => {
    const [extra, setExtra] = createSignal(false)
    const { container } = render(() => (
      <Composite.Root orientation="horizontal">
        <Composite.Item data-testid="item-0" />
        <Composite.Item data-testid="item-1" />
        {extra() ? <Composite.Item data-testid="item-2" /> : null}
      </Composite.Root>
    ))
    await settle()
    expect(stops(container)).toEqual(['0', '-1'])
    setExtra(true)
    await settle()
    expect(stops(container)).toEqual(['0', '-1', '-1'])
    const items = itemsOf(container)
    items[1].focus()
    await settle()
    await key(items[1], 'ArrowRight')
    expect(document.activeElement).toBe(items[2])
  })

  it('forwards attributes and the author handlers of an item', async () => {
    const onClick = vi.fn()
    const onFocus = vi.fn()
    const { container } = render(() =>
      row({ 'aria-label': 'Toolbar', role: 'toolbar' }, (index) =>
        index === 0 ? { onClick, onFocus, 'aria-label': 'First' } : {},
      ),
    )
    await settle()
    const root = container.firstElementChild as HTMLElement
    const [a] = itemsOf(container)
    expect(root.getAttribute('role')).toBe('toolbar')
    expect(root.getAttribute('aria-label')).toBe('Toolbar')
    expect(a.getAttribute('aria-label')).toBe('First')
    a.focus()
    a.click()
    await settle()
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onClick).toHaveBeenCalledTimes(1)
  })

  it('throws outside a Root with the missing context message', async () => {
    expect(message(() => <Composite.Item />)).toBe(
      'Base UI: CompositeRootContext is missing. Composite parts must be placed within <Composite.Root>.',
    )
  })
})
