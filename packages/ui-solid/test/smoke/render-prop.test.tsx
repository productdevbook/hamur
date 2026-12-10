import { createSignal, flush } from 'solid-js'
import type { Element, Ref } from 'solid-js'
import { dynamic } from '@solidjs/web'
import { render } from '@solidjs/testing-library'

// BN-195 question 6: does a function `render` that spreads `props` get everything, and can it
// switch from one element to another while mounted?

describe('function render prop', () => {
  type Rendered = Record<string, unknown>
  type Render = (props: Rendered) => Element

  interface PartProps {
    render?: Render
    ref?: Ref<HTMLElement>
    onClick?: (event: MouseEvent) => void
    children?: unknown
  }

  // How a part would render with `const Tag = dynamic(() => props.render ?? 'button')`.
  function DynamicPart(props: PartProps) {
    const Tag = dynamic(() => props.render ?? 'button')
    const internal: Rendered = {
      ref: props.ref,
      onClick: (event: MouseEvent) => props.onClick?.(event),
      'data-part': '',
    }
    return <Tag {...internal}>{props.children as string}</Tag>
  }

  it('applies a ref array, a handler and attributes spread by the render function', () => {
    const log: string[] = []
    const refs: HTMLElement[] = []
    const internalRefs: HTMLElement[] = []

    function Part(props: PartProps) {
      const Tag = dynamic(() => props.render ?? 'button')
      return (
        <Tag
          ref={[(element: HTMLElement) => internalRefs.push(element), props.ref]}
          onClick={(event: MouseEvent) => {
            log.push('internal click')
            props.onClick?.(event)
          }}
          data-part=""
        >
          {props.children as string}
        </Tag>
      )
    }

    const view = render(() => (
      <Part
        ref={(element) => refs.push(element)}
        onClick={() => log.push('user click')}
        render={(props) => <button {...props} data-custom="yes" />}
      >
        text
      </Part>
    ))
    const button = view.container.firstElementChild as HTMLElement
    button.click()

    expect(button.outerHTML).toBe('<button data-part="" data-custom="yes">text</button>')
    expect(internalRefs).toEqual([button])
    expect(refs).toEqual([button])
    expect(log).toEqual(['internal click', 'user click'])
  })

  it('switches the element while mounted and applies refs and handlers to the new one', () => {
    const log: string[] = []
    const refs: HTMLElement[] = []
    const [renderProp, setRenderProp] = createSignal<{ render: Render | undefined }>({
      render: (props) => <button {...props} data-custom="button" />,
    })

    const view = render(() => (
      <DynamicPart
        ref={(element) => refs.push(element)}
        onClick={() => log.push('user click')}
        render={renderProp().render}
      >
        text
      </DynamicPart>
    ))
    const first = view.container.firstElementChild as HTMLElement
    first.click()

    setRenderProp({ render: (props) => <a {...props} data-custom="link" /> })
    flush()
    const second = view.container.firstElementChild as HTMLElement
    second.click()

    expect(first.localName).toBe('button')
    expect(second.localName).toBe('a')
    expect(second.outerHTML).toBe('<a data-part="" data-custom="link">text</a>')
    expect(refs).toEqual([first, second])
    expect(log).toEqual(['user click', 'user click'])

    setRenderProp({ render: undefined })
    flush()
    const third = view.container.firstElementChild as HTMLElement
    expect(third.outerHTML).toBe('<button data-part="">text</button>')
    expect(refs).toEqual([first, second, third])
  })

  it('applies a string tag the same way', () => {
    const [tag, setTag] = createSignal<'button' | 'span'>('button')
    const view = render(() => {
      const Tag = dynamic(() => tag())
      return <Tag data-part="" />
    })
    const first = view.container.firstElementChild!

    setTag('span')
    flush()

    expect(first.localName).toBe('button')
    expect(view.container.innerHTML).toContain('<span data-part=""></span>')
    expect(view.container.querySelector('button')).toBeNull()
  })

  it('calls render(props, state) directly with a live state object', () => {
    const [checked, setChecked] = createSignal(false)
    const state = {
      get checked() {
        return checked()
      },
    }

    function Part(props: { render: (props: Rendered, state: { checked: boolean }) => Element }) {
      return <>{props.render({ 'data-part': '' }, state)}</>
    }

    const view = render(() => (
      <Part
        render={(props, current) => (
          <button {...props} data-state={String(current.checked)}>
            {String(current.checked)}
          </button>
        )}
      />
    ))
    const button = view.container.firstElementChild as HTMLElement
    expect(button.textContent).toBe('false')

    setChecked(true)
    flush()

    // The element and its text follow the state, and it is the same element.
    expect(view.container.firstElementChild).toBe(button)
    expect(button.textContent).toBe('true')
    expect(button.getAttribute('data-state')).toBe('true')
  })
})
