import { mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import AccordionFixture from './fixtures/AccordionFixture.svelte'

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
  const app = mount(AccordionFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  const query = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)
  const expanded = () =>
    ['one', 'two', 'three'].filter(
      (v) => get(`trigger-${v}`).getAttribute('aria-expanded') === 'true',
    )
  return { container, get, query, expanded, user: userEvent.setup() }
}

describe('Svelte Accordion', () => {
  it('renders items closed with their roles and ARIA', async () => {
    const { get, query, expanded } = await render()
    expect(expanded()).toEqual([])
    expect(get('header-one').tagName).toBe('H3')
    expect(get('trigger-one').getAttribute('aria-controls')).toBe(null)
    expect(get('item-one').getAttribute('data-index')).toBe('0')
    expect(get('item-three').getAttribute('data-index')).toBe('2')
    expect(query('panel-one')).toBe(null)
  })

  it('opens an item on click, one at a time by default', async () => {
    const onValueChange = vi.fn()
    const { get, query, expanded, user } = await render({ onValueChange })

    await user.click(get('trigger-one'))
    expect(expanded()).toEqual(['one'])
    expect(onValueChange).toHaveBeenLastCalledWith(['one'], expect.anything())
    expect(onValueChange.mock.lastCall![1].reason).toBe('trigger-press')
    const panel = get('panel-one')
    expect(panel.getAttribute('role')).toBe('region')
    expect(panel.getAttribute('aria-labelledby')).toBe(get('trigger-one').id)
    expect(get('trigger-one').getAttribute('aria-controls')).toBe(panel.id)
    expect(get('item-one').hasAttribute('data-open')).toBe(true)
    expect(panel.style.getPropertyValue('--accordion-panel-height')).not.toBe('')

    await user.click(get('trigger-two'))
    expect(expanded()).toEqual(['two'])
    expect(onValueChange).toHaveBeenLastCalledWith(['two'], expect.anything())
    for (let i = 0; i < 20 && query('panel-one'); i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 20))
    }
    expect(query('panel-one')).toBe(null)
  })

  it('keeps several items open with multiple', async () => {
    const { get, expanded, user } = await render({ multiple: true })
    await user.click(get('trigger-one'))
    await user.click(get('trigger-two'))
    expect(expanded()).toEqual(['one', 'two'])
    await user.click(get('trigger-one'))
    expect(expanded()).toEqual(['two'])
  })

  it('opens the items of defaultValue and follows a controlled value', async () => {
    const { expanded, get } = await render({ defaultValue: ['two'] })
    expect(expanded()).toEqual(['two'])
    expect(get('item-two').hasAttribute('data-open')).toBe(true)

    const controlled = await render({ value: ['three'] })
    await controlled.user.click(controlled.get('trigger-one'))
    // A controlled value stays until the parent changes it.
    expect(controlled.expanded()).toEqual(['three'])
  })

  it('handles two triggers pressed back to back in one task', async () => {
    const { get, expanded } = await render({ multiple: true })
    // Handlers read the live value: no flush between the clicks.
    get('trigger-one').click()
    get('trigger-two').click()
    await flush()
    expect(expanded()).toEqual(['one', 'two'])
  })

  it('does not open a disabled item', async () => {
    const onValueChange = vi.fn()
    const { get, expanded, user } = await render({ disabledValue: 'one', onValueChange })
    await user.click(get('trigger-one'))
    expect(expanded()).toEqual([])
    expect(get('trigger-one').getAttribute('data-disabled')).toBe('')
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('calls the item handler first, and keeps the value when it cancels', async () => {
    const calls: string[] = []
    const { get, expanded, user } = await render({
      onItemOpenChange: (_open: boolean, details: { cancel(): void }) => {
        calls.push('item')
        details.cancel()
      },
      onValueChange: () => calls.push('root'),
    })
    await user.click(get('trigger-one'))
    expect(calls).toEqual(['item'])
    expect(expanded()).toEqual([])
  })

  it('calls the root handler after the item handler', async () => {
    const calls: string[] = []
    const { get, expanded, user } = await render({
      onItemOpenChange: () => calls.push('item'),
      onValueChange: () => calls.push('root'),
    })
    await user.click(get('trigger-one'))
    expect(calls).toEqual(['item', 'root'])
    expect(expanded()).toEqual(['one'])
  })

  it('disables every item from the root', async () => {
    const { get, expanded, user } = await render({ disabled: true })
    expect(get('root').hasAttribute('data-disabled')).toBe(true)
    expect(get('trigger-one').hasAttribute('data-disabled')).toBe(true)
    await user.click(get('trigger-one'))
    expect(expanded()).toEqual([])
  })

  it('keeps closed panels mounted with keepMounted, hidden', async () => {
    const { get } = await render({ keepMounted: true })
    const panel = get('panel-one')
    expect(panel.hasAttribute('hidden')).toBe(true)
  })

  it('hides closed panels until found with hiddenUntilFound', async () => {
    const { get } = await render({ hiddenUntilFound: true })
    expect(get('panel-one').getAttribute('hidden')).toBe('until-found')
  })

  it('warns when keepMounted={false} is ignored by hiddenUntilFound', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    await render({ hiddenUntilFound: true, keepMounted: false })
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining('The `keepMounted={false}` prop on `Accordion.Root` is ignored'),
    )
  })

  // Upstream hydrates server markup (`renderToString`); the associations hold after a client
  // render of the same tree.
  it('preserves generated part associations of an open item', async () => {
    const { get } = await render({ defaultValue: ['one'] })
    const trigger = get('trigger-one')
    const panel = get('panel-one')
    expect(trigger.getAttribute('aria-controls')).toBe(panel.id)
    expect(panel.getAttribute('aria-labelledby')).toBe(trigger.id)
    expect(trigger.id).not.toBe('')
    expect(panel.id).not.toBe('')
  })

  // Upstream renders this with `renderToString`; a client render of an item that starts open
  // suppresses the same keyframe animation.
  it('suppresses the initial keyframe animation from inline styles when rendered open', async () => {
    const { get } = await render({
      defaultValue: ['one'],
      panelStyle:
        'animation-duration: 100ms; animation-name: panel-slide-down; animation-timing-function: linear',
    })
    const panel = get('panel-one')
    expect(panel.style.animationName).toBe('none')
    expect(panel.style.animationDuration).toBe('100ms')
  })

  // Upstream's twin watches `data-ending-style` for one `waitFor` poll after the click. With
  // `BASE_UI_ANIMATIONS_DISABLED` the state lasts one frame, which the Svelte adapter applies at
  // once, so a loaded runner misses it. A transition of a second makes the window wide.
  describe.skipIf(isJSDOM)('CSS transitions', () => {
    it('keeps the closing panel visible until its exit transition completes when switching items', async () => {
      const style = document.createElement('style')
      style.textContent = `
        [data-testid^='panel-'] {
          overflow: hidden;
          height: var(--accordion-panel-height);
          transition: height 1000ms linear;
        }
        [data-testid^='panel-'][data-starting-style],
        [data-testid^='panel-'][data-ending-style] {
          height: 0;
        }
      `
      document.head.append(style)
      cleanups.push(() => style.remove())

      const { get, user } = await render({
        defaultValue: ['one'],
        multiple: false,
        keepMounted: true,
      })
      const panel1 = get('panel-one')
      const panel2 = get('panel-two')
      await vi.waitFor(() =>
        expect(panel1.style.getPropertyValue('--accordion-panel-height')).toBe('auto'),
      )
      expect(panel1.hasAttribute('data-open')).toBe(true)
      expect(panel1.hasAttribute('data-ending-style')).toBe(false)

      await user.click(get('trigger-two'))

      await vi.waitFor(() =>
        expect({
          panel1EndingStyle: panel1.hasAttribute('data-ending-style'),
          panel1Hidden: panel1.hasAttribute('hidden'),
          panel1HeightInPx: panel1.style
            .getPropertyValue('--accordion-panel-height')
            .endsWith('px'),
          panel2Open: panel2.hasAttribute('data-open'),
        }).toEqual({
          panel1EndingStyle: true,
          panel1Hidden: false,
          panel1HeightInPx: true,
          panel2Open: true,
        }),
      )

      await vi.waitFor(() => expect(panel1.hasAttribute('hidden')).toBe(true), { timeout: 5000 })
      expect(panel2.hasAttribute('hidden')).toBe(false)
    })
  })
})
