import { describe, expect, it, vi } from 'vitest'
import { Splitter } from '@base-ui/react/splitter'
import { createRenderer } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import {
  TestSplitter,
  focus,
  panel,
  reasons,
  root,
  rounded,
  separator,
  separators,
  sizeOf,
  values,
  keyDown,
} from './fixtures'

/**
 * Splitter.Root and Splitter.Panel: the Root's and the Panels' markup and inline styles, the
 * initial layout from `value`, `defaultValue`, `defaultSize` and even shares, keys, `disabled` on
 * the Root and on a Panel, `actionsRef`, panels removed and rendered again, nested Roots and the
 * server render. Decisions 1 to 4, 11, 13, 19 and 20 and the SSR section of
 * `docs/design/log/splitter.md`; 5.2 to 5.5 and 5.10 of `splitter-research.md`.
 */

function Nested(props: { outer?: Record<string, any>; inner?: Record<string, any> }) {
  return (
    <Splitter.Root data-testid="outer" {...props.outer}>
      <Splitter.Panel value="a" data-testid="outer-a" aria-label="Outer A" />
      <Splitter.Separator data-testid="outer-separator" />
      <Splitter.Panel value="b" data-testid="outer-b" aria-label="Outer B">
        <Splitter.Root data-testid="inner" orientation="vertical" {...props.inner}>
          <Splitter.Panel value="x" data-testid="inner-x" aria-label="Inner X" />
          <Splitter.Separator data-testid="inner-separator" />
          <Splitter.Panel value="y" data-testid="inner-y" aria-label="Inner Y" />
        </Splitter.Root>
      </Splitter.Panel>
    </Splitter.Root>
  )
}

const THREE = ['a', 'b', 'c']

const threeProps = (spies: Record<string, any>) => ({
  defaultValue: { a: 20, b: 50, c: 30 },
  ...spies,
})

async function call(action: () => void) {
  await act(async () => {
    action()
  })
}

describe('<Splitter.Root />', () => {
  const { render, renderToString } = createRenderer()

  async function setupActions(
    panelProps: Record<string, any> = {},
    rootProps: Record<string, any> = {},
  ) {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const actionsRef = { current: null as any }
    await render(
      <TestSplitter
        panels={[{ value: 'a', props: panelProps }, 'b']}
        rootProps={{ onValueChange, onValueCommitted, actionsRef, ...rootProps }}
      />,
    )
    return { onValueChange, onValueCommitted, actionsRef }
  }

  describe('markup', () => {
    it('has no role and no ARIA attributes', async () => {
      await render(<TestSplitter />)
      expect(root()).not.toHaveAttribute('role')
      expect(
        root()
          .getAttributeNames()
          .filter((name) => name.startsWith('aria-')),
      ).toEqual([])
    })

    it.each([
      { name: 'horizontal', orientation: 'horizontal', direction: 'row' },
      { name: 'vertical', orientation: 'vertical', direction: 'column' },
    ])('lays the panels out as a flex $name axis', async ({ orientation, direction }) => {
      await render(<TestSplitter rootProps={{ orientation }} />)
      expect(root().style.display).toBe('flex')
      expect(root().style.flexDirection).toBe(direction)
      expect(root()).toHaveAttribute('data-orientation', orientation)
      expect(panel('a')).toHaveAttribute('data-orientation', orientation)
    })

    it('renders a Panel without a role, with a generated id and its size as inline flex', async () => {
      await render(<TestSplitter rootProps={{ defaultValue: { a: 30, b: 70 } }} />)
      expect(panel('a')).not.toHaveAttribute('role')
      expect(panel('a').id).not.toBe('')
      expect(panel('a').id).not.toBe(panel('b').id)
      expect(panel('a').style.flexGrow).toBe('30')
      expect(panel('a').style.flexShrink).toBe('1')
      expect(panel('a').style.flexBasis).toBe('0px')
      expect(panel('b').style.flexGrow).toBe('70')
      expect(panel('a').style.overflow).toBe('')
    })

    it('sets min-width: 0 on a Panel without minSize', async () => {
      await render(<TestSplitter />)
      expect(panel('a').style.minWidth).not.toBe('')
      expect(parseFloat(panel('a').style.minWidth)).toBe(0)
    })

    it('renders minSize and maxSize in a unit as min-width and max-width with the unit', async () => {
      await render(
        <TestSplitter
          panels={[{ value: 'a', props: { minSize: '200px', maxSize: '30rem' } }, 'b']}
        />,
      )
      expect(panel('a').style.minWidth).toBe('200px')
      expect(panel('a').style.maxWidth).toBe('30rem')
    })

    // CSS percent is of the Root's box, separators included: `min-width: 20%` would hold the
    // panel above the 20% of the shared space the layout gives it.
    it('leaves percent minSize and maxSize to the layout, not to min-width and max-width', async () => {
      await render(
        <TestSplitter panels={[{ value: 'a', props: { minSize: 20, maxSize: 70 } }, 'b']} />,
      )
      expect(parseFloat(panel('a').style.minWidth)).toBe(0)
      expect(panel('a').style.maxWidth).toBe('')
    })

    it('renders the constraints as min-height and max-height in a vertical Root', async () => {
      await render(
        <TestSplitter
          panels={[{ value: 'a', props: { minSize: '200px', maxSize: '30rem' } }, 'b']}
          rootProps={{ orientation: 'vertical' }}
        />,
      )
      expect(panel('a').style.minHeight).toBe('200px')
      expect(panel('a').style.maxHeight).toBe('30rem')
      expect(panel('a').style.maxWidth).toBe('')
    })

    it('passes size, collapsed, disabled and orientation to a Panel’s render function', async () => {
      await render(
        <TestSplitter
          panels={[
            {
              value: 'a',
              props: {
                render: (props: any, state: any) => (
                  <section
                    {...props}
                    data-state={JSON.stringify([
                      state.size,
                      state.collapsed,
                      state.disabled,
                      state.orientation,
                    ])}
                  />
                ),
              },
            },
            'b',
          ]}
          rootProps={{ defaultValue: { a: 30, b: 70 } }}
        />,
      )
      expect(panel('a').tagName).toBe('SECTION')
      expect(panel('a')).toHaveAttribute('data-state', '[30,false,false,"horizontal"]')
    })
  })

  describe('initial layout', () => {
    it.each([
      {
        name: 'value over defaultValue',
        rootProps: { value: { a: 30, b: 70 }, defaultValue: { a: 60, b: 40 } },
        a: {},
        sizes: [30, 70],
      },
      {
        name: 'defaultValue over defaultSize',
        rootProps: { defaultValue: { a: 25, b: 75 } },
        a: { defaultSize: 40 },
        sizes: [25, 75],
      },
      { name: 'defaultSize', rootProps: {}, a: { defaultSize: 40 }, sizes: [40, 60] },
      {
        name: 'defaultSize as a percent string',
        rootProps: {},
        a: { defaultSize: '40%' },
        sizes: [40, 60],
      },
      { name: 'even shares without sizes', rootProps: {}, a: {}, sizes: [50, 50] },
    ])('takes $name', async ({ rootProps, a, sizes }) => {
      await render(<TestSplitter panels={[{ value: 'a', props: a }, 'b']} rootProps={rootProps} />)
      expect([sizeOf('a'), sizeOf('b')]).toEqual(sizes)
    })

    it('shares what defaultSize leaves evenly among the other panels', async () => {
      await render(<TestSplitter panels={[{ value: 'a', props: { defaultSize: 40 } }, 'b', 'c']} />)
      expect([sizeOf('a'), sizeOf('b'), sizeOf('c')]).toEqual([40, 30, 30])
    })

    it('matches defaultValue to the panels by key, not by order', async () => {
      await render(<TestSplitter rootProps={{ defaultValue: { b: 70, a: 30 } }} />)
      expect(sizeOf('a')).toBe(30)
      expect(sizeOf('b')).toBe(70)
      expect(separator()).toHaveAttribute('aria-valuenow', '30')
    })

    it('clamps a defaultValue below a panel’s minSize', async () => {
      await render(
        <TestSplitter
          panels={[{ value: 'a', props: { minSize: 20 } }, 'b']}
          rootProps={{ defaultValue: { a: 10, b: 90 } }}
        />,
      )
      expect(sizeOf('a')).toBe(20)
      expect(sizeOf('b')).toBe(80)
    })

    it('keys a Panel without value by a generated id', async () => {
      const onValueChange = vi.fn()
      await render(<TestSplitter panels={[{}, {}]} rootProps={{ onValueChange }} />)
      await keyDown(separator(), 'ArrowRight')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      const layout = rounded(onValueChange.mock.calls[0][0])
      expect(Object.keys(layout)).toHaveLength(2)
      expect(Object.keys(layout).every((key) => key !== '' && key !== 'undefined')).toBe(true)
      expect(Object.values(layout)).toEqual([51, 49])
    })

    it('does not call onValueChange or onValueCommitted on mount', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(
        <TestSplitter
          panels={['a', 'b', 'c']}
          rootProps={{ defaultValue: { a: 20, b: 50, c: 30 }, onValueChange, onValueCommitted }}
        />,
      )
      expect(sizeOf('b')).toBe(50)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onValueCommitted).not.toHaveBeenCalled()
    })
  })

  describe('prop: disabled', () => {
    it('makes every Separator static and sets data-disabled', async () => {
      await render(<TestSplitter panels={['a', 'b', 'c']} rootProps={{ disabled: true }} />)
      expect(root()).toHaveAttribute('data-disabled')
      expect(separators()).toHaveLength(2)
      separators().forEach((element) => {
        expect(element).toHaveAttribute('role', 'separator')
        expect(element).toHaveAttribute('aria-orientation', 'vertical')
        expect(element).toHaveAttribute('data-disabled')
        expect(element).not.toHaveAttribute('tabindex')
        expect(element).not.toHaveAttribute('aria-valuenow')
        expect(element).not.toHaveAttribute('aria-valuemin')
        expect(element).not.toHaveAttribute('aria-valuemax')
      })
    })

    it('ignores keys on a Separator but still resizes through actionsRef', async () => {
      const onValueChange = vi.fn()
      const actionsRef = { current: null as any }
      await render(<TestSplitter rootProps={{ disabled: true, onValueChange, actionsRef }} />)
      await keyDown(separator(), 'ArrowRight')
      expect(onValueChange).not.toHaveBeenCalled()
      await act(async () => {
        actionsRef.current.resize('a', 30)
      })
      expect(values(onValueChange)).toEqual([{ a: 30, b: 70 }])
      expect(reasons(onValueChange)).toEqual(['imperative-action'])
      expect(sizeOf('a')).toBe(30)
    })
  })

  describe('Panel prop: disabled', () => {
    it('sets data-disabled and no aria-disabled', async () => {
      await render(<TestSplitter panels={['a', { value: 'b', props: { disabled: true } }]} />)
      expect(panel('b')).toHaveAttribute('data-disabled')
      expect(panel('b')).not.toHaveAttribute('aria-disabled')
      expect(panel('a')).not.toHaveAttribute('data-disabled')
    })

    it('neither gives nor takes space when a Separator moves', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestSplitter
          panels={['a', 'b', { value: 'c', props: { disabled: true } }]}
          rootProps={{ defaultValue: { a: 30, b: 40, c: 30 }, onValueChange }}
        />,
      )
      expect(separator(0)).toHaveAttribute('aria-valuemax', '70')
      await focus(separator(0))
      await user.keyboard('{End}')
      expect(values(onValueChange)).toEqual([{ a: 70, b: 0, c: 30 }])
      expect(sizeOf('c')).toBe(30)
    })
  })

  describe('prop: actionsRef', () => {
    it('resize(panel, size) sets a panel’s size and commits with reason imperative-action', async () => {
      const { onValueChange, onValueCommitted, actionsRef } = await setupActions()
      expect(sizeOf('a')).toBe(50)
      await call(() => actionsRef.current.resize('a', 30))
      expect(sizeOf('a')).toBe(30)
      expect(values(onValueChange)).toEqual([{ a: 30, b: 70 }])
      expect(reasons(onValueChange)).toEqual(['imperative-action'])
      expect(values(onValueCommitted)).toEqual([{ a: 30, b: 70 }])
      expect(reasons(onValueCommitted)).toEqual(['imperative-action'])
    })

    it('collapse(panel) and expand(panel) collapse a panel and restore its size', async () => {
      const { onValueChange, actionsRef } = await setupActions(
        { collapsible: true, minSize: 20 },
        { defaultValue: { a: 35, b: 65 } },
      )
      await call(() => actionsRef.current.collapse('a'))
      expect(sizeOf('a')).toBe(0)
      expect(panel('a')).toHaveAttribute('data-collapsed')
      await call(() => actionsRef.current.expand('a'))
      expect(sizeOf('a')).toBe(35)
      expect(values(onValueChange)).toEqual([
        { a: 0, b: 100 },
        { a: 35, b: 65 },
      ])
      expect(reasons(onValueChange)).toEqual(['imperative-action', 'imperative-action'])
    })

    it('reset() returns to defaultValue', async () => {
      const { onValueChange, actionsRef } = await setupActions(
        {},
        { defaultValue: { a: 40, b: 60 } },
      )
      await call(() => actionsRef.current.resize('a', 25))
      expect(sizeOf('a')).toBe(25)
      await call(() => actionsRef.current.reset())
      expect(sizeOf('a')).toBe(40)
      expect(reasons(onValueChange)).toEqual(['imperative-action', 'imperative-action'])
    })

    it('reset() returns to the panels’ defaultSize without defaultValue', async () => {
      const { actionsRef } = await setupActions({ defaultSize: 35 })
      await call(() => actionsRef.current.resize('a', 60))
      expect(sizeOf('a')).toBe(60)
      await call(() => actionsRef.current.reset())
      expect(sizeOf('a')).toBe(35)
    })
  })

  describe('panels added and removed', () => {
    it('gives a removed panel’s size to its neighbour with reason missing, without a commit', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      const spies = { onValueChange, onValueCommitted }
      const { setProps } = await render(
        <TestSplitter panels={THREE} rootProps={threeProps(spies)} />,
      )
      expect(separators()).toHaveLength(2)
      await setProps({ panels: ['a', 'c'], rootProps: threeProps(spies) })
      expect(separators()).toHaveLength(1)
      expect(sizeOf('a')).toBe(70)
      expect(sizeOf('c')).toBe(30)
      expect(reasons(onValueChange)).toEqual(['missing'])
      expect(values(onValueChange)[0].a).toBe(70)
      expect(values(onValueChange)[0].c).toBe(30)
      expect(onValueCommitted).not.toHaveBeenCalled()
    })

    it('gives a panel rendered again its size back with reason initial', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      const spies = { onValueChange, onValueCommitted }
      const { setProps } = await render(
        <TestSplitter panels={THREE} rootProps={threeProps(spies)} />,
      )
      await setProps({ panels: ['a', 'c'], rootProps: threeProps(spies) })
      expect(sizeOf('a')).toBe(70)
      await setProps({ panels: THREE, rootProps: threeProps(spies) })
      expect(sizeOf('b')).toBe(50)
      expect(sizeOf('a') + sizeOf('b') + sizeOf('c')).toBe(100)
      expect(reasons(onValueChange)).toEqual(['missing', 'initial'])
      expect(onValueCommitted).not.toHaveBeenCalled()
      expect(separator(1)).toHaveAttribute('aria-controls', panel('b').id)
    })
  })

  describe('nested Roots', () => {
    it('resize independently, and keys on the inner Separator leave the outer one alone', async () => {
      const outerChange = vi.fn()
      const innerChange = vi.fn()
      const { user } = await render(
        <Nested outer={{ onValueChange: outerChange }} inner={{ onValueChange: innerChange }} />,
      )
      const outer = screen.getByTestId('outer-separator')
      const inner = screen.getByTestId('inner-separator')
      expect(outer).toHaveAttribute('aria-controls', screen.getByTestId('outer-a').id)
      expect(inner).toHaveAttribute('aria-controls', screen.getByTestId('inner-x').id)
      expect(inner).toHaveAttribute('aria-orientation', 'horizontal')
      await focus(inner)
      await user.keyboard('{ArrowDown}')
      expect(values(innerChange)).toEqual([{ x: 51, y: 49 }])
      expect(outerChange).not.toHaveBeenCalled()
      expect(outer).toHaveAttribute('aria-valuenow', '50')
      await focus(outer)
      await user.keyboard('{ArrowRight}')
      expect(values(outerChange)).toEqual([{ a: 51, b: 49 }])
      expect(innerChange).toHaveBeenCalledTimes(1)
    })
  })

  describe('server rendering', () => {
    it('renders each panel’s size from defaultValue on the server', async () => {
      const { container } = await renderToString(
        <TestSplitter rootProps={{ defaultValue: { a: 30, b: 70 } }} />,
      )
      const panels = Array.from(container.querySelectorAll<HTMLElement>('[data-testid^="panel-"]'))
      expect(panels.map((element) => element.style.flexGrow)).toEqual(['30', '70'])
    })

    it('renders an even share of what defaultSize leaves on the server', async () => {
      const { container } = await renderToString(
        <TestSplitter panels={[{ value: 'a', props: { defaultSize: 40 } }, 'b', 'c']} />,
      )
      const panels = Array.from(container.querySelectorAll<HTMLElement>('[data-testid^="panel-"]'))
      expect(panels.map((element) => element.style.flexGrow)).toEqual(['40', '30', '30'])
    })

    it('renders a px defaultSize as a fixed basis and px constraints with their unit on the server', async () => {
      const { container } = await renderToString(
        <TestSplitter
          panels={[{ value: 'a', props: { defaultSize: '300px', minSize: '200px' } }, 'b']}
        />,
      )
      const first = container.querySelector<HTMLElement>('[data-testid="panel-a"]')!
      expect(first.style.flexGrow).toBe('0')
      expect(first.style.flexShrink).toBe('0')
      expect(first.style.flexBasis).toBe('300px')
      expect(first.style.minWidth).toBe('200px')
    })

    it('renders Separators as widgets from the Panels’ props on the server', async () => {
      const { container } = await renderToString(
        <TestSplitter
          panels={[{ value: 'a', props: { minSize: 20 } }, 'b']}
          rootProps={{ defaultValue: { a: 30, b: 70 } }}
        />,
      )
      const line = container.querySelector<HTMLElement>('[data-testid="separator-0"]')!
      expect(line).toHaveAttribute('role', 'separator')
      expect(line).toHaveAttribute('aria-orientation', 'vertical')
      expect(line).toHaveAttribute('tabindex', '0')
      expect(line).toHaveAttribute('aria-valuenow', '30')
      expect(line).toHaveAttribute('aria-valuemin', '20')
      expect(line).toHaveAttribute('aria-valuemax', '100')
      expect(line).toHaveAttribute('aria-label', 'Panel A')
    })

    it('keeps the server’s Separators when it hydrates', async () => {
      const { container, hydrate } = await renderToString(
        <TestSplitter rootProps={{ defaultValue: { a: 30, b: 70 } }} />,
      )
      const line = () => container.querySelector<HTMLElement>('[data-testid="separator-0"]')!
      const server = line()
      await hydrate()
      expect(line()).toBe(server)
      expect(line()).toHaveAttribute('tabindex', '0')
      expect(line()).toHaveAttribute('aria-valuenow', '30')
      expect(line()).toHaveAttribute(
        'aria-controls',
        container.querySelector('[data-testid="panel-a"]')!.id,
      )
    })
  })
})
