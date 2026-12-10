import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Button } from '../src/button'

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
const key = (type: string, k: string) =>
  new KeyboardEvent(type, { key: k, bubbles: true, cancelable: true })

const style = (state: Button.State) => ({ opacity: state.disabled ? 0.5 : 1 })

const HANDLERS = ['onClick', 'onKeyDown', 'onKeyUp', 'onMouseDown', 'onPointerDown'] as const

async function press(props: Record<string, unknown>) {
  const seen: string[] = []
  const handlers: Record<string, unknown> = {}
  for (const name of [...HANDLERS, 'onClickCapture', 'onPointerUp', 'onFocus']) {
    handlers[name] = () => seen.push(name)
  }
  const { element } = await render(<Button {...props} {...handlers} />)
  await fire(element, new MouseEvent('pointerdown', { bubbles: true, cancelable: true }))
  await fire(element, new MouseEvent('mousedown', { bubbles: true }))
  await fire(element, new MouseEvent('pointerup', { bubbles: true }))
  await fire(element, new MouseEvent('click', { bubbles: true, cancelable: true }))
  await act(async () => element.focus())
  await fire(element, key('keydown', 'Enter'))
  await fire(element, key('keydown', ' '))
  await fire(element, key('keyup', ' '))
  return seen
}

describe('Button: the idioms of the Button before the primitive', () => {
  it('renders a native button with its type, its tab stop and its children', async () => {
    const { element } = await render(<Button>Save</Button>)
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.getAttribute('tabindex')).toBe('0')
    expect(element.hasAttribute('data-disabled')).toBe(false)
    expect(element.textContent).toBe('Save')
  })

  it('follows `disabled` and `focusableWhenDisabled` as they change', async () => {
    const { element, rerender } = await render(<Button />)
    expect(element.hasAttribute('disabled')).toBe(false)
    await rerender(<Button disabled />)
    expect(element.hasAttribute('disabled')).toBe(true)
    expect(element.hasAttribute('data-disabled')).toBe(true)
    await rerender(<Button disabled focusableWhenDisabled />)
    expect(element.hasAttribute('disabled')).toBe(false)
    expect(element.getAttribute('aria-disabled')).toBe('true')
    await rerender(<Button focusableWhenDisabled />)
    expect(element.getAttribute('aria-disabled')).toBe('false')
    expect(element.hasAttribute('data-disabled')).toBe(false)
  })

  it('calls every handler of an enabled button, in order', async () => {
    expect(await press({})).toEqual([
      'onPointerDown',
      'onMouseDown',
      'onPointerUp',
      'onClickCapture',
      'onClick',
      'onFocus',
      'onKeyDown',
      'onKeyDown',
      'onKeyUp',
    ])
  })

  it.each([
    { name: 'native', props: { disabled: true, focusableWhenDisabled: true } },
    {
      name: 'non-native',
      props: { disabled: true, nativeButton: false, render: <span /> },
    },
  ])("calls none of the author's press handlers of a disabled $name button", async ({ props }) => {
    expect(await press(props)).toEqual(['onPointerUp', 'onClickCapture', 'onFocus'])
  })

  it('prevents the default of a disabled press and pointer down', async () => {
    const { element } = await render(<Button disabled focusableWhenDisabled />)
    const click = new MouseEvent('click', { bubbles: true, cancelable: true })
    const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true })
    await fire(element, click)
    await fire(element, down)
    expect(click.defaultPrevented).toBe(true)
    expect(down.defaultPrevented).toBe(true)
  })

  it('keeps every key but Tab of a focusable disabled button', async () => {
    const { element } = await render(<Button disabled focusableWhenDisabled />)
    const enter = key('keydown', 'Enter')
    const tab = key('keydown', 'Tab')
    await fire(element, enter)
    await fire(element, tab)
    expect(enter.defaultPrevented).toBe(true)
    expect(tab.defaultPrevented).toBe(false)
  })

  it('activates a non-native button with Enter on key down and Space on key up', async () => {
    const onClick = vi.fn()
    const { element } = await render(
      <Button nativeButton={false} render={<div />} onClick={onClick} />,
    )
    expect(element.getAttribute('role')).toBe('button')
    const space = key('keydown', ' ')
    await fire(element, key('keydown', 'Enter'))
    expect(onClick).toHaveBeenCalledTimes(1)
    await fire(element, space)
    expect(space.defaultPrevented).toBe(true)
    expect(onClick).toHaveBeenCalledTimes(1)
    await fire(element, key('keyup', ' '))
    expect(onClick).toHaveBeenCalledTimes(2)
  })

  it('sends no click for a key whose handler called `preventBaseUIHandler()`', async () => {
    const onClick = vi.fn()
    const { element } = await render(
      <Button
        nativeButton={false}
        render={<div />}
        onClick={onClick}
        onKeyDown={(event) => event.preventBaseUIHandler()}
      />,
    )
    await fire(element, key('keydown', 'Enter'))
    expect(onClick).not.toHaveBeenCalled()
  })

  it.each([
    { name: 'prevented', prevent: true, clicks: 0 },
    { name: 'not prevented', prevent: false, clicks: 2 },
  ])('activates with keys whose default the author $name', async ({ prevent, clicks }) => {
    const onClick = vi.fn()
    const onKey = (event: React.KeyboardEvent) => {
      if (prevent) event.preventDefault()
    }
    const { element } = await render(
      <Button
        nativeButton={false}
        render={<div />}
        onClick={onClick}
        onKeyDown={onKey}
        onKeyUp={onKey}
      />,
    )
    await fire(element, key('keydown', 'Enter'))
    await fire(element, key('keyup', ' '))
    expect(onClick).toHaveBeenCalledTimes(clicks)
  })

  it('leaves Enter on a link to the browser', async () => {
    const onClick = vi.fn()
    const { element } = await render(
      <Button nativeButton={false} render={<a href="#target" />} onClick={onClick} />,
    )
    const enter = key('keydown', 'Enter')
    await fire(element, enter)
    expect(enter.defaultPrevented).toBe(false)
    expect(onClick).not.toHaveBeenCalled()
  })

  it('keeps `type="button"` on its own button element with `nativeButton={false}`', async () => {
    const { element } = await render(<Button nativeButton={false} />)
    expect(element.tagName).toBe('BUTTON')
    expect(element.getAttribute('type')).toBe('button')
    expect(element.getAttribute('role')).toBe('button')
  })

  it('submits its form with `type="submit"` and not while disabled', async () => {
    const onSubmit = vi.fn((event: React.FormEvent) => event.preventDefault())
    const { container, rerender } = await render(
      <form onSubmit={onSubmit}>
        <Button type="submit" />
      </form>,
    )
    const button = container.querySelector('button')!
    expect(button.getAttribute('type')).toBe('submit')
    await act(async () => button.click())
    expect(onSubmit).toHaveBeenCalledTimes(1)
    await rerender(
      <form onSubmit={onSubmit}>
        <Button type="submit" disabled />
      </form>,
    )
    await act(async () => button.click())
    expect(onSubmit).toHaveBeenCalledTimes(1)
  })

  it("lets the author's `tabIndex` and `role` win", async () => {
    const { container } = await render(
      <div>
        <Button tabIndex={3} />
        <Button disabled nativeButton={false} render={<span />} tabIndex={2} role="link" />
      </div>,
    )
    const [first, second] = container.firstElementChild!.children
    expect(first.getAttribute('tabindex')).toBe('3')
    expect(second.getAttribute('tabindex')).toBe('2')
    expect(second.getAttribute('role')).toBe('link')
    expect(second.getAttribute('aria-disabled')).toBe('true')
  })

  it('passes the state to `className`, `style` and a `render` function', async () => {
    const className = vi.fn((state: Button.State) => (state.disabled ? 'off' : 'on'))
    const renderFn = vi.fn((props: React.HTMLAttributes<HTMLElement>, state: Button.State) => (
      <a {...props} data-state={String(state.disabled)} />
    ))
    const { container } = await render(
      <div>
        <Button disabled className={className} style={style} />
        <Button nativeButton={false} render={renderFn} />
      </div>,
    )
    const [button, link] = container.firstElementChild!.children as unknown as HTMLElement[]
    expect(button.className).toBe('off')
    expect(button.style.opacity).toBe('0.5')
    expect(className).toHaveBeenLastCalledWith({ disabled: true })
    expect(link.tagName).toBe('A')
    expect(link.getAttribute('data-state')).toBe('false')
    expect(link.getAttribute('role')).toBe('button')
  })

  it('forwards an object ref, a callback ref with a cleanup and a `render` element ref', async () => {
    const object = React.createRef<HTMLElement>()
    const cleanup = vi.fn()
    const withCleanup = vi.fn(() => cleanup)
    const renderRef = React.createRef<HTMLAnchorElement>()
    const { container, rerender } = await render(
      <div>
        <Button ref={object} />
        <Button ref={withCleanup} />
        <Button nativeButton={false} render={<a ref={renderRef} />} />
      </div>,
    )
    const [first, second, third] = container.firstElementChild!.children
    expect(object.current).toBe(first)
    expect(withCleanup).toHaveBeenCalledWith(second)
    expect(renderRef.current).toBe(third)
    await rerender(<div />)
    expect(object.current).toBe(null)
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('runs a `render` element handler first, its `preventBaseUIHandler()` skipping the prop', async () => {
    const seen: string[] = []
    const { element } = await render(
      <Button
        onClick={() => seen.push('prop')}
        render={
          <button
            onClick={(event: any) => {
              seen.push('render')
              event.preventBaseUIHandler()
            }}
          />
        }
      />,
    )
    await act(async () => element.click())
    expect(seen).toEqual(['render'])
  })

  it('renders on the server and hydrates without a warning', async () => {
    const element = (
      <Button disabled className="b">
        Save
      </Button>
    )
    const html = renderToString(element)
    expect(html).toBe(
      '<button data-slot="button" type="button" tabindex="0" disabled="" data-disabled="" class="b">Save</button>',
    )
    const container = document.createElement('div')
    container.innerHTML = html
    document.body.append(container)
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { hydrateRoot } = await import('react-dom/client')
    let root: ReturnType<typeof hydrateRoot> | undefined
    await act(async () => {
      root = hydrateRoot(container, element)
    })
    expect(error).not.toHaveBeenCalled()
    act(() => root!.unmount())
    container.remove()
  })
})
