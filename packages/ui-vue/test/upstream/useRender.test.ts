import { describe, expect, it, vi } from 'vitest'
import { h, ref } from 'vue'
import type { VNode } from 'vue'
import { useRender } from '../../src/use-render'
import { render, screen } from './helpers'

// Upstream's tests with Vue's inputs: VNodes for `render`, callbacks and refs for `ref`, `h()`
// props, and a render function that calls the hook. Then the parts upstream's tests do not cover
// because React has no counterpart (a Vue ref, `children`, an `onClick` that merges).
describe('useRender', () => {
  it('render props does not overwrite class in a render function when unspecified', async () => {
    const { container } = await render(() =>
      useRender({
        render: (props: any, state: any) =>
          h('span', { ...props, class: `my-span ${props.class ?? ''}`, ...state }),
        props: { className: undefined },
      }),
    )

    expect(container.firstElementChild).toHaveAttribute('class', 'my-span ')
  })

  it('refs are handled as expected', async () => {
    const ref1 = ref<HTMLElement | null>(null)
    const ref2 = ref<HTMLElement | null>(null)
    const element = vi.fn()

    const { container, unmount } = await render(() =>
      useRender({
        render: (props: any, state: any) => h('span', { ...props, ...state }),
        ref: [ref1, ref2, element],
      }),
    )
    const span = container.firstElementChild

    expect(ref1.value).toBe(span)
    expect(ref2.value).toBe(span)
    expect(element).toHaveBeenLastCalledWith(span)

    unmount()

    expect(ref1.value).toBeNull()
    expect(ref2.value).toBeNull()
    expect(element).toHaveBeenLastCalledWith(null)
  })

  describe('param: defaultTagName', () => {
    it('renders div by default if no defaultTagName and no render params are provided', async () => {
      const { container } = await render(() => useRender({}))
      expect(container.firstElementChild).toHaveProperty('tagName', 'DIV')
    })

    it('renders the element with the default tag with no render prop', async () => {
      const { container, setProps } = await render(
        (props: { defaultTagName: string }) => useRender({ defaultTagName: props.defaultTagName }),
        { defaultTagName: 'div' },
      )
      expect(container.firstElementChild).toHaveProperty('tagName', 'DIV')

      await setProps({ defaultTagName: 'span' })
      expect(container.firstElementChild).toHaveProperty('tagName', 'SPAN')
    })

    it('is overwritten by the render prop', async () => {
      const { container, setProps } = await render(
        (props: { defaultTagName: string }) =>
          useRender({ render: h('span'), defaultTagName: props.defaultTagName }),
        { defaultTagName: 'div' },
      )
      expect(container.firstElementChild).toHaveProperty('tagName', 'SPAN')

      await setProps({ defaultTagName: 'a' })
      expect(container.firstElementChild).toHaveProperty('tagName', 'SPAN')
    })
  })

  describe('state to data attributes', () => {
    it('converts state to data attributes automatically', async () => {
      const { container } = await render(() =>
        useRender({ render: h('button', { type: 'button' }), state: { active: true, index: 42 } }),
      )
      const button = container.firstElementChild

      expect(button).toHaveAttribute('data-active', '')
      expect(button).toHaveAttribute('data-index', '42')
    })

    it('handles undefined values in state', async () => {
      const { container } = await render(() =>
        useRender({ render: h('div'), state: { defined: 'value', notDefined: undefined } }),
      )
      const div = container.firstElementChild

      expect(div).toHaveAttribute('data-defined', 'value')
      expect(div).not.toHaveAttribute('data-notdefined')
    })

    it('merges state-based data attributes with existing props', async () => {
      const { container } = await render(() =>
        useRender({
          render: h('button', { type: 'button' }),
          state: { form: 'login' },
          props: { class: 'btn-primary', id: 'submit-btn', 'data-existing': 'prop' },
        }),
      )
      const button = container.firstElementChild

      expect(button).toHaveAttribute('data-form', 'login')
      expect(button).toHaveAttribute('class', 'btn-primary')
      expect(button).toHaveAttribute('id', 'submit-btn')
      expect(button).toHaveAttribute('data-existing', 'prop')
    })

    it('props override state-based data attributes', async () => {
      const { container } = await render(() =>
        useRender({
          render: h('button', { type: 'button' }),
          state: { active: true },
          props: { 'data-active': 'false' },
        }),
      )

      expect(container.firstElementChild).toHaveAttribute('data-active', 'false')
    })

    it('handles empty state', async () => {
      const { container } = await render(() =>
        useRender({ render: h('span'), state: {}, props: { class: 'test-class' } }),
      )
      const span = container.firstElementChild

      expect(span).toHaveAttribute('class', 'test-class')

      const attributeNames = Array.from(span?.attributes ?? [], (attr) => attr.name)
      expect(attributeNames.filter((name) => name.startsWith('data-'))).toEqual([])
    })

    it('handles undefined state', async () => {
      const { container } = await render(() =>
        useRender({
          render: h('div'),
          state: undefined,
          props: { class: 'test-class', 'data-from-props': 'value' },
        }),
      )
      const div = container.firstElementChild

      expect(div).toHaveAttribute('class', 'test-class')
      expect(div).toHaveAttribute('data-from-props', 'value')
    })

    it('converts boolean values in state to data attributes', async () => {
      const { container } = await render(() =>
        useRender({
          render: h('button', { type: 'button' }),
          state: { active: true, disabled: false },
        }),
      )
      const button = container.firstElementChild

      expect(button).toHaveAttribute('data-active', '')
      expect(button).not.toHaveAttribute('data-disabled')
    })

    it('converts number values in state to data attributes', async () => {
      const { container } = await render(() =>
        useRender({ render: h('div'), state: { count: 0, index: 42, percentage: 99.9 } }),
      )
      const div = container.firstElementChild

      expect(div).not.toHaveAttribute('data-count')
      expect(div).toHaveAttribute('data-index', '42')
      expect(div).toHaveAttribute('data-percentage', '99.9')
    })

    it('supports custom stateAttributesMapping for kebab-case conversion', async () => {
      const { container } = await render(() =>
        useRender({
          render: h('button', { type: 'button' }),
          state: { isActive: true, itemCount: 5, userName: 'John' },
          stateAttributesMapping: {
            isActive: (value: boolean) => (value ? { 'data-is-active': '' } : null),
            itemCount: (value: number) => ({ 'data-item-count': value.toString() }),
            userName: (value: string) => ({ 'data-user-name': value }),
          },
        }),
      )
      const button = container.firstElementChild

      expect(button).toHaveAttribute('data-is-active', '')
      expect(button).toHaveAttribute('data-item-count', '5')
      expect(button).toHaveAttribute('data-user-name', 'John')
    })
  })

  describe('param: enabled', () => {
    it('returns null and renders nothing when false', async () => {
      let result: VNode | null | undefined
      const { container } = await render(() => {
        result = useRender({ enabled: false, state: { a: 1 } })
        return h('i')
      })

      expect(result).toBeNull()
      expect(container.querySelectorAll('[data-a]')).toHaveLength(0)
    })
  })

  describe('param: children', () => {
    it('renders them inside the element, also with a render element', async () => {
      await render(() =>
        h('div', [
          useRender({ children: 'plain' }),
          useRender({ render: h('section', { 'data-testid': 'section' }), children: () => 'slot' }),
        ]),
      )

      expect(screen.getByTestId('section')).toHaveTextContent('slot')
      expect(screen.getByTestId('section').parentElement).toHaveTextContent('plainslot')
    })
  })

  describe('param: props', () => {
    it('merges event handlers with the ones of the render element', async () => {
      const own = vi.fn()
      const given = vi.fn()
      const { user } = await render(() =>
        useRender({
          render: h('button', { type: 'button', onClick: own }),
          props: { onClick: given },
        }),
      )

      await user.click(screen.getByRole('button'))

      expect(own).toHaveBeenCalledTimes(1)
      expect(given).toHaveBeenCalledTimes(1)
    })

    it('applies a className function to the state', async () => {
      const { container } = await render(() =>
        useRender({
          state: { open: true },
          props: {
            className: (state: { open: boolean }) => (state.open ? 'is-open' : 'is-closed'),
          },
        }),
      )

      expect(container.firstElementChild).toHaveAttribute('class', 'is-open')
      expect(container.firstElementChild).toHaveAttribute('data-open', '')
    })
  })
})
