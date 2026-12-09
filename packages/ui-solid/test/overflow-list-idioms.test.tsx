import { Errored, createSignal, flush } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import userEvent from '@testing-library/user-event'
import { Menu } from '../src/menu'
import { OverflowList } from '../src/overflow-list'
import { Toolbar } from '../src/toolbar'

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 20))
  flush()
}
const q = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const itemsOf = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[data-testid^="item-"]'),
]
const hiddenOf = (container: Element) =>
  itemsOf(container)
    .filter((item) => item.hasAttribute('hidden'))
    .map((item) => item.dataset.testid)

const VALUES = ['a', 'b', 'c', 'd', 'e']

function row(
  rootProps: Record<string, unknown> = {},
  itemProps: (value: string) => Record<string, unknown> = () => ({}),
  indicatorProps: Record<string, unknown> = {},
  children?: JSX.Element,
) {
  return (
    <OverflowList.Root data-testid="root" {...rootProps}>
      {VALUES.map((value) => (
        <OverflowList.Item value={value} data-testid={`item-${value}`} {...itemProps(value)}>
          {value}
        </OverflowList.Item>
      ))}
      <OverflowList.Indicator data-testid="indicator" {...indicatorProps}>
        more
      </OverflowList.Indicator>
      {children}
    </OverflowList.Root>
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

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

// A browser measures real layout, which these Items do not give; the neutral suite covers it.
describe.skipIf(isBrowser)('OverflowList idioms', () => {
  it('hides the Items past maxVisibleItems from the end, with the Indicator and the Root state', async () => {
    const { container } = render(() => row({ maxVisibleItems: 2 }))
    await settle()
    expect(hiddenOf(container)).toEqual(['item-c', 'item-d', 'item-e'])
    const root = q(container, 'root')
    expect(root.tagName).toBe('DIV')
    expect(root.hasAttribute('data-overflowing')).toBe(true)
    expect(root.getAttribute('data-orientation')).toBe('horizontal')
    const indicator = q(container, 'indicator')
    expect(indicator.hasAttribute('hidden')).toBe(false)
    expect(indicator.getAttribute('data-hidden-count')).toBe('3')
  })

  it('hides from the start with collapseFrom, and keeps pinned Items', async () => {
    const { container } = render(() =>
      row({ maxVisibleItems: 3, collapseFrom: 'start' }, (value) => ({ pinned: value === 'a' })),
    )
    await settle()
    expect(hiddenOf(container)).toEqual(['item-b', 'item-c'])
    expect(q(container, 'item-a').hasAttribute('data-pinned')).toBe(true)
    expect(q(container, 'item-a').hasAttribute('hidden')).toBe(false)
  })

  it('hides a lower priority first', async () => {
    const { container } = render(() =>
      row({ maxVisibleItems: 4 }, (value) => ({ priority: value === 'a' ? -1 : 0 })),
    )
    await settle()
    expect(hiddenOf(container)).toEqual(['item-a'])
  })

  it('hides the Indicator while nothing is hidden, unless alwaysVisible', async () => {
    const plain = render(() => row({}))
    await settle()
    expect(hiddenOf(plain.container)).toEqual([])
    expect(q(plain.container, 'indicator').hasAttribute('hidden')).toBe(true)
    expect(q(plain.container, 'indicator').getAttribute('data-hidden-count')).toBe('0')
    expect(q(plain.container, 'root').hasAttribute('data-overflowing')).toBe(false)
    const always = render(() => row({}, () => ({}), { alwaysVisible: true }))
    await settle()
    expect(q(always.container, 'indicator').hasAttribute('hidden')).toBe(false)
  })

  it('gives a function child of the Indicator the hidden count and the label', async () => {
    const seen: unknown[] = []
    const { container } = render(() => (
      <OverflowList.Root maxVisibleItems={2} labels={{ indicator: '{count} more' }}>
        {VALUES.map((value) => (
          <OverflowList.Item value={value}>{value}</OverflowList.Item>
        ))}
        <OverflowList.Indicator data-testid="indicator">
          {(state: any) => {
            seen.push(state)
            return `+${state.hiddenCount}: ${state.label}`
          }}
        </OverflowList.Indicator>
      </OverflowList.Root>
    ))
    await settle()
    expect(q(container, 'indicator').textContent).toBe('+3: 3 more')
    expect(seen.at(-1)).toEqual({ hiddenCount: 3, label: '3 more' })
  })

  it('calls the function child of HiddenItems once per hidden Item', async () => {
    const { container } = render(() => (
      <OverflowList.Root maxVisibleItems={2}>
        {VALUES.map((value) => (
          <OverflowList.Item value={value}>{value}</OverflowList.Item>
        ))}
        <OverflowList.Indicator />
        <ul data-testid="menu">
          <OverflowList.HiddenItems>
            {(entry: { value?: string; index: number }) => (
              <li data-testid={`entry-${entry.index}`}>{entry.value}</li>
            )}
          </OverflowList.HiddenItems>
        </ul>
      </OverflowList.Root>
    ))
    await settle()
    expect(
      [...q(container, 'menu').children].map((child) => [
        child.textContent,
        child.getAttribute('data-testid'),
      ]),
    ).toEqual([
      ['c', 'entry-2'],
      ['d', 'entry-3'],
      ['e', 'entry-4'],
    ])
  })

  it('sets actionsRef as an object, a callback and an array, and measures from it', async () => {
    const object: { current: OverflowList.Root.Actions | null } = { current: null }
    const callback = vi.fn()
    const { container } = render(() => row({ maxVisibleItems: 2, actionsRef: [object, callback] }))
    await settle()
    expect(typeof object.current?.measure).toBe('function')
    expect(callback).toHaveBeenCalled()
    expect(typeof callback.mock.calls[0][0].measure).toBe('function')
    object.current!.measure()
    await settle()
    expect(hiddenOf(container)).toEqual(['item-c', 'item-d', 'item-e'])
    const single = vi.fn()
    render(() => row({ actionsRef: single }))
    await settle()
    expect(single).toHaveBeenCalledWith(expect.objectContaining({ measure: expect.any(Function) }))
  })

  it('takes class, style and children as functions of the state, render, ref and handlers', async () => {
    const refs: Element[] = []
    const onClick = vi.fn()
    const { container } = render(() => (
      <OverflowList.Root
        maxVisibleItems={1}
        data-testid="root"
        orientation="vertical"
        className={(s: any) => `count-${s.hiddenCount}`}
        style={(s: any) => ({ 'max-height': s.overflowing ? '10px' : '20px' })}
        ref={(element: HTMLElement) => refs.push(element)}
      >
        <OverflowList.Item
          data-testid="item-a"
          className={(s: any) => (s.hidden ? 'gone' : 'shown')}
          onClick={onClick}
        >
          a
        </OverflowList.Item>
        <OverflowList.Item
          data-testid="item-b"
          render={(props: any, s: any) => <li {...props} data-hidden-state={String(s.hidden)} />}
        >
          b
        </OverflowList.Item>
        <OverflowList.Indicator
          data-testid="indicator"
          className={(s: any) => `n-${s.hiddenCount}`}
        >
          {(s: any) => String(s.hiddenCount)}
        </OverflowList.Indicator>
      </OverflowList.Root>
    ))
    await settle()
    const root = q(container, 'root')
    expect(root.className).toBe('count-1')
    expect(root.style.maxHeight).toBe('10px')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    expect(refs).toContain(root)
    expect(q(container, 'item-a').className).toBe('shown')
    q(container, 'item-a').click()
    expect(onClick).toHaveBeenCalledTimes(1)
    const b = q(container, 'item-b')
    expect(b.tagName).toBe('LI')
    expect(b.getAttribute('data-hidden-state')).toBe('true')
    expect(b.hasAttribute('hidden')).toBe(true)
    expect(q(container, 'indicator').className).toBe('n-1')
    expect(q(container, 'indicator').textContent).toBe('1')
  })

  it('writes no markers on a client render with renderBeforeHydration', async () => {
    const { container } = render(() => row({ renderBeforeHydration: true, maxVisibleItems: 3 }))
    await settle()
    expect(container.querySelector('script')).toBeNull()
    expect(
      [...container.querySelectorAll('*')].some((element) =>
        element.getAttributeNames().some((name) => /prehydration|data-base-ui-overflow/.test(name)),
      ),
    ).toBe(false)
  })

  it('follows labels as a signal', async () => {
    const [text, setText] = createSignal('{count} more')
    const { container } = render(() => (
      <OverflowList.Root maxVisibleItems={2} labels={{ indicator: text() }}>
        {VALUES.map((value) => (
          <OverflowList.Item value={value}>{value}</OverflowList.Item>
        ))}
        <OverflowList.Indicator data-testid="indicator">
          {(state: any) => state.label}
        </OverflowList.Indicator>
      </OverflowList.Root>
    ))
    await settle()
    expect(q(container, 'indicator').textContent).toBe('3 more')
    setText('{count} hidden')
    await settle()
    expect(q(container, 'indicator').textContent).toBe('3 hidden')
  })

  it('updates the Indicator label in its state and its function child when labels changes', async () => {
    const [text, setText] = createSignal('{count} more')
    const { container } = render(() => (
      <OverflowList.Root maxVisibleItems={2} labels={{ indicator: text() }}>
        {VALUES.map((value) => (
          <OverflowList.Item value={value}>{value}</OverflowList.Item>
        ))}
        <OverflowList.Indicator
          data-testid="indicator"
          className={(state: { label: string }) => `label-${state.label.replace(' ', '-')}`}
        >
          {(state: { label: string }) => state.label}
        </OverflowList.Indicator>
      </OverflowList.Root>
    ))
    await settle()
    expect(q(container, 'indicator').className).toBe('label-3-more')
    expect(q(container, 'indicator').textContent).toBe('3 more')
    setText('{count} hidden')
    await settle()
    expect(q(container, 'indicator').className).toBe('label-3-hidden')
    expect(q(container, 'indicator').textContent).toBe('3 hidden')
  })

  it('throws outside a Root', async () => {
    expect(message(() => <OverflowList.Item>x</OverflowList.Item>)).toBe(
      'Base UI: OverflowListRootContext is missing. OverflowList parts must be placed within ' +
        '<OverflowList.Root>.',
    )
    expect(message(() => <OverflowList.Indicator />)).toContain(
      'OverflowListRootContext is missing',
    )
    expect(
      message(() => <OverflowList.HiddenItems>{() => null}</OverflowList.HiddenItems>),
    ).toContain('OverflowListRootContext is missing')
  })
})

describe.skipIf(isBrowser)('OverflowList rendering a Toolbar.Root', () => {
  it('measures the row and honours maxVisibleItems', async () => {
    const { container } = render(() => (
      <OverflowList.Root
        data-testid="root"
        maxVisibleItems={2}
        render={(props) => <Toolbar.Root {...props} />}
      >
        {VALUES.map((value) => (
          <OverflowList.Item value={value} data-testid={`item-${value}`}>
            {value}
          </OverflowList.Item>
        ))}
        <OverflowList.Indicator data-testid="indicator">more</OverflowList.Indicator>
      </OverflowList.Root>
    ))
    await settle()
    const root = q(container, 'root')
    expect(root.getAttribute('role')).toBe('toolbar')
    expect(hiddenOf(container)).toEqual(['item-c', 'item-d', 'item-e'])
    expect(root.hasAttribute('data-overflowing')).toBe(true)
    expect(q(container, 'indicator').getAttribute('data-hidden-count')).toBe('3')
  })
})

const listed = () =>
  [...document.querySelectorAll('[data-testid^="hidden-"]')].map((node) => node.textContent)

describe.skipIf(isBrowser)('OverflowList.HiddenItems in a portaled Menu.Popup', () => {
  it.each([
    {
      name: 'under an OverflowList.Root',
      trigger: (label: string) => <Menu.Trigger data-testid="trigger">{label}</Menu.Trigger>,
      place: (children: () => JSX.Element) => (
        <OverflowList.Root maxVisibleItems={2}>{children()}</OverflowList.Root>
      ),
    },
    {
      name: 'under a Toolbar.Root rendering an OverflowList.Root',
      trigger: (label: string) => (
        <Toolbar.Button
          data-testid="trigger"
          render={(props: Record<string, unknown>) => <Menu.Trigger {...props} />}
        >
          {label}
        </Toolbar.Button>
      ),
      place: (children: () => JSX.Element) => (
        <Toolbar.Root
          render={(props: Record<string, unknown>) => (
            <OverflowList.Root maxVisibleItems={2} {...props} />
          )}
        >
          {children()}
        </Toolbar.Root>
      ),
    },
  ])(
    'finds the Root and lists the hidden Items in the open menu $name',
    async ({ place, trigger }) => {
      const errors = vi.spyOn(console, 'error').mockImplementation(() => {})
      const { container } = render(() =>
        place(() => (
          <>
            {VALUES.map((value) => (
              <OverflowList.Item value={value}>{value}</OverflowList.Item>
            ))}
            <OverflowList.Indicator>
              {(state: { hiddenCount: number }) => (
                <Menu.Root>
                  {trigger(`${state.hiddenCount} more`)}
                  <Menu.Portal>
                    <Menu.Positioner>
                      <Menu.Popup data-testid="popup">
                        <OverflowList.HiddenItems>
                          {(entry: { value?: string }) => (
                            <Menu.Item data-testid={`hidden-${entry.value}`}>
                              {entry.value}
                            </Menu.Item>
                          )}
                        </OverflowList.HiddenItems>
                      </Menu.Popup>
                    </Menu.Positioner>
                  </Menu.Portal>
                </Menu.Root>
              )}
            </OverflowList.Indicator>
          </>
        )),
      )
      await settle()
      const user = userEvent.setup()
      await user.click(q(container, 'trigger'))
      for (
        let attempt = 0;
        attempt < 100 && !document.querySelector('[data-testid="popup"]');
        attempt += 1
      ) {
        await new Promise((resolve) => setTimeout(resolve, 10))
        flush()
      }
      await settle()
      const first = listed()
      await user.keyboard('{Escape}')
      await new Promise((resolve) => setTimeout(resolve, 400))
      await settle()
      const closed = document.querySelector('[data-testid="popup"]')
      await user.click(q(container, 'trigger'))
      await new Promise((resolve) => setTimeout(resolve, 400))
      await settle()
      const second = listed()
      const logged = errors.mock.calls.map((call) => String(call[0]))
      errors.mockRestore()
      expect(
        logged.filter(
          (line) => line.includes('OverflowListRootContext') || line.includes('REACTIVITY_HALTED'),
        ),
      ).toEqual([])
      expect(first).toEqual(['c', 'd', 'e'])
      expect(closed).toBe(null)
      expect(second).toEqual(['c', 'd', 'e'])
    },
  )
})
