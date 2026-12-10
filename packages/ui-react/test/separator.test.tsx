import * as React from 'react'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToString } from 'react-dom/server'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Separator } from '../src/separator'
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
    rerender: (next: React.ReactElement) => act(async () => root.render(next)),
  }
}

describe('Separator: the idioms of the Separator before the primitive', () => {
  it('renders a div with its role and both orientation attributes', async () => {
    const { container } = await render(<Separator />)
    const element = container.firstElementChild!
    expect(element.tagName).toBe('DIV')
    expect(element.getAttribute('role')).toBe('separator')
    expect(element.getAttribute('aria-orientation')).toBe('horizontal')
    expect(element.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('follows the orientation prop and falls back to the default for `undefined`', async () => {
    const { container, rerender } = await render(<Separator orientation="vertical" />)
    const element = container.firstElementChild!
    expect(element.getAttribute('aria-orientation')).toBe('vertical')
    expect(element.getAttribute('data-orientation')).toBe('vertical')
    await rerender(<Separator orientation={undefined} />)
    expect(element.getAttribute('aria-orientation')).toBe('horizontal')
    expect(element.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('passes the state to `className` and `style` functions', async () => {
    const className = vi.fn((state: Separator.State) => `sep-${state.orientation}`)
    const style = vi.fn((state: Separator.State) => ({
      width: state.orientation === 'vertical' ? 1 : 2,
    }))
    const { container } = await render(
      <Separator orientation="vertical" className={className} style={style} />,
    )
    const element = container.firstElementChild as HTMLElement
    expect(element.className).toBe('sep-vertical')
    expect(element.style.width).toBe('1px')
    expect(className).toHaveBeenLastCalledWith({ orientation: 'vertical' })
  })

  it('forwards an object ref, a callback ref and a callback ref with a cleanup', async () => {
    const object = React.createRef<HTMLDivElement>()
    const callback = vi.fn()
    const cleanup = vi.fn()
    const withCleanup = vi.fn(() => cleanup)
    const { container, rerender } = await render(
      <div>
        <Separator ref={object} />
        <Separator ref={callback} />
        <Separator ref={withCleanup} />
      </div>,
    )
    const [first, second, third] = container.firstElementChild!.children
    expect(object.current).toBe(first)
    expect(callback).toHaveBeenCalledWith(second)
    expect(withCleanup).toHaveBeenCalledWith(third)
    await rerender(<div />)
    expect(object.current).toBe(null)
    expect(callback).toHaveBeenLastCalledWith(null)
    expect(cleanup).toHaveBeenCalledTimes(1)
  })

  it('renders through a `render` element and a `render` function, with their own refs', async () => {
    const renderRef = React.createRef<HTMLHRElement>()
    const ref = React.createRef<HTMLElement>()
    const renderFn = vi.fn((props: React.HTMLAttributes<HTMLElement>, state: Separator.State) => (
      <span {...props} data-state={state.orientation} />
    ))
    const { container } = await render(
      <div>
        <Separator ref={ref} render={<hr ref={renderRef} />} />
        <Separator orientation="vertical" render={renderFn} />
      </div>,
    )
    const [hr, span] = container.firstElementChild!.children
    expect(hr.tagName).toBe('HR')
    expect(hr.getAttribute('role')).toBe('separator')
    expect(renderRef.current).toBe(hr)
    expect(ref.current).toBe(hr)
    expect(span.tagName).toBe('SPAN')
    expect(span.getAttribute('aria-orientation')).toBe('vertical')
    expect(span.getAttribute('data-state')).toBe('vertical')
  })

  it("lets the author's attributes, and a `render` element's, win over the part's", async () => {
    const { container } = await render(
      <div>
        <Separator role="presentation" aria-orientation="vertical" />
        <Separator render={<div role="none" />} />
      </div>,
    )
    const [byProp, byRender] = container.firstElementChild!.children
    expect(byProp.getAttribute('role')).toBe('presentation')
    expect(byProp.getAttribute('aria-orientation')).toBe('vertical')
    expect(byRender.getAttribute('role')).toBe('none')
  })

  it('passes other props, handlers and children to the element', async () => {
    const onClick = vi.fn()
    const onPointerEnter = vi.fn()
    const { container } = await render(
      <Separator
        id="sep"
        title="Section"
        data-testid="separator"
        aria-label="Divider"
        tabIndex={0}
        hidden
        onClick={onClick}
        onPointerEnter={onPointerEnter}
      >
        <span>child</span>
      </Separator>,
    )
    const element = container.firstElementChild as HTMLElement
    expect(element.id).toBe('sep')
    expect(element.title).toBe('Section')
    expect(element.getAttribute('data-testid')).toBe('separator')
    expect(element.getAttribute('aria-label')).toBe('Divider')
    expect(element.tabIndex).toBe(0)
    expect(element.hidden).toBe(true)
    expect(element.textContent).toBe('child')
    await act(async () => element.click())
    await act(
      async () => void element.dispatchEvent(new MouseEvent('pointerover', { bubbles: true })),
    )
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onPointerEnter).toHaveBeenCalledTimes(1)
  })

  it('takes the orientation a Toolbar gives and an orientation of its own', async () => {
    const { container } = await render(
      <Toolbar.Root>
        <Toolbar.Separator />
        <Toolbar.Separator orientation="horizontal" />
      </Toolbar.Root>,
    )
    const [given, own] = container.querySelectorAll('[role="separator"]')
    expect(given.getAttribute('aria-orientation')).toBe('vertical')
    expect(own.getAttribute('aria-orientation')).toBe('horizontal')
  })

  it('renders on the server and hydrates without a warning', async () => {
    const element = <Separator orientation="vertical" className="sep" />
    const html = renderToString(element)
    expect(html).toBe(
      '<div data-slot="separator" role="separator" aria-orientation="vertical" data-orientation="vertical" class="sep"></div>',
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
