import { createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { useRender } from '../src/use-render'

describe('useRender', () => {
  it('renders the default tag with the data attributes of a state that follows a signal', () => {
    const [active, setActive] = createSignal(true)
    function Part() {
      return useRender({
        defaultTagName: 'span',
        get state() {
          return { active: active() }
        },
        props: { className: 'a', id: 'x' },
        children: 'text',
      })
    }
    const { container } = render(() => <Part />)
    const element = container.firstElementChild!
    expect(element.tagName).toBe('SPAN')
    expect(element.getAttribute('class')).toBe('a')
    expect(element.id).toBe('x')
    expect(element.textContent).toBe('text')
    expect(element.hasAttribute('data-active')).toBe(true)
    setActive(false)
    flush()
    expect(container.firstElementChild).toBe(element)
    expect(element.hasAttribute('data-active')).toBe(false)
  })

  it('calls a render function with the props and the state, and applies a ref list', () => {
    const refs: Array<HTMLElement | null> = [null, null]
    function Part() {
      return useRender({
        state: { open: true },
        ref: [(element) => (refs[0] = element), { current: null }],
        props: { 'data-extra': 'e' },
        render: (props, state) => <a {...props} data-open={String((state as any).open)} />,
      })
    }
    const { container } = render(() => <Part />)
    const element = container.firstElementChild as HTMLElement
    expect(element.tagName).toBe('A')
    expect(element.getAttribute('data-extra')).toBe('e')
    expect(element.getAttribute('data-open')).toBe('true')
    expect(refs[0]).toBe(element)
  })

  it('returns null when it is not enabled', () => {
    function Part() {
      return useRender({ enabled: false })
    }
    const { container } = render(() => <Part />)
    expect(container.firstElementChild).toBe(null)
  })
})
