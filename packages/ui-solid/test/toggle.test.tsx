import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Toggle } from '../src/toggle'
import { ToggleGroup } from '../src/toggle-group'
import { Toolbar } from '../src/toolbar'

const mount = (ui: () => any) => {
  const result = render(ui)
  flush()
  return result.container
}
const settle = async () => {
  await new Promise((resolve) => setTimeout(resolve, 0))
  flush()
}

const key = (element: Element, type: 'keydown' | 'keyup', name: string) => {
  const event = new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true })
  element.dispatchEvent(event)
  flush()
  return event
}
const click = (element: Element) => {
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  flush()
}
const buttons = (container: Element) => [...container.querySelectorAll('button')]
const pressed = (container: Element) =>
  buttons(container).map((b) => b.getAttribute('aria-pressed'))

describe('Toggle: the idioms of the Toggle before the primitive', () => {
  it('renders a native button with aria-pressed and its tab stop', () => {
    const element = mount(() => <Toggle>Bold</Toggle>).firstElementChild as HTMLElement
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.getAttribute('aria-pressed')).toBe('false')
    expect(element.hasAttribute('data-pressed')).toBe(false)
    expect(element.textContent).toBe('Bold')
  })

  it('toggles uncontrolled from `defaultPressed`', () => {
    const element = mount(() => <Toggle defaultPressed />).firstElementChild as HTMLElement
    expect(element.getAttribute('aria-pressed')).toBe('true')
    expect(element.hasAttribute('data-pressed')).toBe(true)
    click(element)
    expect(element.getAttribute('aria-pressed')).toBe('false')
    expect(element.hasAttribute('data-pressed')).toBe(false)
  })

  it('follows a controlled `pressed` signal and reports the change with its details', () => {
    const onPressedChange = vi.fn()
    const [pressedSignal, setPressed] = createSignal(false)
    const element = mount(() => (
      <Toggle pressed={pressedSignal()} onPressedChange={onPressedChange} />
    )).firstElementChild as HTMLElement
    click(element)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    const [value, details] = onPressedChange.mock.calls[0]
    expect(value).toBe(true)
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(MouseEvent)
    expect(typeof details.cancel).toBe('function')
    expect(element.getAttribute('aria-pressed')).toBe('false')
    setPressed(true)
    flush()
    expect(element.getAttribute('aria-pressed')).toBe('true')
  })

  it('keeps its state when `onPressedChange` cancels', () => {
    const element = mount(() => <Toggle onPressedChange={(_, details) => details.cancel()} />)
      .firstElementChild as HTMLElement
    click(element)
    expect(element.getAttribute('aria-pressed')).toBe('false')
  })

  it('ignores presses while disabled', () => {
    const onPressedChange = vi.fn()
    const onClick = vi.fn()
    const element = mount(() => (
      <Toggle disabled onPressedChange={onPressedChange} onClick={onClick} />
    )).firstElementChild as HTMLElement
    expect(element.hasAttribute('disabled')).toBe(true)
    expect(element.hasAttribute('data-disabled')).toBe(true)
    click(element)
    expect(onPressedChange).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
  })

  it('drops the `type` and `form` props', () => {
    const element = mount(() => <Toggle {...({ type: 'submit', form: 'f' } as object)} />)
      .firstElementChild as HTMLElement
    expect(element.getAttribute('type')).toBe('button')
    expect(element.hasAttribute('form')).toBe(false)
  })

  it('renders a non-native element with `nativeButton={false}` and `render`', () => {
    const onPressedChange = vi.fn()
    const element = mount(() => (
      <Toggle
        nativeButton={false}
        render={(props) => <span {...props} />}
        onPressedChange={onPressedChange}
      />
    )).firstElementChild as HTMLElement
    expect(element.tagName).toBe('SPAN')
    expect(element.getAttribute('role')).toBe('button')
    expect(element.getAttribute('tabindex')).toBe('0')
    key(element, 'keydown', 'Enter')
    expect(onPressedChange).toHaveBeenLastCalledWith(true, expect.anything())
    key(element, 'keydown', ' ')
    key(element, 'keyup', ' ')
    expect(onPressedChange).toHaveBeenLastCalledWith(false, expect.anything())
    expect(onPressedChange).toHaveBeenCalledTimes(2)
  })

  it('marks a disabled non-native toggle with aria-disabled and no tab stop', () => {
    const element = mount(() => (
      <Toggle nativeButton={false} render={(props) => <span {...props} />} disabled />
    )).firstElementChild as HTMLElement
    expect(element.getAttribute('aria-disabled')).toBe('true')
    expect(element.getAttribute('tabindex')).toBe('-1')
  })

  it('gives `render`, `className` and `style` functions the state', () => {
    const element = mount(() => (
      <Toggle
        defaultPressed
        className={(state) => (state.pressed ? 'on' : 'off')}
        style={(state) => ({ opacity: state.disabled ? '0.5' : '1' })}
        render={(props, state) => <button {...props} data-state={String(state.pressed)} />}
      />
    )).firstElementChild as HTMLElement
    expect(element.className).toBe('on')
    expect(element.style.opacity).toBe('1')
    expect(element.getAttribute('data-state')).toBe('true')
    click(element)
    expect(element.className).toBe('off')
    expect(element.getAttribute('data-state')).toBe('false')
  })

  it('takes a class string, a style object, data and aria attributes and children', () => {
    const element = mount(() => (
      <Toggle class="a b" style={{ color: 'red' }} data-x="1" aria-label="Bold" title="t">
        <i>B</i>
      </Toggle>
    )).firstElementChild as HTMLElement
    expect(element.className).toBe('a b')
    expect(element.style.color).toBe('red')
    expect(element.getAttribute('data-x')).toBe('1')
    expect(element.getAttribute('aria-label')).toBe('Bold')
    expect(element.getAttribute('title')).toBe('t')
    expect(element.querySelector('i')?.textContent).toBe('B')
  })

  it('sets callback, object-style and array refs', () => {
    const callback = vi.fn()
    const second = vi.fn()
    mount(() => (
      <div>
        <Toggle ref={callback} />
        <Toggle ref={[second]} />
      </div>
    ))
    expect(callback).toHaveBeenCalledWith(expect.any(HTMLButtonElement))
    expect(second).toHaveBeenCalledWith(expect.any(HTMLButtonElement))
  })

  it('calls native button handlers and follows a disabled signal', () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const [disabled, setDisabled] = createSignal(false)
    const element = mount(() => (
      <Toggle disabled={disabled()} onClick={onClick} onKeyDown={onKeyDown} />
    )).firstElementChild as HTMLElement
    click(element)
    key(element, 'keydown', 'a')
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    setDisabled(true)
    flush()
    expect(element.hasAttribute('disabled')).toBe(true)
    click(element)
    expect(onClick).toHaveBeenCalledTimes(1)
  })
})

describe('Toggle in a ToggleGroup', () => {
  it('reads its pressed state from the group, single', () => {
    const onValueChange = vi.fn()
    const container = mount(() => (
      <ToggleGroup defaultValue={['a']} onValueChange={onValueChange}>
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>
    ))
    expect(pressed(container)).toEqual(['true', 'false'])
    click(buttons(container)[1])
    expect(pressed(container)).toEqual(['false', 'true'])
    expect(onValueChange).toHaveBeenLastCalledWith(['b'], expect.anything())
    click(buttons(container)[1])
    expect(pressed(container)).toEqual(['false', 'false'])
  })

  it('reads its pressed state from the group, multiple', () => {
    const container = mount(() => (
      <ToggleGroup multiple defaultValue={['a']}>
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>
    ))
    click(buttons(container)[1])
    expect(pressed(container)).toEqual(['true', 'true'])
  })

  it('follows a controlled group value', () => {
    const [value, setValue] = createSignal(['a'])
    const container = mount(() => (
      <ToggleGroup value={value()}>
        <Toggle value="a" />
        <Toggle value="b" />
      </ToggleGroup>
    ))
    click(buttons(container)[1])
    expect(pressed(container)).toEqual(['true', 'false'])
    setValue(['b'])
    flush()
    expect(pressed(container)).toEqual(['false', 'true'])
  })

  it('shares the details: canceling in `onPressedChange` vetoes the group change', () => {
    const onValueChange = vi.fn()
    const onPressedChange = vi.fn((_: boolean, details: Toggle.ChangeEventDetails) =>
      details.cancel(),
    )
    const container = mount(() => (
      <ToggleGroup onValueChange={onValueChange}>
        <Toggle value="a" onPressedChange={onPressedChange} />
      </ToggleGroup>
    ))
    click(buttons(container)[0])
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(onValueChange).not.toHaveBeenCalled()
    expect(pressed(container)).toEqual(['false'])
  })

  it('passes the same details to the group', () => {
    let toggleDetails: unknown
    let groupDetails: unknown
    const container = mount(() => (
      <ToggleGroup onValueChange={(_, details) => (groupDetails = details)}>
        <Toggle value="a" onPressedChange={(_, details) => (toggleDetails = details)} />
      </ToggleGroup>
    ))
    click(buttons(container)[0])
    expect(groupDetails).toBeDefined()
    expect(groupDetails).toBe(toggleDetails)
  })

  it('is disabled by the group', () => {
    const onValueChange = vi.fn()
    const container = mount(() => (
      <ToggleGroup disabled onValueChange={onValueChange}>
        <Toggle value="a" />
      </ToggleGroup>
    ))
    const [button] = buttons(container)
    expect(button.hasAttribute('disabled')).toBe(true)
    expect(button.hasAttribute('data-disabled')).toBe(true)
    expect(button.getAttribute('aria-disabled')).toBe('true')
    click(button)
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('keeps one tab stop and moves it with focus', async () => {
    const container = mount(() => (
      <ToggleGroup>
        <Toggle value="a" />
        <Toggle value="b" disabled />
        <Toggle value="c" />
      </ToggleGroup>
    ))
    await settle()
    const [a, b, c] = buttons(container)
    expect([a, b, c].map((x) => x.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    expect(a.getAttribute('aria-disabled')).toBe('false')
    c.focus()
    flush()
    expect(c.getAttribute('tabindex')).toBe('0')
    expect(a.getAttribute('tabindex')).toBe('-1')
    expect(b.getAttribute('tabindex')).toBe('-1')
  })

  it('runs the author handlers before the composite ones', () => {
    const onFocus = vi.fn((event: FocusEvent) => event)
    const container = mount(() => (
      <ToggleGroup>
        <Toggle value="a" onFocusIn={onFocus} />
        <Toggle value="b" />
      </ToggleGroup>
    ))
    const [a] = buttons(container)
    a.focus()
    expect(onFocus).toHaveBeenCalledTimes(1)
  })

  it('toggles on Space key down, once', () => {
    const onPressedChange = vi.fn()
    const container = mount(() => (
      <ToggleGroup>
        <Toggle value="a" onPressedChange={onPressedChange} />
      </ToggleGroup>
    ))
    const [a] = buttons(container)
    a.focus()
    const down = key(a, 'keydown', ' ')
    expect(down.defaultPrevented).toBe(true)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    const up = key(a, 'keyup', ' ')
    expect(up.defaultPrevented).toBe(true)
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(pressed(container)).toEqual(['true'])
  })

  it('takes a generated value when it has none', () => {
    const onValueChange = vi.fn()
    const container = mount(() => (
      <ToggleGroup onValueChange={onValueChange}>
        <Toggle />
      </ToggleGroup>
    ))
    click(buttons(container)[0])
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [[value]] = onValueChange.mock.calls
    expect(value).toHaveLength(1)
    expect(typeof value[0]).toBe('string')
    expect(pressed(container)).toEqual(['true'])
  })

  it('warns when the group has a value and the toggle none', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    mount(() => (
      <ToggleGroup defaultValue={['a']}>
        <Toggle />
      </ToggleGroup>
    ))
    expect(error.mock.calls.flat().join(' ')).toContain('has no explicit `value` prop')
    error.mockRestore()
  })
})

describe('Toggle in a Toolbar', () => {
  it('keeps one tab stop across a ToggleGroup and the toolbar buttons', async () => {
    const container = mount(() => (
      <Toolbar.Root>
        <Toolbar.Button>x</Toolbar.Button>
        <ToggleGroup>
          <Toolbar.Button render={(props) => <Toggle {...props} value="a" />} />
          <Toggle value="b" />
        </ToggleGroup>
      </Toolbar.Root>
    ))
    await settle()
    const [x, a, b] = buttons(container)
    expect([x, a, b].map((el) => el.getAttribute('tabindex'))).toEqual(['0', '-1', '-1'])
    b.focus()
    flush()
    expect([x, a, b].map((el) => el.getAttribute('tabindex'))).toEqual(['-1', '-1', '0'])
  })

  it('toggles once on Space through a Toolbar.Button', () => {
    const onPressedChange = vi.fn()
    const container = mount(() => (
      <Toolbar.Root>
        <Toolbar.Button
          render={(props) => <Toggle {...props} onPressedChange={onPressedChange} />}
        />
      </Toolbar.Root>
    ))
    const [a] = buttons(container)
    a.focus()
    key(a, 'keydown', ' ')
    key(a, 'keyup', ' ')
    expect(onPressedChange).toHaveBeenCalledTimes(1)
    expect(a.getAttribute('aria-pressed')).toBe('true')
  })

  it('calls a function child with the state', () => {
    const container = mount(() => (
      <Toggle defaultPressed>{(state) => `pressed:${state.pressed}`}</Toggle>
    ))
    expect(container.querySelector('button')!.textContent).toBe('pressed:true')
  })
})
