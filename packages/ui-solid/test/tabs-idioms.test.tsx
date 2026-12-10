import { Errored, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { DirectionProvider } from '../src/direction-provider'
import { Tabs } from '../src/tabs'
import { takeDiagnostics } from './diagnostics'

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

beforeEach(() => {
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const tabsOf = (container: Element) => [...container.querySelectorAll<HTMLElement>('[role="tab"]')]
const panelsOf = (container: Element) => [
  ...container.querySelectorAll<HTMLElement>('[role="tabpanel"]'),
]
const stops = (elements: Element[]) => elements.map((element) => element.getAttribute('tabindex'))

const basic = (
  rootProps: Record<string, unknown> = {},
  listProps: Record<string, unknown> = {},
) => (
  <Tabs.Root {...rootProps}>
    <Tabs.List {...listProps}>
      <Tabs.Tab value="a">A</Tabs.Tab>
      <Tabs.Tab value="b">B</Tabs.Tab>
      <Tabs.Tab value="c">C</Tabs.Tab>
    </Tabs.List>
    <Tabs.Panel value="a">PA</Tabs.Panel>
    <Tabs.Panel value="b">PB</Tabs.Panel>
    <Tabs.Panel value="c">PC</Tabs.Panel>
  </Tabs.Root>
)

describe('Tabs idioms', () => {
  it('renders roles, ids and the references between tabs and panels', async () => {
    const { container } = render(() => basic({ defaultValue: 'b' }))
    await settle()
    const [a, b] = tabsOf(container)
    const panels = panelsOf(container)
    expect(container.querySelector('[role="tablist"]')?.getAttribute('aria-orientation')).toBe(null)
    expect(b.getAttribute('aria-selected')).toBe('true')
    expect(a.getAttribute('aria-selected')).toBe('false')
    expect(b.hasAttribute('data-active')).toBe(true)
    expect(b.getAttribute('aria-controls')).toBe(panels[0].id)
    expect(panels[0].getAttribute('aria-labelledby')).toBe(b.id)
    expect(panels[0].textContent).toBe('PB')
    expect(panels.length).toBe(1)
  })

  it('selects with a press, reports the change with its details, and cancels', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => basic({ defaultValue: 'a', onValueChange }))
    await settle()
    const [, b] = tabsOf(container)
    b.click()
    await settle()
    expect(b.getAttribute('aria-selected')).toBe('true')
    const [value, details] = onValueChange.mock.lastCall!
    expect(value).toBe('b')
    expect(details.reason).toBe('none')
    expect(details.activationDirection).toBe(isBrowser ? 'right' : 'none')

    const canceled = render(() =>
      basic({ defaultValue: 'a', onValueChange: (_: unknown, d: any) => d.cancel() }),
    )
    await settle()
    const [, other] = tabsOf(canceled.container)
    other.click()
    await settle()
    expect(other.getAttribute('aria-selected')).toBe('false')
  })

  it('follows a controlled value signal', async () => {
    const [value, setValue] = createSignal('a')
    const { container } = render(() => (
      <Tabs.Root value={value()}>
        <Tabs.List>
          <Tabs.Tab value="a" />
          <Tabs.Tab value="b" />
          <Tabs.Tab value="c" />
        </Tabs.List>
        <Tabs.Panel value="a">PA</Tabs.Panel>
        <Tabs.Panel value="b">PB</Tabs.Panel>
        <Tabs.Panel value="c">PC</Tabs.Panel>
      </Tabs.Root>
    ))
    await settle()
    const [a, b] = tabsOf(container)
    b.click()
    await settle()
    expect(a.getAttribute('aria-selected')).toBe('true')
    setValue('c')
    await settle()
    expect(tabsOf(container)[2].getAttribute('aria-selected')).toBe('true')
    expect(panelsOf(container)[0].textContent).toBe('PC')
  })

  it('has no selection with a null value', async () => {
    const { container } = render(() => basic({ value: null }))
    await settle()
    expect(tabsOf(container).map((tab) => tab.getAttribute('aria-selected'))).toEqual([
      'false',
      'false',
      'false',
    ])
    expect(panelsOf(container).length).toBe(0)
  })

  it('skips a disabled first tab for the default selection, and ignores presses on it', async () => {
    const { container } = render(() => (
      <Tabs.Root>
        <Tabs.List>
          <Tabs.Tab value={0} disabled />
          <Tabs.Tab value={1} />
        </Tabs.List>
        <Tabs.Panel value={0} />
        <Tabs.Panel value={1} />
      </Tabs.Root>
    ))
    await settle()
    const [first, second] = tabsOf(container)
    expect(second.getAttribute('aria-selected')).toBe('true')
    expect(first.hasAttribute('data-disabled')).toBe(true)
    first.click()
    await settle()
    expect(first.getAttribute('aria-selected')).toBe('false')
  })

  it('moves the tab stop with the arrows without activating, and activates with Space', async () => {
    const { container } = render(() => basic({ defaultValue: 'a' }))
    await settle()
    const tabs = tabsOf(container)
    expect(stops(tabs)).toEqual(['0', '-1', '-1'])
    tabs[0].focus()
    await key(tabs[0], 'ArrowRight')
    expect(document.activeElement).toBe(tabs[1])
    expect(tabs[1].getAttribute('aria-selected')).toBe('false')
    expect(stops(tabs)).toEqual(['-1', '0', '-1'])
    await key(tabs[1], ' ')
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    await key(tabs[1], 'ArrowRight')
    await key(tabs[2], 'ArrowRight')
    expect(document.activeElement).toBe(tabs[0])
  })

  it('activates on focus with activateOnFocus, and stops at the end without loopFocus', async () => {
    const { container } = render(() =>
      basic({ defaultValue: 'a' }, { activateOnFocus: true, loopFocus: false }),
    )
    await settle()
    const tabs = tabsOf(container)
    tabs[0].focus()
    await key(tabs[0], 'ArrowRight')
    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    await key(tabs[1], 'ArrowRight')
    await key(tabs[2], 'ArrowRight')
    expect(document.activeElement).toBe(tabs[2])
  })

  it('navigates a vertical list with the up and down arrows, and reverses in rtl', async () => {
    const vertical = render(() => basic({ orientation: 'vertical', defaultValue: 'a' }))
    await settle()
    const tabs = tabsOf(vertical.container)
    expect(
      vertical.container.querySelector('[role="tablist"]')?.getAttribute('aria-orientation'),
    ).toBe('vertical')
    tabs[0].focus()
    await key(tabs[0], 'ArrowDown')
    expect(document.activeElement).toBe(tabs[1])
    const rtl = render(() => <DirectionProvider direction="rtl">{basic()}</DirectionProvider>)
    await settle()
    const rtlTabs = tabsOf(rtl.container)
    rtlTabs[0].focus()
    await key(rtlTabs[0], 'ArrowLeft')
    expect(document.activeElement).toBe(rtlTabs[1])
  })

  it('exposes the state attributes, the activation direction and the render, ref and class forms', async () => {
    let ref: HTMLElement | null = null
    const { container } = render(() => (
      <Tabs.Root defaultValue="a" data-testid="root">
        <Tabs.List ref={(element) => (ref = element)} className={(s) => `l-${s.orientation}`}>
          <Tabs.Tab value="a" render={(props) => <div {...props} />} nativeButton={false} />
          <Tabs.Tab value="b" style={(s) => ({ '--active': s.active ? '1' : '0' })} />
        </Tabs.List>
        <Tabs.Panel value="a" />
        <Tabs.Panel value="b" />
      </Tabs.Root>
    ))
    await settle()
    const list = container.querySelector('[role="tablist"]') as HTMLElement
    expect(ref).toBe(list)
    expect(list.className).toBe('l-horizontal')
    const [a, b] = tabsOf(container)
    expect(a.tagName).toBe('DIV')
    expect(b.style.getPropertyValue('--active')).toBe('0')
    expect(container.querySelector('[data-testid="root"]')?.getAttribute('data-orientation')).toBe(
      'horizontal',
    )
    b.click()
    await settle()
    expect(b.style.getPropertyValue('--active')).toBe('1')
    expect(b.getAttribute('data-activation-direction')).toBe('none')
    expect(
      container.querySelector('[data-testid="root"]')?.getAttribute('data-activation-direction'),
    ).toBe('none')
  })

  it('hides panels, keeps them mounted with keepMounted, and sets their index', async () => {
    const { container } = render(() => (
      <Tabs.Root defaultValue="a">
        <Tabs.List>
          <Tabs.Tab value="a" />
          <Tabs.Tab value="b" />
        </Tabs.List>
        <Tabs.Panel value="a" keepMounted />
        <Tabs.Panel value="b" keepMounted />
      </Tabs.Root>
    ))
    await settle()
    const [pa, pb] = panelsOf(container)
    expect(pa.hasAttribute('hidden')).toBe(false)
    expect(pb.hasAttribute('hidden')).toBe(true)
    expect(pb.hasAttribute('data-hidden')).toBe(true)
    expect([pa, pb].map((panel) => panel.getAttribute('data-index'))).toEqual(['0', '1'])
    expect(pa.getAttribute('tabindex')).toBe('0')
  })

  it('renders the Indicator with the active tab geometry variables, and none without a value', async () => {
    const [value, setValue] = createSignal<string | null>('a')
    const { container } = render(() => (
      <Tabs.Root value={value()}>
        <Tabs.List>
          <Tabs.Tab value="a" />
          <Tabs.Indicator />
        </Tabs.List>
      </Tabs.Root>
    ))
    await settle()
    expect(container.querySelector('[role="presentation"]')).not.toBeNull()
    setValue(null)
    await settle()
    expect(container.querySelector('[role="presentation"]')).toBeNull()
  })

  it('throws for a part outside a root, and a Tab outside a list', async () => {
    const spy = vi.spyOn(console, 'error').mockImplementation(() => {})
    expect(() => render(() => <Tabs.List />)).toThrow(/TabsRootContext is missing/)
    // A Tab inside a Root fails in the Root's children, which Solid reports again from its queue
    // unless a boundary takes it.
    const { container } = render(() => (
      <Errored fallback={(error) => String((error() as Error).message)}>
        <Tabs.Root>
          <Tabs.Tab value="a" />
        </Tabs.Root>
      </Errored>
    ))
    await settle()
    expect(container.textContent).toMatch(/TabsListContext is missing/)
    takeDiagnostics()
    spy.mockRestore()
  })

  it('takes tabs in and out as they mount, keeping one tab stop', async () => {
    const [show, setShow] = createSignal(true)
    const { container } = render(() => (
      <Tabs.Root defaultValue="b">
        <Tabs.List>
          {show() ? <Tabs.Tab value="a" /> : null}
          <Tabs.Tab value="b" />
        </Tabs.List>
      </Tabs.Root>
    ))
    await settle()
    expect(stops(tabsOf(container))).toEqual(['-1', '0'])
    setShow(false)
    await settle()
    expect(stops(tabsOf(container))).toEqual(['0'])
  })
})
