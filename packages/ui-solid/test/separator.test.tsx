import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { Separator } from '../src/separator'
import { Toolbar } from '../src/toolbar'

describe('Separator: the idioms of the Separator before the primitive', () => {
  it('renders a div with its role and both orientation attributes', () => {
    const { container } = render(() => <Separator />)
    flush()
    const element = container.firstElementChild!
    expect(element.tagName).toBe('DIV')
    expect(element.getAttribute('role')).toBe('separator')
    expect(element.getAttribute('aria-orientation')).toBe('horizontal')
    expect(element.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('follows the orientation prop and falls back to the default for `undefined`', () => {
    const [orientation, setOrientation] = createSignal<'vertical' | undefined>('vertical')
    const { container } = render(() => <Separator orientation={orientation()} />)
    flush()
    const element = container.firstElementChild!
    expect(element.getAttribute('aria-orientation')).toBe('vertical')
    expect(element.getAttribute('data-orientation')).toBe('vertical')
    setOrientation(undefined)
    flush()
    expect(element.getAttribute('aria-orientation')).toBe('horizontal')
    expect(element.getAttribute('data-orientation')).toBe('horizontal')
  })

  it('passes the state to `className` and `style` functions', () => {
    const className = vi.fn((state: Separator.State) => `sep-${state.orientation}`)
    const style = vi.fn((state: Separator.State) => ({
      width: state.orientation === 'vertical' ? '1px' : '2px',
    }))
    const { container } = render(() => (
      <Separator orientation="vertical" className={className} style={style} />
    ))
    flush()
    const element = container.firstElementChild as HTMLElement
    expect(element.className).toBe('sep-vertical')
    expect(element.style.width).toBe('1px')
    expect(className).toHaveBeenLastCalledWith({ orientation: 'vertical' })
  })

  it('takes a `class` string and a style object', () => {
    const { container } = render(() => (
      <Separator class="sep" style={{ 'background-color': 'red' }} />
    ))
    flush()
    const element = container.firstElementChild as HTMLElement
    expect(element.className).toBe('sep')
    expect(element.style.backgroundColor).toBe('red')
  })

  it('gives the element to an object ref, a callback ref and an array of refs', () => {
    const object: { current: HTMLElement | null } = { current: null }
    const callback = vi.fn()
    const first = vi.fn()
    const second = vi.fn()
    const { container } = render(() => (
      <div>
        <Separator ref={object} />
        <Separator ref={callback} />
        <Separator ref={[first, second]} />
      </div>
    ))
    flush()
    const [a, b, c] = container.firstElementChild!.children
    expect(object.current).toBe(a)
    expect(callback).toHaveBeenCalledWith(b)
    expect(first).toHaveBeenCalledWith(c)
    expect(second).toHaveBeenCalledWith(c)
  })

  it('renders through a `render` function, with its own ref', () => {
    const ref: { current: HTMLElement | null } = { current: null }
    const renderFn = vi.fn((props: Record<string, any>, state: Separator.State) => (
      <span {...props} data-state={state.orientation} />
    ))
    const { container } = render(() => (
      <div>
        <Separator ref={ref} render={(props) => <hr {...props} />} />
        <Separator orientation="vertical" render={renderFn} />
      </div>
    ))
    flush()
    const [hr, span] = container.firstElementChild!.children
    expect(hr.tagName).toBe('HR')
    expect(hr.getAttribute('role')).toBe('separator')
    expect(ref.current).toBe(hr)
    expect(span.tagName).toBe('SPAN')
    expect(span.getAttribute('aria-orientation')).toBe('vertical')
    expect(span.getAttribute('data-state')).toBe('vertical')
  })

  it("lets the author's attributes win over the part's", () => {
    const { container } = render(() => (
      <Separator role="presentation" aria-orientation="vertical" />
    ))
    flush()
    const element = container.firstElementChild!
    expect(element.getAttribute('role')).toBe('presentation')
    expect(element.getAttribute('aria-orientation')).toBe('vertical')
  })

  it('passes other attributes, handlers and children to the element', () => {
    const onClick = vi.fn()
    const onPointerEnter = vi.fn()
    const { container } = render(() => (
      <Separator
        id="sep"
        title="Section"
        data-testid="separator"
        aria-label="Divider"
        tabindex={0}
        onClick={onClick}
        onPointerEnter={onPointerEnter}
      >
        <span>child</span>
      </Separator>
    ))
    flush()
    const element = container.firstElementChild as HTMLElement
    expect(element.id).toBe('sep')
    expect(element.title).toBe('Section')
    expect(element.getAttribute('data-testid')).toBe('separator')
    expect(element.getAttribute('aria-label')).toBe('Divider')
    expect(element.tabIndex).toBe(0)
    expect(element.textContent).toBe('child')
    element.click()
    element.dispatchEvent(new MouseEvent('pointerenter'))
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(onPointerEnter).toHaveBeenCalledTimes(1)
  })

  it('takes the orientation a Toolbar gives and an orientation of its own', () => {
    const { container } = render(() => (
      <Toolbar.Root>
        <Toolbar.Separator />
        <Toolbar.Separator orientation="horizontal" />
      </Toolbar.Root>
    ))
    flush()
    const [given, own] = container.querySelectorAll('[role="separator"]')
    expect(given.getAttribute('aria-orientation')).toBe('vertical')
    expect(own.getAttribute('aria-orientation')).toBe('horizontal')
  })
})
