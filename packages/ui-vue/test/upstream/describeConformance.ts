import { describe, expect, it } from 'vitest'
import { defineComponent, h } from 'vue'
import type { VNode } from 'vue'
import { randomStringValue, render, screen } from './helpers'

/**
 * Vue port of tests/ui-upstream/react/test/describeConformance.tsx and its four suites
 * (propForwarding, refForwarding, renderProp, className).
 */
export interface ConformanceOptions {
  /** The constructor the forwarded ref is expected to be an instance of. */
  refInstanceof: abstract new (...args: any[]) => unknown
  testRenderPropWith?: string
  button?: boolean
  wrappingAllowed?: boolean
  /** Wraps the component (React: a context provider). */
  wrap?: (create: () => VNode) => () => VNode
}

/** A component ref resolves to the exposed instance; take its DOM element. */
function elementOf(instance: any): HTMLElement | null {
  if (!instance) {
    return null
  }
  if (instance.rootRef) {
    return instance.rootRef.current
  }
  // Components without an exposed element ref resolve to their root node, which can be the
  // wrapper of a `render` function; React's ref points at the element inside it.
  const el = instance.$el as HTMLElement
  return el.getAttribute?.('data-testid') === 'base-ui-wrapper'
    ? el.querySelector<HTMLElement>('[data-testid="wrapped"]')
    : el
}

export function describeConformance(
  create: (props: Record<string, any>) => VNode,
  getOptions: () => ConformanceOptions,
) {
  describe('Base UI component API', () => {
    testPropForwarding(create, getOptions)
    testRefForwarding(create, getOptions)
    testRenderProp(create, getOptions)
    testClassName(create, getOptions)

    const { button = false, testRenderPropWith } = getOptions()
    if (button && testRenderPropWith === 'button') {
      describe('with a non-native button', () => {
        const getNonNativeOptions = (): ConformanceOptions => ({
          ...getOptions(),
          testRenderPropWith: 'div',
        })
        testPropForwarding(create, getNonNativeOptions)
        testRenderProp(create, getNonNativeOptions)
      })
    }
  })
}

function mount(
  create: (props: Record<string, any>) => VNode,
  getOptions: () => ConformanceOptions,
  props: () => Record<string, any>,
) {
  const { wrap } = getOptions()
  const factory = () => create(props())
  return render(wrap ? wrap(factory) : factory)
}

function testPropForwarding(
  create: (props: Record<string, any>) => VNode,
  getOptions: () => ConformanceOptions,
) {
  const { testRenderPropWith: Element = 'div', button = false } = getOptions()
  const nativeButton = Element === 'button'

  describe('prop forwarding', () => {
    it('forwards custom props to the default element', async () => {
      const otherProps = { lang: 'fr', 'data-foobar': randomStringValue() }

      await mount(create, getOptions, () => ({ 'data-testid': 'root', ...otherProps }))

      const customRoot = screen.getByTestId('root')
      expect(customRoot).toHaveAttribute('lang', otherProps.lang)
      expect(customRoot).toHaveAttribute('data-foobar', otherProps['data-foobar'])
    })

    it('forwards custom props to the customized element defined with a function', async () => {
      const otherProps = {
        lang: 'fr',
        'data-foobar': randomStringValue(),
        ...(button && { nativeButton }),
      }

      await mount(create, getOptions, () => ({
        render: (props: any) => h(Element, { ...props, 'data-testid': 'custom-root' }),
        ...otherProps,
      }))

      const customRoot = screen.getByTestId('custom-root')
      expect(customRoot).toHaveAttribute('lang', otherProps.lang)
      expect(customRoot).toHaveAttribute('data-foobar', otherProps['data-foobar'])
    })

    it('forwards custom props to the customized element defined using JSX', async () => {
      const otherProps = {
        lang: 'fr',
        'data-foobar': randomStringValue(),
        ...(button && { nativeButton }),
      }

      await mount(create, getOptions, () => ({
        render: h(Element, { 'data-testid': 'custom-root' }),
        ...otherProps,
      }))

      const customRoot = screen.getByTestId('custom-root')
      expect(customRoot).toHaveAttribute('lang', otherProps.lang)
      expect(customRoot).toHaveAttribute('data-foobar', otherProps['data-foobar'])
    })

    it('forwards the custom `style` attribute defined on the component', async () => {
      await mount(create, getOptions, () => ({
        style: { color: 'green' },
        'data-testid': 'custom-root',
      }))

      const customRoot = screen.getByTestId('custom-root')
      expect(customRoot).toHaveAttribute('style')
      expect(customRoot.getAttribute('style')).toContain('color: green')
    })

    it('forwards the custom `style` attribute defined on the render element', async () => {
      await mount(create, getOptions, () => ({
        render: h(Element, { style: { color: 'green' }, 'data-testid': 'custom-root' }),
        ...(button && { nativeButton }),
      }))

      const customRoot = screen.getByTestId('custom-root')
      expect(customRoot).toHaveAttribute('style')
      expect(customRoot.getAttribute('style')).toContain('color: green')
    })
  })
}

function testRefForwarding(
  create: (props: Record<string, any>) => VNode,
  getOptions: () => ConformanceOptions,
) {
  describe('ref', () => {
    it('attaches the ref', async () => {
      const { refInstanceof } = getOptions()

      let current: unknown = null
      await mount(create, getOptions, () => ({
        ref: (instance: unknown) => {
          current = elementOf(instance)
        },
      }))

      expect(current).toBeInstanceOf(refInstanceof)
    })
  })
}

function testRenderProp(
  create: (props: Record<string, any>) => VNode,
  getOptions: () => ConformanceOptions,
) {
  const {
    testRenderPropWith: Element = 'div',
    button = false,
    wrappingAllowed = true,
  } = getOptions()
  const nativeButton = Element === 'button'

  // The React `Wrapper` forwards its ref to the inner element. A Vue component ref points at the
  // component, so the function forms inline the wrapper and the element forms use a component.
  const wrapElement = (props: Record<string, any>): VNode =>
    wrappingAllowed
      ? h('div', { 'data-testid': 'base-ui-wrapper' }, [
          h(Element, { ...props, 'data-testid': 'wrapped' }),
        ])
      : h(Element, { ...props, 'data-testid': 'wrapped' })

  const Wrapper = defineComponent({
    inheritAttrs: false,
    setup:
      (_props, { attrs }) =>
      () =>
        wrapElement(attrs),
  })

  describe('prop: render', () => {
    it('renders a customized root element with a function', async () => {
      const testValue = randomStringValue()

      await mount(create, getOptions, () => ({
        render: (props: any) => wrapElement({ ...props, 'data-test-value': testValue }),
        ...(button && { nativeButton }),
      }))

      expect(screen.queryAllByTestId('base-ui-wrapper')).toHaveLength(wrappingAllowed ? 1 : 0)
      expect(screen.queryByTestId('wrapped')).not.toBe(null)
      expect(screen.queryByTestId('wrapped')).toHaveAttribute('data-test-value', testValue)
    })

    it('renders a customized root element with an element', async () => {
      const testValue = randomStringValue()

      await mount(create, getOptions, () => ({
        render: h(Wrapper, { 'data-test-value': testValue }),
        ...(button && { nativeButton }),
      }))

      expect(screen.queryAllByTestId('base-ui-wrapper')).toHaveLength(wrappingAllowed ? 1 : 0)
      expect(screen.queryByTestId('wrapped')).not.toBe(null)
      expect(screen.queryByTestId('wrapped')).toHaveAttribute('data-test-value', testValue)
    })

    it('should pass the ref to the custom component', async () => {
      let instanceFromRef: HTMLElement | null = null

      await mount(create, getOptions, () => ({
        ref: (instance: unknown) => {
          instanceFromRef = elementOf(instance)
        },
        render: (props: any) => wrapElement(props),
        'data-testid': 'wrapped',
        ...(button && { nativeButton }),
      }))

      expect(instanceFromRef!.tagName).toBe(Element.toUpperCase())
      expect(instanceFromRef!).toHaveAttribute('data-testid', 'wrapped')
    })

    it('should merge the rendering element ref with the custom component ref', async () => {
      let refA: HTMLElement | null = null
      let refB: HTMLElement | null = null

      await mount(create, getOptions, () => ({
        ref: (instance: unknown) => {
          refA = elementOf(instance)
        },
        render: h(Element, {
          ref: (el: HTMLElement | null) => {
            refB = el
          },
        }),
        'data-testid': 'wrapped',
        ...(button && { nativeButton }),
      }))

      expect(refA).not.toBe(null)
      expect(refA!.tagName).toBe(Element.toUpperCase())
      expect(refA!).toHaveAttribute('data-testid', 'wrapped')
      expect(refB).not.toBe(null)
      expect(refB!.tagName).toBe(Element.toUpperCase())
      expect(refB!).toHaveAttribute('data-testid', 'wrapped')
    })

    it('should merge the rendering element className with the custom component className', async () => {
      await mount(create, getOptions, () => ({
        class: 'component-classname',
        render: h(Element, { class: 'render-prop-classname' }),
        'data-testid': 'test-component',
        ...(button && { nativeButton }),
      }))

      const component = screen.getByTestId('test-component')
      expect(component.classList.contains('component-classname')).toBe(true)
      expect(component.classList.contains('render-prop-classname')).toBe(true)
    })

    it('should merge the rendering element resolved className with the custom component className', async () => {
      await mount(create, getOptions, () => ({
        className: () => 'conditional-component-classname',
        render: h(Element, { class: 'render-prop-classname' }),
        'data-testid': 'test-component',
        ...(button && { nativeButton }),
      }))

      const component = screen.getByTestId('test-component')
      expect(component.classList.contains('conditional-component-classname')).toBe(true)
      expect(component.classList.contains('render-prop-classname')).toBe(true)
    })
  })
}

function testClassName(
  create: (props: Record<string, any>) => VNode,
  getOptions: () => ConformanceOptions,
) {
  describe('prop: className', () => {
    it('should apply the className to the root element when passed as a string', async () => {
      await mount(create, getOptions, () => ({ class: 'test-class', 'data-testid': 'root' }))
      expect(screen.getByTestId('root')).toHaveClass('test-class')
    })
  })
}
