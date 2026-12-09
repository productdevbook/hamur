import { mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'
import ToolbarFixture from './fixtures/ToolbarFixture.svelte'
import ToolbarRenderFixture from './fixtures/ToolbarRenderFixture.svelte'

const cleanups: (() => void)[] = []
afterEach(() => cleanups.splice(0).forEach((cleanup) => cleanup()))

async function flush() {
  await tick()
  await tick()
}

async function render(props: Record<string, unknown> = {}) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = mount(ToolbarFixture, { target: container, props })
  cleanups.push(() => {
    unmount(app)
    container.remove()
  })
  await flush()
  const get = (id: string) => container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
  return { container, get, user: userEvent.setup() }
}

describe('Svelte Toolbar', () => {
  it('renders the toolbar, group and separator with their roles and state', async () => {
    const { get } = await render({ orientation: 'vertical', disabled: true })
    const root = get('root')
    expect(root.getAttribute('role')).toBe('toolbar')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.hasAttribute('data-disabled')).toBe(true)
    expect(get('group').getAttribute('role')).toBe('group')
    expect(get('group').hasAttribute('data-disabled')).toBe(true)
    // The separator crosses the toolbar.
    expect(get('separator').getAttribute('aria-orientation')).toBe('horizontal')
    expect(get('one').hasAttribute('data-disabled')).toBe(true)
  })

  it('has one tab stop that moves with the arrow keys', async () => {
    const { get, user } = await render()
    expect(get('one').getAttribute('tabindex')).toBe('0')
    expect(get('two').getAttribute('tabindex')).toBe('-1')

    await user.click(get('before'))
    await user.keyboard('[Tab]')
    expect(document.activeElement).toBe(get('one'))

    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('two'))
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('three'))

    await user.keyboard('[Tab]')
    expect(document.activeElement).toBe(get('after'))
  })

  it('handles key presses that arrive back to back in one task', async () => {
    const { get } = await render()
    get('one').focus()
    await flush()

    // Handlers read the live highlighted index: no flush between the events.
    for (let i = 0; i < 2; i += 1) {
      document.activeElement!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }),
      )
    }
    await flush()
    expect(document.activeElement).toBe(get('three'))
  })

  it('skips an item that is disabled and not focusable when disabled', async () => {
    const { get, user } = await render({ disabledButton: true, focusableWhenDisabled: false })
    expect(get('two').hasAttribute('disabled')).toBe(true)

    get('one').focus()
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('three'))
  })

  it('keeps a disabled item focusable by default', async () => {
    const { get, user } = await render({ disabledButton: true })
    const two = get('two')
    expect(two.hasAttribute('disabled')).toBe(false)
    expect(two.getAttribute('aria-disabled')).toBe('true')
    expect(two.hasAttribute('data-focusable')).toBe(true)

    get('one').focus()
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(two)
  })

  it('disables the items of a disabled group, but not its link', async () => {
    const { get } = await render({ groupDisabled: true })
    expect(get('three').hasAttribute('data-disabled')).toBe(true)
    expect(get('input').hasAttribute('data-disabled')).toBe(true)
    expect(get('one').hasAttribute('data-disabled')).toBe(false)
    expect(get('link').hasAttribute('data-disabled')).toBe(false)
  })

  it('makes the toggles of a toggle group items of the toolbar', async () => {
    const { get, user } = await render()
    expect(get('toggles').getAttribute('role')).toBe('group')
    get('link').focus()
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('toggle-a'))
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('toggle-b'))
    // The toolbar loops.
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('one'))

    await user.keyboard('{ArrowLeft}{ArrowLeft}')
    expect(document.activeElement).toBe(get('toggle-a'))
    await user.keyboard('[Space]')
    expect(get('toggle-a').getAttribute('aria-pressed')).toBe('true')
  })

  it('disables a toggle group inside a disabled toolbar', async () => {
    const { get } = await render({ disabled: true })
    expect(get('toggles').hasAttribute('data-disabled')).toBe(true)
    expect(get('toggle-a').hasAttribute('data-disabled')).toBe(true)
  })

  it('registers a part rendered through a component in the roving order', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(ToolbarRenderFixture, { target: container })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await flush()
    const trigger = container.querySelector<HTMLElement>('[data-testid="menu"]')!
    const next = container.querySelector<HTMLElement>('[data-testid="after"]')!
    const user = userEvent.setup()
    expect(trigger.getAttribute('tabindex')).toBe('0')
    expect(next.getAttribute('tabindex')).toBe('-1')
    await user.keyboard('[Tab]')
    expect(document.activeElement).toBe(trigger)
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(next)
  })

  it('removes the disabled attribute a rendered button sets while the item stays focusable', async () => {
    const container = document.createElement('div')
    document.body.append(container)
    const app = mount(ToolbarRenderFixture, { target: container, props: { disabled: true } })
    cleanups.push(() => {
      unmount(app)
      container.remove()
    })
    await flush()
    const trigger = container.querySelector<HTMLElement>('[data-testid="menu"]')!
    expect(trigger.hasAttribute('disabled')).toBe(false)
    expect(trigger.getAttribute('aria-disabled')).toBe('true')
  })
})
