import { flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SwitchHarness from './fixtures/SwitchHarness.svelte'
import SwitchFieldFixture from './fixtures/SwitchFieldFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function render(props: Record<string, unknown> = {}, Component: any = SwitchHarness) {
  const container = document.createElement('div')
  document.body.append(container)
  apps.push(mount(Component, { target: container, props }))
  flushSync()
  await tick()
  return {
    root: container.querySelector('[role="switch"]') as HTMLElement,
    thumb: container.querySelector('[data-testid="thumb"]') as HTMLElement,
    input: container.querySelector('input[type="checkbox"]') as HTMLInputElement,
  }
}

describe('Switch: handlers and class in the spellings it accepted before', () => {
  it('calls onClick (camel case) with the native event and still toggles', async () => {
    const onClick = vi.fn()
    const { root } = await render({ onClick })
    root.click()
    flushSync()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onClick.mock.calls[0][0]).toBeInstanceOf(MouseEvent)
    expect(root.getAttribute('aria-checked')).toBe('true')
  })

  it('keeps the switch as it was when onClick (camel case) calls preventBaseUIHandler()', async () => {
    const { root } = await render({ onClick: (event: any) => event.preventBaseUIHandler() })
    root.click()
    flushSync()
    expect(root.getAttribute('aria-checked')).toBe('false')
  })

  it('calls onKeyDown (camel case) for a key press', async () => {
    const onKeyDown = vi.fn()
    const { root } = await render({ onKeyDown })
    root.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', bubbles: true }))
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('calls onFocus and onBlur (camel case)', async () => {
    const onFocus = vi.fn()
    const onBlur = vi.fn()
    const { root } = await render({ onFocus, onBlur })
    root.dispatchEvent(new FocusEvent('focus'))
    root.dispatchEvent(new FocusEvent('blur'))
    expect(onFocus).toHaveBeenCalledTimes(1)
    expect(onBlur).toHaveBeenCalledTimes(1)
  })

  it('calls onPointerDown and onMouseEnter (camel case) on the root', async () => {
    const onPointerDown = vi.fn()
    const onMouseEnter = vi.fn()
    const { root } = await render({ onPointerDown, onMouseEnter })
    root.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    root.dispatchEvent(new MouseEvent('mouseenter'))
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onMouseEnter).toHaveBeenCalledTimes(1)
  })

  it('calls onClickCapture (camel case) before the toggle', async () => {
    const seen: (string | null)[] = []
    const { root } = await render({
      onClickCapture: () => seen.push(root.getAttribute('aria-checked')),
    })
    root.click()
    flushSync()
    expect(seen).toEqual(['false'])
    expect(root.getAttribute('aria-checked')).toBe('true')
  })

  it('joins className with class', async () => {
    const { root } = await render({ class: 'a', className: 'b' })
    expect(root.className).toBe('a b')
    expect(root.hasAttribute('classname')).toBe(false)
  })
})

const press = (root: HTMLElement) => {
  root.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
  root.dispatchEvent(new Event('pointerdown', { bubbles: true }))
  root.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }))
  root.dispatchEvent(new KeyboardEvent('keyup', { key: ' ', bubbles: true, cancelable: true }))
  root.click()
  flushSync()
}

describe.each([
  { by: 'its prop', Component: SwitchHarness, props: { disabled: true } },
  { by: 'its Field', Component: SwitchFieldFixture, props: { disabled: true } },
])('Switch disabled by $by', ({ Component, props }) => {
  const names = ['onClick', 'onKeyDown', 'onKeyUp', 'onMouseDown', 'onPointerDown'] as const
  it('calls none of onClick, onKeyDown, onKeyUp, onMouseDown and onPointerDown and does not toggle', async () => {
    const handlers = Object.fromEntries(names.map((name) => [name, vi.fn()]))
    const onPointerUp = vi.fn()
    const onClickCapture = vi.fn()
    const { root } = await render({ ...props, ...handlers, onPointerUp, onClickCapture }, Component)
    press(root)
    root.dispatchEvent(new Event('pointerup', { bubbles: true }))
    for (const handler of Object.values(handlers)) expect(handler).not.toHaveBeenCalled()
    expect(onPointerUp).toHaveBeenCalledTimes(1)
    expect(onClickCapture).toHaveBeenCalledTimes(1)
    expect(root.getAttribute('aria-checked')).toBe('false')
  })

  it('calls them all when it is enabled', async () => {
    const handlers = Object.fromEntries(names.map((name) => [name, vi.fn()]))
    const { root } = await render({ ...handlers, disabled: false }, Component)
    press(root)
    for (const handler of Object.values(handlers)) expect(handler).toHaveBeenCalled()
  })
})
