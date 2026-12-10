import * as React from 'react'
import { act } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

async function render(element: React.ReactElement) {
  const container = document.createElement('div')
  document.body.append(container)
  const root = createRoot(container)
  await act(async () => root.render(element))
  cleanups.push(() => {
    act(() => root.unmount())
    container.remove()
  })
  return {
    container,
    element: container.firstElementChild as HTMLElement,
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

const fire = (element: Element, event: Event) => act(async () => void element.dispatchEvent(event))
const click = (element: Element) =>
  fire(element, new MouseEvent('click', { bubbles: true, cancelable: true }))
const key = (type: string, k: string) =>
  new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true })
const buttons = (container: Element) => [...container.querySelectorAll('button')]
const pressed = (container: Element) =>
  buttons(container).map((b) => b.getAttribute('aria-pressed'))

describe('Toggle: the idioms of the Toggle before the primitive', () => {
  it('renders a native button with aria-pressed and its tab stop', async () => {
    const { element } = await render(<Toggle>Bold</Toggle>)
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.getAttribute('tabindex')).toBe('0')
    expect(element.getAttribute('aria-pressed')).toBe('false')
    expect(element.hasAttribute('data-pressed')).toBe(false)
    expect(element.textContent).toBe('Bold')
  })

  it('toggles uncontrolled from `defaultPressed`', async () => {
    const { element } = await render(<Toggle defaultPressed />)
    expect(element.getAttribute('aria-pressed')).toBe('true')
    expect(element.hasAttribute('data-pressed')).toBe(true)
    await click(element)
    expect(element.getAttribute('aria-pressed')).toBe('false')
    expect(element.hasAttribute('data-pressed')).toBe(false)
  })

  it('follows a controlled `pressed` and reports the change with its details', async () => {
    const onPressedChange = vi.fn()
    const { element, rerender } = await render(
      <Toggle pressed={false} onPressedChange={onPressedChange} />,
    )
    await click(element)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    const [value, details] = onPressedChange.mock.calls[0]
    expect(value).toBe(true)
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(MouseEvent)
    expect(typeof details.cancel).toBe('function')
    expect(element.getAttribute('aria-pressed')).toBe('false')
    await rerender(<Toggle pressed onPressedChange={onPressedChange} />)
    expect(element.getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps its state when `onPressedChange` cancels', async () => {
    const { element } = await render(<Toggle onPressedChange={(_, details) => details.cancel()} />)
    await click(element)
    expect(element.getAttribute('aria-pressed')).toBe('false')
  })

  it('ignores presses while disabled', async () => {
    const onPressedChange = vi.fn()
    const onClick = vi.fn()
    const { element } = await render(
      <Toggle disabled onPressedChange={onPressedChange} onClick={onClick} />,
    )
    expect(element.hasAttribute('disabled')).toBe(true)
    expect(element.hasAttribute('data-disabled')).toBe(true)
    await click(element)
    expect(onPressedChange).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('drops the `type` and `form` props', async () => {
    const { element } = await render(<Toggle {...({ type: 'submit', form: 'f' } as object)} />)
    expect(element.getAttribute('type')).toBe('button')
    expect(element.hasAttribute('form')).toBe(false)
  })

  it('renders a non-native element with `nativeButton={false}` and `render`', async () => {
    const onPressedChange = vi.fn()
    const { element } = await render(
      <Toggle nativeButton={false} render={<span />} onPressedChange={onPressedChange} />,
    )
    expect(element.tagName).toBe('SPAN')
    expect(element.getAttribute('role')).toBe('button')
    expect(element.getAttribute('tabindex')).toBe('0')
    await act(async () => element.focus())
    await fire(element, key('keydown', 'Enter'))
    expect(onPressedChange).toHaveBeenLastCalledWith(true, expect.anything())
    await fire(element, key('keydown', ' '))
    await fire(element, key('keyup', ' '))
    expect(onPressedChange).toHaveBeenLastCalledWith(false, expect.anything())
    expect(onPressedChange).toHaveBeenCalledTimes(2)
  })

  it('marks a disabled non-native toggle with aria-disabled and no tab stop', async () => {
    const { element } = await render(<Toggle nativeButton={false} render={<span />} disabled />)
    expect(element.getAttribute('aria-disabled')).toBe('true')
    expect(element.getAttribute('tabindex')).toBe('-1')
  })

  it('gives `render`, `className` and `style` functions the state', async () => {
    const { element } = await render(
      <Toggle
        defaultPressed
        className={(state) => (state.pressed ? 'on' : 'off')}
        style={(state) => ({ opacity: state.disabled ? 0.5 : 1 })}
        render={(props, state) => <button {...props} data-state={String(state.pressed)} />}
      />,
    )
    expect(element.className).toBe('on')
    expect(element.style.opacity).toBe('1')
    expect(element.getAttribute('data-state')).toBe('true')
    await click(element)
    expect(element.className).toBe('off')
    expect(element.getAttribute('data-state')).toBe('false')
  })

  it('sets object and callback refs', async () => {
    const object = React.createRef<HTMLButtonElement>()
    const callback = vi.fn()
    await render(
      <div>
        <Toggle ref={object} />
        <Toggle ref={callback} />
      </div>,
    )
    expect(object.current?.tagName).toBe('BUTTON')
    expect(callback).toHaveBeenCalledWith(expect.any(HTMLButtonElement))
  })

  it('renders on the server and hydrates with no warning', async () => {
    const element = (
      <ToggleGroup defaultValue={['b']}>
        <Toggle value="a" />
        <Toggle value="b" disabled />
      </ToggleGroup>
    )
    const html = renderToString(element)
    expect(html).toContain('aria-pressed="true"')
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(error).not.toHaveBeenCalled()
    error.mockRestore()
    act(() => root!.unmount())
    container.remove()
  })
})

describe('Toggle in a ToggleGroup', () => {
  it('reads its pressed state from the group, single', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(
      <ToggleGroup defaultValue={['a']} onValueChange={onValueChange}>
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>,
    )
    expect(pressed(container)).toEqual(['true', 'false'])
    await click(buttons(container)[1])
    expect(pressed(container)).toEqual(['false', 'true'])
    expect(onValueChange).toHaveBeenLastCalledWith(['b'], expect.anything())
    await click(buttons(container)[1])
    expect(pressed(container)).toEqual(['false', 'false'])
  })

  it('reads its pressed state from the group, multiple', async () => {
    const { container } = await render(
      <ToggleGroup multiple defaultValue={['a']}>
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>,
    )
    await click(buttons(container)[1])
    expect(pressed(container)).toEqual(['true', 'true'])
  })

  it('follows a controlled group value', async () => {
    const { container, rerender } = await render(
      <ToggleGroup value={['a']}>
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>,
    )
    await click(buttons(container)[1])
    expect(pressed(container)).toEqual(['true', 'false'])
    await rerender(
      <ToggleGroup value={['b']}>
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>,
    )
    expect(pressed(container)).toEqual(['false', 'true'])
  })

  it('shares the details: canceling in `onPressedChange` vetoes the group change', async () => {
    const onValueChange = vi.fn()
    const onPressedChange = vi.fn((_: boolean, details: Toggle.ChangeEventDetails) =>
      details.cancel(),
    )
    const { container } = await render(
      <ToggleGroup onValueChange={onValueChange}>
        <Toggle value="a" onPressedChange={onPressedChange} />
      </ToggleGroup>,
    )
    await click(buttons(container)[0])
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(pressed(container)).toEqual(['false'])
  })

  it('passes the same details to the group', async () => {
    let toggleDetails: unknown
    let groupDetails: unknown
    const { container } = await render(
      <ToggleGroup onValueChange={(_, details) => (groupDetails = details)}>
        <Toggle value="a" onPressedChange={(_, details) => (toggleDetails = details)} />
      </ToggleGroup>,
    )
    await click(buttons(container)[0])
    expect(groupDetails).toBe(toggleDetails)
  })

  it('is disabled by the group', async () => {
    const onValueChange = vi.fn()
    const { container } = await render(
      <ToggleGroup disabled onValueChange={onValueChange}>
        <Toggle value="a" />
      </ToggleGroup>,
    )
    const [button] = buttons(container)
    expect(button.hasAttribute('disabled')).toBe(true)
    expect(button.hasAttribute('data-disabled')).toBe(true)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    await click(button)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps one tab stop and moves it with the arrow keys', async () => {
    const { container } = await render(
      <ToggleGroup>
        <Toggle value="a" />
        <Toggle value="b" disabled />
        <Toggle value="c" />
      </ToggleGroup>,
    )
    const [a, b, c] = buttons(container)
    expect([a, b, c].map((x) => x.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    expect(a.getAttribute('aria-disabled')).toBe('false')
    await act(async () => a.focus())
    await fire(a, key('keydown', 'ArrowRight'))
    expect(document.activeElement).toBe(c)
    expect(c.getAttribute('tabindex')).toBe('0')
    expect(a.getAttribute('tabindex')).toBe('-1')
    expect(b.getAttribute('tabindex')).toBe('-1')
  })

  it('toggles on Space key down, once', async () => {
    const onPressedChange = vi.fn()
    const { container } = await render(
      <ToggleGroup>
        <Toggle value="a" onPressedChange={onPressedChange} />
      </ToggleGroup>,
    )
    const [a] = buttons(container)
    await act(async () => a.focus())
    const down = key('keydown', ' ')
    await fire(a, down)
    expect(down.defaultPrevented).toBe(true)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    const up = key('keyup', ' ')
    await fire(a, up)
    expect(up.defaultPrevented).toBe(true)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(pressed(container)).toEqual(['true'])
  })

  it('takes a generated value when it has none', async () => {
    const onValueChange = vi.fn()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = await render(
      <ToggleGroup onValueChange={onValueChange}>
        <Toggle />
      </ToggleGroup>,
    )
    error.mockRestore()
    await click(buttons(container)[0])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [[value]] = onValueChange.mock.calls
    expect(value).toHaveLength(1)
    expect(typeof value[0]).toBe('string')
    expect(pressed(container)).toEqual(['true'])
  })

  it('warns when the group has a value and the toggle none', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    await render(
      <ToggleGroup defaultValue={['a']}>
        <Toggle />
      </ToggleGroup>,
    )
    expect(error.mock.calls.flat().join(' ')).toContain('has no explicit `value` prop')
    error.mockRestore()
  })
})

describe('Toggle in a Toolbar', () => {
  it('roves focus across a ToggleGroup and the toolbar buttons', async () => {
    const { container } = await render(
      <Toolbar.Root>
        <Toolbar.Button>x</Toolbar.Button>
        <ToggleGroup>
          <Toolbar.Button render={<Toggle value="a" />} />
          <Toggle value="b" />
        </ToggleGroup>
      </Toolbar.Root>,
    )
    const [x, a, b] = buttons(container)
    expect([x, a, b].map((el) => el.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    await act(async () => x.focus())
    await fire(x, key('keydown', 'ArrowRight'))
    expect(document.activeElement).toBe(a)
    await fire(a, key('keydown', 'ArrowRight'))
    expect(document.activeElement).toBe(b)
    expect(b.getAttribute('tabindex')).toBe('0')
  })

  it('toggles once on Space through a Toolbar.Button', async () => {
    const onPressedChange = vi.fn()
    const { container } = await render(
      <Toolbar.Root>
        <Toolbar.Button render={<Toggle onPressedChange={onPressedChange} />} />
      </Toolbar.Root>,
    )
    const [a] = buttons(container)
    await act(async () => a.focus())
    await fire(a, key('keydown', ' '))
    await fire(a, key('keyup', ' '))
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(a.getAttribute('aria-pressed')).toBe('true')
  })
})
