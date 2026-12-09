import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { CSPProvider } from '../src/csp-provider'
import { Tabs } from '../src/tabs'
import { enableReactivityDiagnostics, takeReactivityDiagnostics } from './diagnostics'

describe('Tabs', () => {
  it('links every tab to the panel with its value as the tabs render', () => {
    const { container } = render(() => (
      <Tabs.Root>
        <Tabs.List>
          <Tabs.Tab value={0} />
          <Tabs.Tab value={1} />
        </Tabs.List>
        <Tabs.Panel value={0} keepMounted />
        <Tabs.Panel value={1} keepMounted />
      </Tabs.Root>
    ))
    flush()
    const tabs = container.querySelectorAll('[role="tab"]')
    const panels = container.querySelectorAll('[role="tabpanel"]')
    expect(tabs[0].getAttribute('aria-controls')).toBe(panels[0].id)
    expect(tabs[1].getAttribute('aria-controls')).toBe(panels[1].id)
    expect(panels[0].getAttribute('aria-labelledby')).toBe(tabs[0].id)
  })

  // Translated from the server rendering tests of `Tabs.Indicator`, which wait for the neutral
  // layer's `renderToString`: the client render keeps the script only while hydrating.
  it('renders no pre-hydration script in a client-only render', () => {
    const { container } = render(() => (
      <CSPProvider nonce="n">
        <Tabs.Root value={1}>
          <Tabs.List>
            <Tabs.Tab value={1}>One</Tabs.Tab>
            <Tabs.Indicator renderBeforeHydration />
          </Tabs.List>
        </Tabs.Root>
      </CSPProvider>
    ))
    flush()
    expect(container.querySelector('script')).toBeNull()
    expect(container.querySelector('[role="presentation"]')).not.toBeNull()
  })

  // BN-267: an effect recorded the previous value that its own memo read, so every tab change
  // re-ran it and rendered the stale direction for a flush.
  it('logs no reactivity diagnostic and sets the direction in the same flush on tab change', () => {
    enableReactivityDiagnostics()
    const { container } = render(() => (
      <Tabs.Root defaultValue={0}>
        <Tabs.List>
          <Tabs.Tab value={0} />
          <Tabs.Tab value={1} />
          <Tabs.Indicator />
        </Tabs.List>
        <Tabs.Panel value={0} data-testid="first" />
        <Tabs.Panel value={1} data-testid="second" />
      </Tabs.Root>
    ))
    flush()
    const root = container.firstElementChild as HTMLElement
    const tabs = container.querySelectorAll<HTMLElement>('[role="tab"]')
    // jsdom lays nothing out; the direction comes from the tabs' positions.
    tabs.forEach((tab, index) => {
      tab.getBoundingClientRect = () => ({ left: index * 100, top: 0 }) as DOMRect
    })
    expect(root.getAttribute('data-activation-direction')).toBe('none')
    expect(takeReactivityDiagnostics()).toEqual([])

    tabs[1].click()
    flush()
    expect(root.getAttribute('data-activation-direction')).toBe('right')
    expect(tabs[1].getAttribute('data-activation-direction')).toBe('right')
    expect(container.querySelector('[data-testid="second"]')).not.toBeNull()

    tabs[0].click()
    flush()
    expect(root.getAttribute('data-activation-direction')).toBe('left')
    expect(takeReactivityDiagnostics()).toEqual([])
  })

  it('re-indexes a kept-mounted panel when an earlier panel unmounts', async () => {
    const { container } = render(() => (
      <Tabs.Root defaultValue={0}>
        <Tabs.List>
          <Tabs.Tab value={0} />
          <Tabs.Tab value={1} />
        </Tabs.List>
        <Tabs.Panel value={0} data-testid="first" />
        <Tabs.Panel value={1} data-testid="second" keepMounted />
      </Tabs.Root>
    ))
    flush()
    const second = container.querySelector('[data-testid="second"]')!
    expect(second.getAttribute('data-index')).toBe('1')
    ;(container.querySelectorAll('[role="tab"]')[1] as HTMLElement).click()
    // The closing panel unmounts once its exit animations finish (a frame in a browser).
    for (let i = 0; i < 100 && container.querySelector('[data-testid="first"]'); i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 10))
      flush()
    }
    await Promise.resolve()
    flush()
    expect(container.querySelector('[data-testid="first"]')).toBeNull()
    expect(second.getAttribute('data-index')).toBe('0')
  })

  // Decision 76, row 31: an Overflow List hides tabs inside the list; a tab that becomes selected
  // while hidden must not take the tab stop from the rendered tab.
  it('keeps the tab stop off a selected tab with a hidden ancestor in the list', () => {
    const [value, setValue] = createSignal('a')
    const { container } = render(() => (
      <Tabs.Root value={value()}>
        <Tabs.List>
          <Tabs.Tab value="a" />
          <div data-testid="wrapper">
            <Tabs.Tab value="b" />
          </div>
        </Tabs.List>
      </Tabs.Root>
    ))
    flush()
    const tabs = container.querySelectorAll('[role="tab"]')
    expect(tabs[0].getAttribute('tabindex')).toBe('0')

    container.querySelector('[data-testid="wrapper"]')!.setAttribute('hidden', '')
    setValue('b')
    flush()

    expect(tabs[1].getAttribute('aria-selected')).toBe('true')
    expect(tabs[0].getAttribute('tabindex')).toBe('0')
    expect(tabs[1].getAttribute('tabindex')).toBe('-1')
  })
})
