import { createRawSnippet, flushSync, mount, tick, unmount } from 'svelte'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../src/button'
import ButtonRenderFixture from './fixtures/ButtonRenderFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
})

async function render(
  props: Record<string, unknown> = {},
  Component: any = Button,
  target: HTMLElement = document.body.appendChild(document.createElement('div')),
) {
  const children = createRawSnippet(() => ({ render: () => '<b>Go</b>' }))
  apps.push(mount(Component, { target, props: { children, ...props } }))
  flushSync()
  await tick()
  return target.firstElementChild as HTMLElement
}

const fn = (state: any) => (state.disabled ? 'off' : 'on')

const press = (el: HTMLElement, type: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
  el.dispatchEvent(event)
  return event
}

describe('Button: idioms', () => {
  it('writes type="button" on the default tag and keeps the author type', async () => {
    expect((await render()).getAttribute('type')).toBe('button')
    expect((await render({ type: 'submit' })).getAttribute('type')).toBe('submit')
  })

  it('writes type="button" on a non-native default tag, without a role', async () => {
    const button = await render({ nativeButton: false })
    expect(button.tagName).toBe('BUTTON')
    expect(button.getAttribute('type')).toBe('button')
  })

  it('submits a form with type="submit" and not while disabled', async () => {
    const onsubmit = vi.fn((event: Event) => event.preventDefault())
    const form = document.body.appendChild(document.createElement('form'))
    form.addEventListener('submit', onsubmit)
    const button = await render({ type: 'submit' }, Button, form)
    button.click()
    expect(onsubmit).toHaveBeenCalledTimes(1)
    const other = document.body.appendChild(document.createElement('form'))
    other.addEventListener('submit', onsubmit)
    const disabled = await render({ type: 'submit', disabled: true }, Button, other)
    disabled.click()
    expect(onsubmit).toHaveBeenCalledTimes(1)
  })

  it('marks a non-native render element role="button" with a tab stop', async () => {
    const button = await render({ nativeButton: false }, ButtonRenderFixture)
    expect(button.tagName).toBe('SPAN')
    expect(button.getAttribute('role')).toBe('button')
    expect(button.getAttribute('tabindex')).toBe('0')
    expect(button.hasAttribute('type')).toBe(false)
  })

  it('activates a non-native button with Enter on key down and Space on key up', async () => {
    const onclick = vi.fn()
    const button = await render({ onclick }, ButtonRenderFixture)
    press(button, 'keydown', { key: 'Enter' })
    expect(onclick).toHaveBeenCalledTimes(1)
    const space = press(button, 'keydown', { key: ' ' })
    expect(space.defaultPrevented).toBe(true)
    expect(onclick).toHaveBeenCalledTimes(1)
    press(button, 'keyup', { key: ' ' })
    expect(onclick).toHaveBeenCalledTimes(2)
  })

  it('sends no click for a key a handler prevented', async () => {
    const onclick = vi.fn()
    const button = await render(
      { onclick, onkeydown: (event: KeyboardEvent) => event.preventDefault() },
      ButtonRenderFixture,
    )
    press(button, 'keydown', { key: 'Enter' })
    expect(onclick).not.toHaveBeenCalled()
  })

  it('does not activate a disabled non-native button by key', async () => {
    const onclick = vi.fn()
    const button = await render({ onclick, disabled: true }, ButtonRenderFixture)
    press(button, 'keydown', { key: 'Enter' })
    press(button, 'keydown', { key: ' ' })
    press(button, 'keyup', { key: ' ' })
    expect(onclick).not.toHaveBeenCalled()
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.getAttribute('tabindex')).toBe('-1')
  })

  it.each([
    { name: 'onclick', extra: {} },
    { name: 'onkeydown', extra: {} },
    { name: 'onkeyup', extra: {} },
    { name: 'onmousedown', extra: {} },
    { name: 'onpointerdown', extra: {} },
    { name: 'onclick', extra: { focusableWhenDisabled: true } },
    { name: 'onkeydown', extra: { focusableWhenDisabled: true } },
    { name: 'onpointerdown', extra: { focusableWhenDisabled: true } },
    { name: 'onclick', extra: { nativeButton: false } },
    { name: 'onkeydown', extra: { nativeButton: false } },
    { name: 'onpointerdown', extra: { nativeButton: false } },
  ])('does not call $name while disabled with $extra', async ({ name, extra }) => {
    const type = name.slice(2)
    const handler = vi.fn()
    const button = await render({ disabled: true, [name]: handler, ...extra }, Button)
    button.dispatchEvent(
      type.startsWith('key')
        ? new KeyboardEvent(type, { bubbles: true, cancelable: true, key: 'a' })
        : new MouseEvent(type, { bubbles: true, cancelable: true }),
    )
    expect(handler).not.toHaveBeenCalled()
  })

  it('calls onclick and onpointerdown for an enabled button', async () => {
    const onclick = vi.fn()
    const onpointerdown = vi.fn()
    const button = await render({ onclick, onpointerdown })
    button.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    button.click()
    expect(onpointerdown).toHaveBeenCalledTimes(1)
    expect(onclick).toHaveBeenCalledTimes(1)
  })

  it('keeps a focusable disabled button in the tab order and prevents its keys but Tab', async () => {
    const button = await render({ disabled: true, focusableWhenDisabled: true })
    expect(button.hasAttribute('disabled')).toBe(false)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    expect(button.hasAttribute('data-disabled')).toBe(true)
    expect(press(button, 'keydown', { key: 'a' }).defaultPrevented).toBe(true)
    expect(press(button, 'keydown', { key: 'Tab' }).defaultPrevented).toBe(false)
  })

  it('writes aria-disabled="false" when focusableWhenDisabled and enabled', async () => {
    const button = await render({ focusableWhenDisabled: true })
    expect(button.getAttribute('aria-disabled')).toBe('false')
  })

  it('lets the author win over tabindex, role and aria-disabled', async () => {
    const button = await render(
      { nativeButton: false, tabindex: 5, role: 'tab', 'aria-disabled': 'true' },
      ButtonRenderFixture,
    )
    expect(button.getAttribute('tabindex')).toBe('5')
    expect(button.getAttribute('role')).toBe('tab')
    expect(button.getAttribute('aria-disabled')).toBe('true')
  })

  it('takes class and style as values and as functions of the state', async () => {
    const button = await render({ class: 'a', style: 'color: red' })
    expect(button.getAttribute('class')).toBe('a')
    expect(button.style.color).toBe('red')
    expect((await render({ class: fn })).getAttribute('class')).toBe('on')
    expect((await render({ class: fn, disabled: true })).getAttribute('class')).toBe('off')
    const styled = await render({
      style: (state: any) => ({ color: state.disabled ? 'red' : 'blue' }),
    })
    expect(styled.style.color).toBe('blue')
  })

  it('binds ref, renders a render snippet with props and state, and falls attributes through', async () => {
    const seen: unknown[] = []
    const el = await render({ seen, id: 'x', 'aria-label': 'L' }, ButtonRenderFixture)
    expect(seen).toContain(el)
    expect(el.getAttribute('data-render-state')).toBe('false')
    expect(el.getAttribute('data-custom')).toBe('yes')
    expect(el.getAttribute('class')).toBe('on')
    expect(el.id).toBe('x')
    expect(el.getAttribute('aria-label')).toBe('L')
    el.click()
    expect(seen).toContain('user-click')
  })

  it('renders children', async () => {
    expect((await render()).textContent).toBe('Go')
  })
})
