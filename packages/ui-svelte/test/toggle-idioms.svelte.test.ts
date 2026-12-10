import { createRawSnippet, flushSync, mount, tick, unmount } from 'svelte'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toggle } from '../src/toggle'
import ToggleBindFixture from './fixtures/ToggleBindFixture.svelte'
import ToggleGroupPartsFixture from './fixtures/ToggleGroupPartsFixture.svelte'
import ToggleNoValueFixture from './fixtures/ToggleNoValueFixture.svelte'
import ToggleRenderFixture from './fixtures/ToggleRenderFixture.svelte'
import ToggleToolbarGroupFixture from './fixtures/ToggleToolbarGroupFixture.svelte'
import ToggleToolbarFixture from './fixtures/ToggleToolbarFixture.svelte'

const apps: Record<string, any>[] = []
afterEach(() => {
  for (const app of apps.splice(0)) unmount(app)
  document.body.innerHTML = ''
  vi.restoreAllMocks()
})

async function render(
  props: Record<string, unknown> = {},
  Component: any = Toggle,
  target: HTMLElement = document.body.appendChild(document.createElement('div')),
) {
  const children = createRawSnippet(() => ({ render: () => '<b>Bold</b>' }))
  apps.push(mount(Component, { target, props: { children, ...props } }))
  flushSync()
  await tick()
  await tick()
  return target.firstElementChild as HTMLElement
}

const get = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const press = (el: HTMLElement, type: string, init: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent(type, { bubbles: true, cancelable: true, ...init })
  el.dispatchEvent(event)
  return event
}

describe('Toggle: idioms', () => {
  it('toggles with defaultPressed and reports details with the native event', async () => {
    const onPressedChange = vi.fn()
    const button = await render({ defaultPressed: true, onPressedChange })
    expect(button.getAttribute('aria-pressed')).toBe('true')
    expect(button.hasAttribute('data-pressed')).toBe(true)
    expect(button.getAttribute('type')).toBe('button')
    button.click()
    await tick()
    expect(button.getAttribute('aria-pressed')).toBe('false')
    const [pressed, details] = onPressedChange.mock.calls[0]
    expect(pressed).toBe(false)
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
  })

  it('follows a controlled pressed and keeps it when the prop does not change', async () => {
    const onPressedChange = vi.fn()
    const button = await render({ pressed: true, onPressedChange })
    button.click()
    await tick()
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })

  it('writes bind:pressed both ways', async () => {
    await render({}, ToggleBindFixture)
    expect(get('out').textContent).toBe('false')
    get('toggle').click()
    await tick()
    expect(get('out').textContent).toBe('true')
    expect(get('toggle').getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps the state when the change is canceled', async () => {
    const button = await render({
      defaultPressed: false,
      onPressedChange: (_: boolean, details: { cancel(): void }) => details.cancel(),
    })
    button.click()
    await tick()
    expect(button.getAttribute('aria-pressed')).toBe('false')
  })

  it('does nothing while disabled', async () => {
    const onPressedChange = vi.fn()
    const onclick = vi.fn()
    const button = await render({ disabled: true, onPressedChange, onclick })
    expect(button.hasAttribute('disabled')).toBe(true)
    expect(button.hasAttribute('data-disabled')).toBe(true)
    button.click()
    await tick()
    expect(onPressedChange).not.toHaveBeenCalled()
  })

  it('drops type and form', async () => {
    const button = await render({ type: 'submit', form: 'other' })
    expect(button.getAttribute('type')).toBe('button')
    expect(button.hasAttribute('form')).toBe(false)
  })

  it('renders a non-native element with role, tab stop and keys', async () => {
    const seen: unknown[] = []
    const onPressedChange = vi.fn()
    const el = await render({ seen, onPressedChange }, ToggleRenderFixture)
    expect(el.tagName).toBe('SPAN')
    expect(el.getAttribute('role')).toBe('button')
    expect(el.getAttribute('tabindex')).toBe('0')
    expect(el.getAttribute('aria-pressed')).toBe('false')
    expect(el.getAttribute('data-render-state')).toBe('false')
    expect(el.className).toBe('off')
    expect(el.getAttribute('data-custom')).toBe('yes')
    expect(el.style.color).toBe('red')
    expect(seen.at(-1)).toBe(el)
    press(el, 'keydown', { key: 'Enter' })
    await tick()
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(el.className).toBe('on')
    const space = press(el, 'keydown', { key: ' ' })
    expect(space.defaultPrevented).toBe(true)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    press(el, 'keyup', { key: ' ' })
    await tick()
    expect(onPressedChange).toHaveBeenCalledTimes(2)
    expect(seen).toContain('user-click')
  })

  it('marks a disabled non-native toggle aria-disabled with tabindex -1', async () => {
    const el = await render({ disabled: true }, ToggleRenderFixture)
    expect(el.getAttribute('aria-disabled')).toBe('true')
    expect(el.getAttribute('tabindex')).toBe('-1')
  })

  it('accepts React-cased listeners and native attributes', async () => {
    const onClick = vi.fn()
    const button = await render({ onClick, 'aria-label': 'Bold', id: 'b' })
    button.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(button.getAttribute('aria-label')).toBe('Bold')
    expect(button.id).toBe('b')
  })

  it('applies class and style functions of the state', async () => {
    const button = await render({
      class: (state: any) => (state.pressed ? 'on' : 'off'),
      style: (state: any) => ({ color: state.pressed ? 'blue' : 'red' }),
    })
    expect(button.className).toBe('off')
    expect(button.style.color).toBe('red')
    button.click()
    await tick()
    expect(button.className).toBe('on')
    expect(button.style.color).toBe('blue')
  })
})

describe('Toggle: in a group', () => {
  it('presses the toggle of the group value, one at a time', async () => {
    const onValueChange = vi.fn()
    await render({ defaultValue: ['one'], onValueChange }, ToggleGroupPartsFixture)
    expect(get('one').getAttribute('aria-pressed')).toBe('true')
    get('two').click()
    await tick()
    expect(onValueChange.mock.calls[0][0]).toEqual(['two'])
    expect(get('one').getAttribute('aria-pressed')).toBe('false')
    expect(get('two').getAttribute('aria-pressed')).toBe('true')
  })

  it('presses several with multiple', async () => {
    const onValueChange = vi.fn()
    await render({ multiple: true, defaultValue: ['one'], onValueChange }, ToggleGroupPartsFixture)
    get('two').click()
    await tick()
    expect(onValueChange.mock.calls[0][0]).toEqual(['one', 'two'])
    expect(get('one').getAttribute('aria-pressed')).toBe('true')
    expect(get('two').getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps the group value when the group cancels', async () => {
    await render(
      { onValueChange: (_: string[], d: { cancel(): void }) => d.cancel() },
      ToggleGroupPartsFixture,
    )
    get('one').click()
    await tick()
    expect(get('one').getAttribute('aria-pressed')).toBe('false')
  })

  it('disables a toggle by itself and every toggle from the group', async () => {
    await render({ disabledValue: 'two' }, ToggleGroupPartsFixture)
    expect(get('two').hasAttribute('disabled')).toBe(true)
    expect(get('one').hasAttribute('disabled')).toBe(false)
    expect(get('two').getAttribute('aria-disabled')).toBe('true')
    document.body.innerHTML = ''
    await render({ disabled: true }, ToggleGroupPartsFixture)
    expect(get('one').hasAttribute('disabled')).toBe(true)
    expect(get('one').hasAttribute('data-disabled')).toBe(true)
  })

  it('keeps one tab stop and moves it with the arrow keys past a disabled toggle', async () => {
    const user = userEvent.setup()
    await render({ disabledValue: 'two' }, ToggleGroupPartsFixture)
    expect(get('one').getAttribute('tabindex')).toBe('0')
    expect(get('two').getAttribute('tabindex')).toBe('-1')
    expect(get('three').getAttribute('tabindex')).toBe('-1')
    get('one').focus()
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('three'))
    await tick()
    expect(get('three').getAttribute('tabindex')).toBe('0')
    expect(get('one').getAttribute('tabindex')).toBe('-1')
  })

  it('presses once on Space and prevents the key up', async () => {
    const onValueChange = vi.fn()
    await render({ onValueChange }, ToggleGroupPartsFixture)
    const down = press(get('one'), 'keydown', { key: ' ' })
    expect(down.defaultPrevented).toBe(true)
    await tick()
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const up = press(get('one'), 'keyup', { key: ' ' })
    expect(up.defaultPrevented).toBe(true)
    expect(onValueChange).toHaveBeenCalledTimes(1)
  })

  it('renders through a render snippet that spreads the props', async () => {
    await render({ renderToggle: true }, ToggleGroupPartsFixture)
    expect(get('one').hasAttribute('data-rendered')).toBe(true)
    expect(get('one').getAttribute('aria-pressed')).toBe('false')
    get('one').click()
    await tick()
    expect(get('one').getAttribute('aria-pressed')).toBe('true')
  })

  it('logs upstream error for a toggle without a value in an initialized group', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await render({}, ToggleNoValueFixture)
    expect(error.mock.calls.flat().join(' ')).toContain('has no explicit `value` prop')
  })
})

describe('Toggle: in a toolbar', () => {
  it('roves focus across a button, a wrapped toggle and a group of toggles', async () => {
    const user = userEvent.setup()
    await render({}, ToggleToolbarFixture)
    expect(get('button').getAttribute('tabindex')).toBe('0')
    expect(get('wrapped-toggle').getAttribute('tabindex')).toBe('-1')
    expect(get('a').getAttribute('tabindex')).toBe('-1')
    get('button').focus()
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('wrapped-toggle'))
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('a'))
    await user.keyboard('[ArrowRight]')
    expect(document.activeElement).toBe(get('c'))
  })

  it('presses a wrapped toggle once on Space', async () => {
    await render({}, ToggleToolbarFixture)
    const toggle = get('wrapped-toggle')
    press(toggle, 'keydown', { key: ' ' })
    await tick()
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
    press(toggle, 'keyup', { key: ' ' })
    await tick()
    expect(toggle.getAttribute('aria-pressed')).toBe('true')
  })

  it('renders a Toolbar.Button as a toggle of a group', async () => {
    await render({}, ToggleToolbarGroupFixture)
    expect(get('one').getAttribute('aria-pressed')).toBe('false')
    get('two').click()
    await tick()
    expect(get('two').getAttribute('aria-pressed')).toBe('true')
    expect(get('one').getAttribute('aria-pressed')).toBe('false')
  })
})
