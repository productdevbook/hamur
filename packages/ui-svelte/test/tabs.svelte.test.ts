import { mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import TabsFixture from './fixtures/TabsFixture.svelte'

const isJSDOM = /jsdom/.test(window.navigator.userAgent)

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
  vi.restoreAllMocks()
})

async function flush() {
  await tick()
  await tick()
}

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(TabsFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  const query = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  const selected = () =>
    ['one', 'two', 'three'].filter((v) => get(`tab-${v}`).getAttribute('aria-selected') === 'true')
  return { container, get, query, selected, user: userEvent.setup(), app }
}

describe('Svelte Tabs', () => {
  it('selects the first tab and renders its panel, with roles and ARIA', async () => {
    const { get, query, selected } = await render()
    expect(get('list').getAttribute('role')).toBe('tablist')
    expect(selected()).toEqual(['one'])
    expect(get('tab-one').getAttribute('role')).toBe('tab')
    expect(get('tab-one').hasAttribute('data-active')).toBe(true)

    const panel = get('panel-one')
    expect(panel.getAttribute('role')).toBe('tabpanel')
    expect(panel.getAttribute('aria-labelledby')).toBe(get('tab-one').id)
    expect(get('tab-one').getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.getAttribute('tabindex')).toBe('0')
    expect(panel.getAttribute('data-index')).toBe('0')
    expect(query('panel-two')).toBe(null)
  })

  it('reports the implicit initial selection once, as an automatic change', async () => {
    const onValueChange = vi.fn()
    const { selected } = await render({ onValueChange, defaultValue: undefined })
    expect(selected()).toEqual(['one'])
    // `defaultValue` omitted selects index 0, which is not a tab value here: the first enabled tab
    // is selected as the implicit initial value.
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('one')
    expect(onValueChange.mock.calls[0][1].reason).toBe('initial')
    expect(onValueChange.mock.calls[0][1].activationDirection).toBe('none')
  })

  it('falls back to the first enabled tab when the default is disabled', async () => {
    const { selected } = await render({ disabledValue: 'one' })
    expect(selected()).toEqual(['two'])
  })

  it('honors an explicit disabled defaultValue', async () => {
    const { selected } = await render({ disabledValue: 'one', defaultValue: 'one' })
    expect(selected()).toEqual(['one'])
  })

  it('activates a tab on click and moves the panel', async () => {
    const onValueChange = vi.fn()
    const { get, query, selected, user } = await render({ defaultValue: 'one', onValueChange })
    // jsdom has no layout: place the tabs side by side so the direction can be told.
    ;['one', 'two', 'three'].forEach((value, index) => {
      get(`tab-${value}`).getBoundingClientRect = () =>
        ({ left: index * 100, top: 0, width: 100, height: 40 }) as DOMRect
    })
    await user.click(get('tab-two'))
    expect(selected()).toEqual(['two'])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('two')
    expect(onValueChange.mock.calls[0][1].reason).toBe('none')
    expect(get('root').getAttribute('data-activation-direction')).toBe('right')
    // The previous panel unmounts once its exit transition finishes.
    for (let i = 0; i < 20 && query('panel-one'); i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    expect(query('panel-one')).toBe(null)
    expect(get('panel-two')).toBeTruthy()
  })

  it('ignores a click when canceled', async () => {
    const { get, selected, user } = await render({
      defaultValue: 'one',
      onValueChange: (_value: unknown, details: { cancel(): void }) => details.cancel(),
    })
    await user.click(get('tab-two'))
    expect(selected()).toEqual(['one'])
  })

  it('does not activate a tab with a non-primary click', async () => {
    const onValueChange = vi.fn()
    const { get, selected } = await render({ defaultValue: 'one', onValueChange })
    get('tab-two').dispatchEvent(new MouseEvent('click', { bubbles: true, button: 2 }))
    await flush()
    expect(selected()).toEqual(['one'])
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('moves focus with the arrow keys and activates with Enter', async () => {
    const { get, selected, user } = await render({ defaultValue: 'one' })
    await user.click(get('before'))
    await user.keyboard('[Tab]')
    expect(document.activeElement).toBe(get('tab-one'))
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('tab-two'))
    expect(selected()).toEqual(['one'])
    await user.keyboard('[Enter]')
    expect(selected()).toEqual(['two'])
    await user.keyboard('[End]')
    expect(document.activeElement).toBe(get('tab-three'))
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('tab-one'))
  })

  it('activates on focus with activateOnFocus', async () => {
    const { get, selected, user } = await render({ defaultValue: 'one', activateOnFocus: true })
    get('tab-one').focus()
    await user.keyboard('[ArrowRight]')
    expect(selected()).toEqual(['two'])
  })

  it('handles arrow keys that arrive back to back in one task', async () => {
    const { get, selected } = await render({ defaultValue: 'one', activateOnFocus: true })
    get('tab-one').focus()
    await flush()

    // Handlers read the live highlighted index and value: no flush between the events.
    for (let i = 0; i < 2; i += 1) {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
    }
    await flush()
    expect(document.activeElement).toBe(get('tab-three'))
    expect(selected()).toEqual(['three'])
  })

  it('keeps a disabled tab focusable but does not activate it', async () => {
    const { get, selected, user } = await render({ defaultValue: 'one', disabledValue: 'two' })
    const two = get('tab-two')
    expect(two.hasAttribute('data-disabled')).toBe(true)
    expect(two.hasAttribute('disabled')).toBe(false)
    expect(two.getAttribute('aria-disabled')).toBe('true')
    await user.click(two)
    expect(selected()).toEqual(['one'])
  })

  it('shows no panel for a null value and ignores it as controlled', async () => {
    const { get, query, selected } = await render({ value: null })
    expect(selected()).toEqual([])
    expect(query('panel-one')).toBe(null)
    expect(get('tab-one').getAttribute('aria-selected')).toBe('false')
  })

  it('keeps the exact controlled value, even when the tab is disabled', async () => {
    const { selected } = await render({ value: 'one', disabledValue: 'one' })
    expect(selected()).toEqual(['one'])
  })

  it('keeps an inactive panel mounted and hidden with keepMounted', async () => {
    const { get } = await render({ defaultValue: 'one', keepMounted: true })
    const panel = get('panel-two')
    expect(panel.hasAttribute('hidden')).toBe(true)
    expect(panel.hasAttribute('inert')).toBe(true)
    expect(panel.getAttribute('tabindex')).toBe('-1')
    expect(panel.hasAttribute('data-hidden')).toBe(true)
    expect(get('tab-two').getAttribute('aria-controls')).toBe(panel.id)
  })

  it('renders the indicator only with a value', async () => {
    const { get, query } = await render({ defaultValue: 'one', indicator: true })
    const indicator = query('indicator')!
    expect(indicator.getAttribute('role')).toBe('presentation')
    if (isJSDOM) {
      // jsdom has no layout: the indicator stays hidden until the tab has a size.
      expect(indicator.hasAttribute('hidden')).toBe(true)
      expect(indicator.style.getPropertyValue('--active-tab-width')).toBe('0px')
    } else {
      const tab = get('tab-one')
      expect(indicator.hasAttribute('hidden')).toBe(false)
      expect(indicator.style.getPropertyValue('--active-tab-width')).toBe(
        `${tab.getBoundingClientRect().width}px`,
      )
      expect(parseFloat(indicator.style.getPropertyValue('--active-tab-left'))).toBeCloseTo(
        tab.getBoundingClientRect().left - get('list').getBoundingClientRect().left,
        0,
      )
    }
  })

  it('renders no indicator for a null value', async () => {
    const { query } = await render({ value: null, indicator: true })
    expect(query('indicator')).toBe(null)
  })

  it('warns when defaultValue changes after mount', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const container = document.createElement('div')
    document.body.append(container)
    const props = $state({ defaultValue: 'one' })
    const app = mount(TabsFixture, { target: container, props })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await flush()
    expect(error).not.toHaveBeenCalled()
    props.defaultValue = 'two'
    await flush()
    expect(error).toHaveBeenCalledTimes(1)
    expect(error.mock.calls[0][0]).toContain(
      'Base UI: A component is changing the default value state of an uncontrolled Tabs after being initialized.',
    )
    // The selection stays.
    expect(container.querySelector('[data-testid="tab-one"]')!.getAttribute('aria-selected')).toBe(
      'true',
    )
  })
})
