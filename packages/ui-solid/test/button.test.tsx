import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Button } from '../src/button'

const mount = (ui: () => any) => {
  const result = render(ui)
  flush()
  return result.container.firstElementChild as HTMLElement
}

const className = (state: Button.State) => (state.disabled ? 'off' : 'on')
const style = (state: Button.State) => ({ opacity: state.disabled ? '0.5' : '1' })

const key = (element: HTMLElement, type: 'keydown' | 'keyup', name: string) => {
  const event = new KeyboardEvent(type, { key: name, bubbles: true, cancelable: true })
  element.dispatchEvent(event)
  return event
}

describe('Button: the idioms of the Button before the primitive', () => {
  it('renders a native button with type="button"', () => {
    const element = mount(() => <Button>Go</Button>)
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.textContent).toBe('Go')
    expect(element.hasAttribute('data-disabled')).toBe(false)
    expect(element.hasAttribute('disabled')).toBe(false)
  })

  it('renders role="button" and type="button" for nativeButton={false}', () => {
    const element = mount(() => <Button nativeButton={false}>Go</Button>)
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('role')).toBe('button')
    expect(element.getAttribute('type')).toBe('button')
  })

  it('keeps an author type', () => {
    const element = mount(() => <Button type="submit">Go</Button>)
    expect(element.getAttribute('type')).toBe('submit')
    const other = mount(() => <Button nativeButton={false} type="reset" />)
    expect(other.getAttribute('type')).toBe('reset')
  })

  it('disables a native button and follows the prop', () => {
    const [disabled, setDisabled] = createSignal(true)
    const element = mount(() => <Button disabled={disabled()}>Go</Button>)
    expect(element.hasAttribute('disabled')).toBe(true)
    expect(element.hasAttribute('data-disabled')).toBe(true)
    setDisabled(false)
    flush()
    expect(element.hasAttribute('disabled')).toBe(false)
    expect(element.hasAttribute('data-disabled')).toBe(false)
  })

  it('uses aria-disabled and tabindex -1 for a disabled non-native button', () => {
    const element = mount(() => (
      <Button nativeButton={false} disabled>
        Go
      </Button>
    ))
    expect(element.getAttribute('aria-disabled')).toBe('true')
    expect(element.getAttribute('tabindex')).toBe('-1')
    expect(element.hasAttribute('disabled')).toBe(false)
  })

  it('keeps a focusableWhenDisabled button in the tab order with aria-disabled', () => {
    const element = mount(() => (
      <Button disabled focusableWhenDisabled>
        Go
      </Button>
    ))
    expect(element.hasAttribute('disabled')).toBe(false)
    expect(element.getAttribute('aria-disabled')).toBe('true')
    expect(element.getAttribute('tabindex')).not.toBe('-1')
    expect(element.hasAttribute('data-disabled')).toBe(true)
  })

  it('calls handlers when enabled and not when disabled', () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const onPointerDown = vi.fn()
    const onMouseDown = vi.fn()
    const [disabled, setDisabled] = createSignal(false)
    const element = mount(() => (
      <Button
        disabled={disabled()}
        focusableWhenDisabled
        onClick={onClick}
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onMouseDown={onMouseDown}
      />
    ))
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    key(element, 'keydown', 'a')
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onMouseDown).toHaveBeenCalledTimes(1)
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
    setDisabled(true)
    flush()
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }))
    element.dispatchEvent(new Event('pointerdown', { bubbles: true }))
    key(element, 'keydown', 'a')
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onMouseDown).toHaveBeenCalledTimes(1)
    expect(onPointerDown).toHaveBeenCalledTimes(1)
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })

  it('does not call handlers of a disabled non-native button', () => {
    const onClick = vi.fn()
    const onKeyDown = vi.fn()
    const element = mount(() => (
      <Button nativeButton={false} disabled onClick={onClick} onKeyDown={onKeyDown} />
    ))
    element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    key(element, 'keydown', 'Enter')
    expect(onClick).not.toHaveBeenCalled()
    expect(onKeyDown).not.toHaveBeenCalled()
  })

  it('still calls handlers outside the press set on a disabled button', () => {
    const onPointerUp = vi.fn()
    const element = mount(() => <Button disabled focusableWhenDisabled onPointerUp={onPointerUp} />)
    element.dispatchEvent(new Event('pointerup', { bubbles: true }))
    expect(onPointerUp).toHaveBeenCalledTimes(1)
  })

  it('activates a non-native button with Enter on key down and Space on key up', () => {
    const onClick = vi.fn()
    const element = mount(() => (
      <Button
        nativeButton={false}
        onClick={onClick}
        render={(props) => <span {...props}>Go</span>}
      />
    ))
    key(element, 'keydown', 'Enter')
    expect(onClick).toHaveBeenCalledTimes(1)
    const down = key(element, 'keydown', ' ')
    expect(down.defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(1)
    key(element, 'keyup', ' ')
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('does not activate a disabled non-native button by key', () => {
    const onClick = vi.fn()
    const element = mount(() => (
      <Button
        nativeButton={false}
        disabled
        onClick={onClick}
        render={(props) => <span {...props}>Go</span>}
      />
    ))
    key(element, 'keydown', 'Enter')
    key(element, 'keyup', ' ')
    expect(onClick).not.toHaveBeenCalled()
  })

  it('prevents every key but Tab on a focusableWhenDisabled button', () => {
    const element = mount(() => (
      <Button disabled focusableWhenDisabled>
        Go
      </Button>
    ))
    expect(key(element, 'keydown', 'Enter').defaultPrevented).toBe(true)
    expect(key(element, 'keydown', 'Tab').defaultPrevented).toBe(false)
  })

  it('sends no click when a key handler prevents the default', () => {
    const onClick = vi.fn()
    const element = mount(() => (
      <Button
        nativeButton={false}
        onClick={onClick}
        onKeyDown={(event) => event.preventDefault()}
        render={(props) => <span {...props}>Go</span>}
      />
    ))
    key(element, 'keydown', 'Enter')
    expect(onClick).not.toHaveBeenCalled()
  })

  it('submits a form with type="submit" and not while disabled', () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const [disabled, setDisabled] = createSignal(false)
    const { container } = render(() => (
      <form onSubmit={onSubmit}>
        <Button type="submit" disabled={disabled()}>
          Send
        </Button>
      </form>
    ))
    flush()
    const button = container.querySelector('button')!
    button.click()
    expect(onSubmit).toHaveBeenCalledTimes(1)
    setDisabled(true)
    flush()
    button.click()
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it('does not submit a form for the default type', () => {
    const onSubmit = vi.fn((event: Event) => event.preventDefault())
    const { container } = render(() => (
      <form onSubmit={onSubmit}>
        <Button>Go</Button>
        <Button nativeButton={false}>Go</Button>
      </form>
    ))
    flush()
    for (const button of container.querySelectorAll('button')) (button as HTMLElement).click()
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('keeps the author tabindex, role and aria-disabled', () => {
    const element = mount(() => (
      <Button nativeButton={false} tabindex={3} role="switch" aria-disabled="false" />
    ))
    expect(element.getAttribute('tabindex')).toBe('3')
    expect(element.getAttribute('role')).toBe('switch')
    expect(element.getAttribute('aria-disabled')).toBe('false')
  })

  it('takes class and style as strings, objects and functions of the state', () => {
    const [disabled, setDisabled] = createSignal(false)
    const element = mount(() => (
      <Button disabled={disabled()} className={className} style={style} class="base" />
    ))
    expect(element.className).toBe('base on')
    expect(element.style.opacity).toBe('1')
    setDisabled(true)
    flush()
    expect(element.className).toBe('base off')
    expect(element.style.opacity).toBe('0.5')
    const plain = mount(() => <Button class="c" style={{ 'background-color': 'red' }} />)
    expect(plain.className).toBe('c')
    expect(plain.style.backgroundColor).toBe('red')
  })

  it('gives the element to an object, a callback and an array of refs', () => {
    const object: { current: HTMLElement | null } = { current: null }
    const callback = vi.fn()
    const element = mount(() => <Button ref={[(el: HTMLElement) => callback(el)]} />)
    expect(callback).toHaveBeenCalledWith(element)
    const other = mount(() => <Button ref={object as never} />)
    expect(object.current).toBe(other)
  })

  it('passes id, data and aria attributes through', () => {
    const element = mount(() => <Button id="b" data-x="1" aria-label="Go" title="t" />)
    expect(element.id).toBe('b')
    expect(element.getAttribute('data-x')).toBe('1')
    expect(element.getAttribute('aria-label')).toBe('Go')
    expect(element.title).toBe('t')
  })

  it('renders through a render function with props and state', () => {
    const element = mount(() => (
      <Button
        nativeButton={false}
        disabled
        render={(props, state) => (
          <span {...props} data-state={String(state.disabled)}>
            custom
          </span>
        )}
      />
    ))
    expect(element.tagName).toBe('SPAN')
    expect(element.getAttribute('role')).toBe('button')
    expect(element.hasAttribute('type')).toBe(false)
    expect(element.getAttribute('aria-disabled')).toBe('true')
    expect(element.getAttribute('data-state')).toBe('true')
  })

  it('calls a function child with the state', () => {
    const element = mount(() => <Button disabled>{(state) => `disabled:${state.disabled}`}</Button>)
    expect(element.textContent).toBe('disabled:true')
  })
})
