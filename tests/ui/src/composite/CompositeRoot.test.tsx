import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Composite } from '@base-ui/react/composite'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Menu } from '@base-ui/react/menu'
import { Popover } from '@base-ui/react/popover'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import {
  ControlledGroup,
  Group,
  focus,
  focused,
  item,
  press,
  reasons,
  root,
  settle,
  tabStops,
} from './fixtures'

const SKIPPED = { disabled: true, focusableWhenDisabled: false }

const cancelAll = (_index: number, details: any) => details.cancel()

/** A Root whose second Item is the given field (`render`) or holds it (`child`). */
function FieldGroup(props: {
  field: React.ReactElement
  asChild?: boolean
  rootProps?: Record<string, any>
}) {
  const { field, asChild = false, rootProps = {} } = props
  return (
    <Composite.Root data-testid="root" {...rootProps}>
      <Composite.Item data-testid="item-A">A</Composite.Item>
      {asChild ? (
        <Composite.Item data-testid="item-B">{field}</Composite.Item>
      ) : (
        <Composite.Item data-testid="item-B" render={field} />
      )}
      <Composite.Item data-testid="item-C">C</Composite.Item>
    </Composite.Root>
  )
}

/** An outer Root whose second Item holds an inner Root of two Items. */
function Nested(props: {
  outerProps?: Record<string, any>
  innerProps?: Record<string, any>
  labels?: [string, string, string, string, string]
}) {
  const { outerProps = {}, innerProps = {}, labels = ['O1', 'O2', 'I1', 'I2', 'O3'] } = props
  const [o1, o2, i1, i2, o3] = labels
  return (
    <Composite.Root data-testid="outer" orientation="horizontal" {...outerProps}>
      <Composite.Item data-testid={`item-${o1}`}>{o1}</Composite.Item>
      <Composite.Item data-testid={`item-${o2}`}>
        <Composite.Root data-testid="inner" orientation="vertical" {...innerProps}>
          <Composite.Item data-testid={`item-${i1}`}>{i1}</Composite.Item>
          <Composite.Item data-testid={`item-${i2}`}>{i2}</Composite.Item>
        </Composite.Root>
      </Composite.Item>
      <Composite.Item data-testid={`item-${o3}`}>{o3}</Composite.Item>
    </Composite.Root>
  )
}

/** A Popover or a Menu, open and portaled, inside the second Item. */
function WithPopup(props: { kind: 'popover' | 'menu'; rootProps?: Record<string, any> }) {
  const { kind, rootProps = {} } = props
  return (
    <Composite.Root data-testid="root" {...rootProps}>
      <Composite.Item data-testid="item-A">A</Composite.Item>
      <Composite.Item data-testid="item-B">
        {kind === 'popover' ? (
          <Popover.Root defaultOpen>
            <Popover.Trigger data-testid="trigger">Open</Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner>
                <Popover.Popup data-testid="popup">
                  <button type="button" data-testid="popup-button">
                    One
                  </button>
                  <input data-testid="popup-input" defaultValue="hello" />
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        ) : (
          <Menu.Root defaultOpen>
            <Menu.Trigger data-testid="trigger">Open</Menu.Trigger>
            <Menu.Portal>
              <Menu.Positioner>
                <Menu.Popup data-testid="popup">
                  <Menu.Item data-testid="menu-one">One</Menu.Item>
                  <Menu.Item data-testid="menu-two">Two</Menu.Item>
                </Menu.Popup>
              </Menu.Positioner>
            </Menu.Portal>
          </Menu.Root>
        )}
      </Composite.Item>
      <Composite.Item data-testid="item-C">C</Composite.Item>
    </Composite.Root>
  )
}

/** Two keyed sections of two Items each, in `order`. */
function Sections(props: { order: string[]; rootProps?: Record<string, any> }) {
  const { order, rootProps = {} } = props
  return (
    <Composite.Root data-testid="root" orientation="horizontal" {...rootProps}>
      {order.map((section) => (
        <div key={section}>
          <Composite.Item data-testid={`item-${section}1`}>{`${section}1`}</Composite.Item>
          <Composite.Item data-testid={`item-${section}2`}>{`${section}2`}</Composite.Item>
        </div>
      ))}
    </Composite.Root>
  )
}

function UnstableRefItem(props: { onRender: () => void }) {
  props.onRender()
  return <Composite.Item data-testid="item-B" render={<div ref={() => {}} />} />
}

const textInput = () => item('B') as HTMLInputElement

/**
 * Composite.Root: the markup, the keys (orientation, RTL, loop, `onLoop`, Home and End, modifier
 * keys, the fields rule), the control and its reasons (`keyboard`, `focus-in`, `none`, `cancel()`,
 * `allowPropagation()`), the registry, `stopEventPropagation`, the containment check, nested
 * composites, `onMapChange`, the server render and the development warnings. Decisions 4 to 8, 12
 * to 26, 33 to 39, 41 to 43 and 58, and the Neutral test suite section (jsdom groups 1, 3 to 6, 8
 * to 15, 18, 19 and the Chromium-only groups) of `docs/design/log/composite.md`.
 */
describe('<Composite.Root />', () => {
  const { render, renderToString } = createRenderer()

  describe('markup', () => {
    it.each([
      { name: 'both', orientation: undefined },
      { name: 'horizontal', orientation: 'horizontal' },
      { name: 'vertical', orientation: 'vertical' },
    ])(
      'renders a div with no role, tabindex, aria-orientation or aria-activedescendant ($name)',
      async ({ orientation }) => {
        await render(<Group rootProps={{ orientation }} />)
        expect(root().tagName).toBe('DIV')
        expect(root()).not.toHaveAttribute('role')
        expect(root()).not.toHaveAttribute('tabindex')
        expect(root()).not.toHaveAttribute('aria-orientation')
        expect(root()).not.toHaveAttribute('aria-activedescendant')
      },
    )

    it('passes the app’s role and ARIA attributes through', async () => {
      await render(
        <Group
          rootProps={{ role: 'toolbar', 'aria-label': 'Format', 'aria-orientation': 'vertical' }}
        />,
      )
      expect(root()).toHaveAttribute('role', 'toolbar')
      expect(root()).toHaveAttribute('aria-label', 'Format')
      expect(root()).toHaveAttribute('aria-orientation', 'vertical')
    })

    it.each([
      { name: 'both', orientation: undefined, expected: 'both' },
      { name: 'horizontal', orientation: 'horizontal', expected: 'horizontal' },
      { name: 'vertical', orientation: 'vertical', expected: 'vertical' },
    ])('writes data-orientation $name', async ({ orientation, expected }) => {
      await render(<Group rootProps={{ orientation }} />)
      expect(root()).toHaveAttribute('data-orientation', expected)
    })

    it('renders the element render gives and applies className and style', async () => {
      await render(
        <Group rootProps={{ render: <section />, className: 'custom', style: { color: 'red' } }} />,
      )
      expect(root().tagName).toBe('SECTION')
      expect(root()).toHaveClass('custom')
      expect(root().style.color).toBe('red')
      expect(root()).toContainElement(item('A'))
    })

    it('passes the orientation to a className function and a render function', async () => {
      await render(
        <Group
          rootProps={{
            orientation: 'vertical',
            className: (state: any) => `is-${state.orientation}`,
            render: (props: any, state: any) => (
              <section {...props} data-state={JSON.stringify(state.orientation)} />
            ),
          }}
        />,
      )
      expect(root()).toHaveClass('is-vertical')
      expect(root()).toHaveAttribute('data-state', '"vertical"')
    })
  })

  describe('prop: orientation', () => {
    it('moves on Left and Right only with horizontal', async () => {
      await render(<Group rootProps={{ orientation: 'horizontal' }} />)
      await focus(item('A'))
      expect(await press('ArrowRight')).toBe(false)
      expect(item('B')).toHaveFocus()
      expect(tabStops()).toEqual(['B'])
      expect(await press('ArrowDown')).toBe(true)
      expect(await press('ArrowUp')).toBe(true)
      expect(item('B')).toHaveFocus()
      expect(await press('ArrowLeft')).toBe(false)
      expect(item('A')).toHaveFocus()
    })

    it('moves on Up and Down only with vertical', async () => {
      await render(<Group rootProps={{ orientation: 'vertical' }} />)
      await focus(item('A'))
      expect(await press('ArrowDown')).toBe(false)
      expect(item('B')).toHaveFocus()
      expect(await press('ArrowRight')).toBe(true)
      expect(await press('ArrowLeft')).toBe(true)
      expect(item('B')).toHaveFocus()
      expect(await press('ArrowUp')).toBe(false)
      expect(item('A')).toHaveFocus()
    })

    it('moves on all four arrows with both, the default', async () => {
      await render(<Group />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('B')).toHaveFocus()
      await press('ArrowDown')
      expect(item('C')).toHaveFocus()
      await press('ArrowLeft')
      expect(item('B')).toHaveFocus()
      await press('ArrowUp')
      expect(item('A')).toHaveFocus()
    })

    it.each([
      { name: 'a letter', key: 'a' },
      { name: 'Enter', key: 'Enter' },
      { name: 'Space', key: ' ' },
      { name: 'Page Down', key: 'PageDown' },
      { name: 'Page Up', key: 'PageUp' },
      { name: 'Tab', key: 'Tab' },
    ])('leaves $name alone', async ({ key }) => {
      const onHighlightedIndexChange = vi.fn()
      await render(<Group rootProps={{ onHighlightedIndexChange }} />)
      await focus(item('A'))
      expect(await press(key)).toBe(true)
      expect(item('A')).toHaveFocus()
      expect(onHighlightedIndexChange).not.toHaveBeenCalled()
    })
  })

  describe('direction', () => {
    it.each([
      { name: 'horizontal', orientation: 'horizontal' },
      { name: 'both', orientation: 'both' },
    ])('swaps Left and Right in rtl with $name', async ({ orientation }) => {
      await render(
        <DirectionProvider direction="rtl">
          <Group rootProps={{ orientation }} />
        </DirectionProvider>,
      )
      await focus(item('A'))
      expect(await press('ArrowLeft')).toBe(false)
      expect(item('B')).toHaveFocus()
      await press('ArrowRight')
      expect(item('A')).toHaveFocus()
    })

    it('never swaps Up and Down in rtl', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <Group />
        </DirectionProvider>,
      )
      await focus(item('A'))
      await press('ArrowDown')
      expect(item('B')).toHaveFocus()
      await press('ArrowUp')
      expect(item('A')).toHaveFocus()
    })

    it('leaves Left and Right to the page with vertical in rtl', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <Group rootProps={{ orientation: 'vertical' }} />
        </DirectionProvider>,
      )
      await focus(item('A'))
      expect(await press('ArrowLeft')).toBe(true)
      expect(await press('ArrowRight')).toBe(true)
      expect(item('A')).toHaveFocus()
      await press('ArrowDown')
      expect(item('B')).toHaveFocus()
    })

    it('swaps nothing for a dir attribute without a DirectionProvider', async () => {
      await render(
        <div dir="rtl">
          <Group rootProps={{ orientation: 'horizontal' }} />
        </div>,
      )
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('B')).toHaveFocus()
    })
  })

  describe('prop: loopFocus', () => {
    it('wraps at both ends by default', async () => {
      await render(<Group />)
      await focus(item('C'))
      expect(await press('ArrowRight')).toBe(false)
      expect(item('A')).toHaveFocus()
      await press('ArrowLeft')
      expect(item('C')).toHaveFocus()
    })

    it('stops at the ends without preventing the key when false', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(<Group rootProps={{ loopFocus: false, onHighlightedIndexChange }} />)
      await focus(item('C'))
      onHighlightedIndexChange.mockClear()
      expect(await press('ArrowRight')).toBe(true)
      expect(item('C')).toHaveFocus()
      await focus(item('A'))
      onHighlightedIndexChange.mockClear()
      expect(await press('ArrowLeft')).toBe(true)
      expect(item('A')).toHaveFocus()
      expect(onHighlightedIndexChange).not.toHaveBeenCalled()
    })
  })

  describe('prop: onLoop', () => {
    it('is called with the native event, the previous and the next index on a wrap', async () => {
      const onLoop = vi.fn((_event: KeyboardEvent, _prev: number, next: number) => next)
      await render(<Group rootProps={{ onLoop }} />)
      await focus(item('C'))
      await press('ArrowRight')
      expect(onLoop).toHaveBeenCalledTimes(1)
      const [event, prev, next] = onLoop.mock.calls[0]
      expect(event).toBeInstanceOf(KeyboardEvent)
      expect(event.key).toBe('ArrowRight')
      expect(prev).toBe(2)
      expect(next).toBe(0)
      expect(item('A')).toHaveFocus()

      await press('ArrowUp')
      expect(onLoop).toHaveBeenCalledTimes(2)
      expect(onLoop.mock.calls[1].slice(1)).toEqual([0, 2])
      expect(item('C')).toHaveFocus()
    })

    it('lands on the index onLoop returns', async () => {
      const onLoop = vi.fn(() => 1)
      await render(<Group rootProps={{ onLoop }} />)
      await focus(item('C'))
      expect(await press('ArrowRight')).toBe(false)
      expect(item('B')).toHaveFocus()
      expect(tabStops()).toEqual(['B'])
    })

    it('is not called on a move that does not wrap, nor with loopFocus false', async () => {
      const onLoop = vi.fn((_event: KeyboardEvent, _prev: number, next: number) => next)
      const { setProps } = await render(<Group rootProps={{ onLoop }} />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('B')).toHaveFocus()
      expect(onLoop).not.toHaveBeenCalled()
      await setProps({ rootProps: { onLoop, loopFocus: false } })
      await focus(item('C'))
      await press('ArrowRight')
      expect(item('C')).toHaveFocus()
      expect(onLoop).not.toHaveBeenCalled()
    })
  })

  describe('prop: enableHomeAndEndKeys', () => {
    it.each([
      { name: 'Home', key: 'Home' },
      { name: 'End', key: 'End' },
    ])('leaves $name to the page by default', async ({ key }) => {
      await render(<Group />)
      await focus(item('B'))
      expect(await press(key)).toBe(true)
      expect(item('B')).toHaveFocus()
    })

    it('moves to the first and last item that is not skipped', async () => {
      await render(
        <Group
          labels={['A', 'B', 'C', 'D']}
          rootProps={{ enableHomeAndEndKeys: true }}
          itemProps={{ A: SKIPPED, D: SKIPPED }}
        />,
      )
      await focus(item('B'))
      expect(await press('End')).toBe(false)
      expect(item('C')).toHaveFocus()
      expect(await press('Home')).toBe(false)
      expect(item('B')).toHaveFocus()
    })

    it('does not handle Control with Home unless Control is in modifierKeys', async () => {
      const { setProps } = await render(<Group rootProps={{ enableHomeAndEndKeys: true }} />)
      await focus(item('C'))
      expect(await press('Home', { ctrlKey: true })).toBe(true)
      expect(item('C')).toHaveFocus()
      await setProps({ rootProps: { enableHomeAndEndKeys: true, modifierKeys: ['Control'] } })
      expect(await press('Home', { ctrlKey: true })).toBe(false)
      expect(item('A')).toHaveFocus()
    })
  })

  describe('prop: modifierKeys', () => {
    it.each([
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'Control', init: { ctrlKey: true } },
      { name: 'Alt', init: { altKey: true } },
      { name: 'Meta', init: { metaKey: true } },
    ])('ignores an arrow with $name held by default', async ({ init }) => {
      await render(<Group />)
      await focus(item('A'))
      expect(await press('ArrowRight', init)).toBe(true)
      expect(item('A')).toHaveFocus()
      expect(tabStops()).toEqual(['A'])
    })

    it.each([
      { name: 'Shift', init: { shiftKey: true } },
      { name: 'Control', init: { ctrlKey: true } },
      { name: 'Alt', init: { altKey: true } },
      { name: 'Meta', init: { metaKey: true } },
    ])('moves on an arrow with $name held when it is listed', async ({ name, init }) => {
      await render(<Group rootProps={{ modifierKeys: [name] }} />)
      await focus(item('A'))
      expect(await press('ArrowRight', init)).toBe(false)
      expect(item('B')).toHaveFocus()
    })

    it('ignores an arrow with an unlisted modifier held beside a listed one', async () => {
      await render(<Group rootProps={{ modifierKeys: ['Shift'] }} />)
      await focus(item('A'))
      expect(await press('ArrowRight', { shiftKey: true, altKey: true })).toBe(true)
      expect(item('A')).toHaveFocus()
    })
  })

  describe('prop: onHighlightedIndexChange', () => {
    it('reports a key move with keyboard, the keydown and the item as trigger', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(<Group rootProps={{ onHighlightedIndexChange }} />)
      await focus(item('A'))
      expect(onHighlightedIndexChange).not.toHaveBeenCalled()
      await press('ArrowRight')
      expect(onHighlightedIndexChange).toHaveBeenCalledTimes(1)
      const [index, details] = onHighlightedIndexChange.mock.calls[0]
      expect(index).toBe(1)
      expect(details.reason).toBe('keyboard')
      expect(details.event.type).toBe('keydown')
      expect(details.event.key).toBe('ArrowRight')
      expect(details.trigger).toBe(item('B'))
      expect(details.isCanceled).toBe(false)
    })

    it('reports focus entering an item that does not hold the tab stop with focus-in', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(<Group rootProps={{ onHighlightedIndexChange }} />)
      expect(tabStops()).toEqual(['A'])
      await focus(item('C'))
      expect(onHighlightedIndexChange).toHaveBeenCalledTimes(1)
      const [index, details] = onHighlightedIndexChange.mock.calls[0]
      expect(index).toBe(2)
      expect(details.reason).toBe('focus-in')
      expect(['focus', 'focusin']).toContain(details.event.type)
      expect(details.trigger).toBe(item('C'))
      expect(tabStops()).toEqual(['C'])
    })

    it('reports an item inserted before the tab stop with none and a base-ui event', async () => {
      const onHighlightedIndexChange = vi.fn()
      const { setProps } = await render(
        <Group rootProps={{ defaultHighlightedIndex: 1, onHighlightedIndexChange }} />,
      )
      expect(tabStops()).toEqual(['B'])
      await setProps({ labels: ['X', 'A', 'B', 'C'] })
      await settle()
      expect(onHighlightedIndexChange).toHaveBeenCalledTimes(1)
      const [index, details] = onHighlightedIndexChange.mock.calls[0]
      expect(index).toBe(2)
      expect(details.reason).toBe('none')
      expect(details.event.type).toBe('base-ui')
      expect(details.trigger).toBe(item('B'))
      expect(tabStops()).toEqual(['B'])
    })

    it('is not called for focus on the item that already holds the tab stop', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(<Group rootProps={{ onHighlightedIndexChange }} />)
      expect(tabStops()).toEqual(['A'])
      await focus(item('A'))
      expect(item('A')).toHaveFocus()
      expect(onHighlightedIndexChange).not.toHaveBeenCalled()
    })

    it('keeps the key, the focus and the index when cancel() is called on keyboard', async () => {
      const onKeyDown = vi.fn()
      const onHighlightedIndexChange = vi.fn(cancelAll)
      await render(<Group rootProps={{ onHighlightedIndexChange }} wrapperProps={{ onKeyDown }} />)
      await focus(item('A'))
      expect(await press('ArrowRight')).toBe(true)
      expect(onHighlightedIndexChange).toHaveBeenCalledTimes(1)
      expect(onHighlightedIndexChange.mock.calls[0][0]).toBe(1)
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(item('A')).toHaveFocus()
      expect(tabStops()).toEqual(['A'])
    })

    it('leaves the focus where it went and the tab stop where it was when focus-in is canceled', async () => {
      const onHighlightedIndexChange = vi.fn(cancelAll)
      await render(<Group rootProps={{ onHighlightedIndexChange }} />)
      expect(tabStops()).toEqual(['A'])
      await focus(item('C'))
      expect(reasons(onHighlightedIndexChange)).toEqual(['focus-in'])
      expect(item('C')).toHaveFocus()
      expect(tabStops()).toEqual(['A'])
    })

    it('keeps the stale index when none is canceled', async () => {
      const onHighlightedIndexChange = vi.fn(cancelAll)
      const { setProps } = await render(
        <Group rootProps={{ defaultHighlightedIndex: 1, onHighlightedIndexChange }} />,
      )
      expect(tabStops()).toEqual(['B'])
      await setProps({ labels: ['X', 'A', 'B', 'C'] })
      await settle()
      expect(reasons(onHighlightedIndexChange)).toEqual(['none'])
      expect(tabStops()).toEqual(['A'])
    })

    it('moves and lets the key reach an ancestor after allowPropagation()', async () => {
      const onKeyDown = vi.fn()
      const onHighlightedIndexChange = vi.fn((_index: number, details: any) => {
        details.allowPropagation()
      })
      await render(<Group rootProps={{ onHighlightedIndexChange }} wrapperProps={{ onKeyDown }} />)
      await focus(item('A'))
      expect(await press('ArrowRight')).toBe(false)
      expect(item('B')).toHaveFocus()
      expect(tabStops()).toEqual(['B'])
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onHighlightedIndexChange.mock.calls[0][1].isPropagationAllowed).toBe(true)
    })
  })

  describe('prop: highlightedIndex', () => {
    it('keeps the controlled tab stop until the prop changes, while the focus moves', async () => {
      const onHighlightedIndexChange = vi.fn()
      const { setProps } = await render(
        <Group rootProps={{ highlightedIndex: 0, onHighlightedIndexChange }} />,
      )
      await focus(item('A'))
      await press('ArrowRight')
      expect(onHighlightedIndexChange.mock.calls[0][0]).toBe(1)
      expect(onHighlightedIndexChange.mock.calls[0][1].reason).toBe('keyboard')
      expect(onHighlightedIndexChange.mock.calls.every((call) => call[0] === 1)).toBe(true)
      expect(item('B')).toHaveFocus()
      expect(tabStops()).toEqual(['A'])

      await setProps({ rootProps: { highlightedIndex: 1, onHighlightedIndexChange } })
      expect(tabStops()).toEqual(['B'])
    })

    it('follows a controlled Root whose state takes every change', async () => {
      await render(<ControlledGroup />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(tabStops()).toEqual(['B'])
      await focus(item('C'))
      expect(tabStops()).toEqual(['C'])
    })

    it('reports an out-of-range controlled index with none and does not rewrite it', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(<Group rootProps={{ highlightedIndex: 5, onHighlightedIndexChange }} />)
      await settle()
      expect(onHighlightedIndexChange).toHaveBeenCalled()
      expect(onHighlightedIndexChange.mock.calls[0][0]).toBe(0)
      expect(onHighlightedIndexChange.mock.calls[0][1].reason).toBe('none')
      expect(tabStops()).toEqual([])
    })
  })

  describe('prop: defaultHighlightedIndex', () => {
    it.each([
      { name: '0 by default', rootProps: {}, expected: ['A'] },
      { name: 'the given index', rootProps: { defaultHighlightedIndex: 2 }, expected: ['C'] },
    ])('starts the tab stop at $name', async ({ rootProps, expected }) => {
      await render(<Group rootProps={rootProps} />)
      expect(tabStops()).toEqual(expected)
    })
  })

  describe('registry', () => {
    it('keeps the tab stop on its element when an item is inserted before it', async () => {
      const { setProps } = await render(<Group rootProps={{ defaultHighlightedIndex: 1 }} />)
      expect(tabStops()).toEqual(['B'])
      await setProps({ labels: ['X', 'A', 'B', 'C'] })
      await settle()
      expect(tabStops()).toEqual(['B'])
      await focus(item('B'))
      await press('ArrowLeft')
      expect(item('A')).toHaveFocus()
    })

    it('gives the tab stop of a removed item to the item now at its index', async () => {
      const onHighlightedIndexChange = vi.fn()
      const { setProps } = await render(
        <Group
          labels={['A', 'B', 'C', 'D']}
          rootProps={{ defaultHighlightedIndex: 1, onHighlightedIndexChange }}
        />,
      )
      expect(tabStops()).toEqual(['B'])
      await setProps({ labels: ['A', 'C', 'D'] })
      await settle()
      expect(tabStops()).toEqual(['C'])
    })

    it('gives the tab stop of a removed last item to the first enabled item', async () => {
      const onHighlightedIndexChange = vi.fn()
      const { setProps } = await render(
        <Group
          labels={['A', 'B', 'C', 'D']}
          rootProps={{ defaultHighlightedIndex: 3, onHighlightedIndexChange }}
          itemProps={{ A: SKIPPED }}
        />,
      )
      expect(tabStops()).toEqual(['D'])
      await setProps({ labels: ['A', 'B', 'C'] })
      await settle()
      expect(tabStops()).toEqual(['B'])
      expect(onHighlightedIndexChange.mock.lastCall![0]).toBe(1)
      expect(onHighlightedIndexChange.mock.lastCall![1].reason).toBe('none')
    })

    it('moves an uncontrolled tab stop made skipped after mount to the first enabled item', async () => {
      const onHighlightedIndexChange = vi.fn()
      const { setProps } = await render(
        <Group rootProps={{ defaultHighlightedIndex: 2, onHighlightedIndexChange }} />,
      )
      expect(tabStops()).toEqual(['C'])
      await setProps({ itemProps: { C: SKIPPED } })
      await settle()
      expect(tabStops()).toEqual(['A'])
      expect(onHighlightedIndexChange.mock.lastCall![0]).toBe(0)
      expect(onHighlightedIndexChange.mock.lastCall![1].reason).toBe('none')
    })

    it('gives the starting tab stop of a skipped default item to the first enabled item', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(
        <Group rootProps={{ onHighlightedIndexChange }} itemProps={{ A: SKIPPED, B: SKIPPED }} />,
      )
      await settle()
      expect(tabStops()).toEqual(['C'])
      expect(onHighlightedIndexChange.mock.calls[0][0]).toBe(2)
      expect(onHighlightedIndexChange.mock.calls[0][1].reason).toBe('none')
    })

    it.each([
      { name: 'gives the tab stop to an enabled active-marked item', C: {}, expected: ['C'] },
      {
        name: 'does not give the tab stop to a skipped active-marked item',
        C: SKIPPED,
        expected: ['A'],
      },
    ])('$name', async ({ C, expected }) => {
      await render(<Group itemProps={{ C: { ...C, 'data-composite-item-active': '' } }} />)
      await settle()
      expect(tabStops()).toEqual(expected)
    })

    it('reads no computed style of an item during the first registration', async () => {
      const spy = vi.spyOn(window, 'getComputedStyle')
      await render(<Group rootProps={{ defaultHighlightedIndex: 1 }} itemProps={{ A: SKIPPED }} />)
      await settle()
      const itemElements = ['A', 'B', 'C'].map(item)
      const styleReads = spy.mock.calls.filter(([element]) => itemElements.includes(element as any))
      spy.mockRestore()
      expect(tabStops()).toEqual(['B'])
      expect(styleReads).toEqual([])
    })
  })

  describe('prop: stopEventPropagation', () => {
    it('stops a key the Root handles and lets an unhandled one reach an ancestor', async () => {
      const onKeyDown = vi.fn()
      await render(<Group rootProps={{ orientation: 'horizontal' }} wrapperProps={{ onKeyDown }} />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('B')).toHaveFocus()
      expect(onKeyDown).not.toHaveBeenCalled()
      await press('ArrowDown')
      expect(onKeyDown).toHaveBeenCalledTimes(1)
      expect(onKeyDown.mock.calls[0][0].key).toBe('ArrowDown')
    })

    it('lets a handled key reach an ancestor when false', async () => {
      const onKeyDown = vi.fn()
      await render(
        <Group rootProps={{ stopEventPropagation: false }} wrapperProps={{ onKeyDown }} />,
      )
      await focus(item('A'))
      expect(await press('ArrowRight')).toBe(false)
      expect(item('B')).toHaveFocus()
      expect(onKeyDown).toHaveBeenCalledTimes(1)
    })
  })

  describe('containment', () => {
    it('moves nothing on an arrow pressed in a portaled Popover opened from an item', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(<WithPopup kind="popover" rootProps={{ onHighlightedIndexChange }} />)
      const popup = await screen.findByTestId('popup')
      expect(root()).not.toContainElement(popup)
      await focus(screen.getByTestId('popup-button'))
      await press('ArrowRight')
      await press('ArrowDown')
      expect(screen.getByTestId('popup-button')).toHaveFocus()
      expect(tabStops()).toEqual(['A'])
      expect(onHighlightedIndexChange).not.toHaveBeenCalled()
    })

    it('does not select the text of an input in a portaled Popover', async () => {
      await render(<WithPopup kind="popover" />)
      await screen.findByTestId('popup')
      await focus(screen.getByTestId('popup-button'))
      const field = screen.getByTestId<HTMLInputElement>('popup-input')
      field.setSelectionRange(2, 2)
      await focus(field)
      expect(field).toHaveFocus()
      expect([field.selectionStart, field.selectionEnd]).toEqual([2, 2])
    })

    it('leaves the arrows of a portaled Menu opened from an item to the Menu', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(<WithPopup kind="menu" rootProps={{ onHighlightedIndexChange }} />)
      const popup = await screen.findByTestId('popup')
      expect(root()).not.toContainElement(popup)
      await focus(screen.getByTestId('menu-one'))
      await press('ArrowDown')
      await waitFor(() => {
        expect(screen.getByTestId('menu-two')).toHaveFocus()
      })
      expect(tabStops()).toEqual(['A'])
      expect(onHighlightedIndexChange).not.toHaveBeenCalled()
    })
  })

  describe('nested composites', () => {
    it('lets the inner Root handle and stop its own keys', async () => {
      const onOuterChange = vi.fn()
      await render(<Nested outerProps={{ onHighlightedIndexChange: onOuterChange }} />)
      expect(tabStops()).toEqual(['O1', 'I1'])
      await focus(item('I1'))
      await press('ArrowDown')
      expect(item('I2')).toHaveFocus()
      expect(tabStops()).toEqual(['O2', 'I2'])
      expect(reasons(onOuterChange)).toEqual(['focus-in'])
    })

    it('gives a key the vertical inner Root leaves to the outer Root', async () => {
      await render(<Nested />)
      await focus(item('I1'))
      expect(await press('ArrowRight')).toBe(false)
      expect(item('O3')).toHaveFocus()
      expect(tabStops()).toEqual(['I1', 'O3'])
    })

    it('moves both Roots on a shared key when the inner one does not stop it', async () => {
      await render(<Nested innerProps={{ orientation: 'both', stopEventPropagation: false }} />)
      await focus(item('I1'))
      await press('ArrowRight')
      expect(tabStops()).toEqual(['I2', 'O3'])
    })

    it('makes the outer Item that holds the focused inner Item the outer tab stop', async () => {
      const onOuterChange = vi.fn()
      await render(<Nested outerProps={{ onHighlightedIndexChange: onOuterChange }} />)
      expect(tabStops()).toEqual(['O1', 'I1'])
      await focus(item('I2'))
      expect(onOuterChange).toHaveBeenCalledTimes(1)
      expect(onOuterChange.mock.calls[0][0]).toBe(1)
      expect(onOuterChange.mock.calls[0][1].reason).toBe('focus-in')
      expect(tabStops()).toEqual(['O2', 'I2'])
    })

    it('registers inner Items with the inner Root only', async () => {
      const onOuterMap = vi.fn()
      const onInnerMap = vi.fn()
      await render(
        <Nested
          outerProps={{ onMapChange: onOuterMap }}
          innerProps={{ onMapChange: onInnerMap }}
        />,
      )
      await settle()
      expect(Array.from(onOuterMap.mock.lastCall![0].keys())).toEqual([
        item('O1'),
        item('O2'),
        item('O3'),
      ])
      expect(Array.from(onInnerMap.mock.lastCall![0].keys())).toEqual([item('I1'), item('I2')])
    })

    it('gives a letter the inner typeahead does not match to the outer one', async () => {
      await render(
        <Nested
          labels={['Banana', 'Box', 'Apple', 'Apricot', 'Cherry']}
          outerProps={{ typeahead: true }}
          innerProps={{ typeahead: true }}
        />,
      )
      await focus(item('Apple'))
      expect(await press('a')).toBe(false)
      expect(item('Apricot')).toHaveFocus()
      expect(await press('c')).toBe(false)
      expect(item('Cherry')).toHaveFocus()
    })
  })

  describe('fields', () => {
    it.each([
      { name: 'a text input', field: <input type="text" defaultValue="abc" /> },
      { name: 'a textarea', field: <textarea defaultValue="abc" /> },
    ])('lets the arrows move the caret inside $name', async ({ field }) => {
      const onHighlightedIndexChange = vi.fn()
      await render(<FieldGroup field={field} rootProps={{ onHighlightedIndexChange }} />)
      await focus(textInput())
      onHighlightedIndexChange.mockClear()
      textInput().setSelectionRange(1, 1)
      for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
        expect(await press(key)).toBe(true)
        expect(textInput()).toHaveFocus()
      }
      expect(onHighlightedIndexChange).not.toHaveBeenCalled()
    })

    it.each([
      { name: 'a text input', field: <input type="text" defaultValue="abc" /> },
      { name: 'a textarea', field: <textarea defaultValue="abc" /> },
    ])('leaves $name at the boundary in the key’s direction', async ({ field }) => {
      await render(<FieldGroup field={field} />)
      await focus(textInput())
      textInput().setSelectionRange(3, 3)
      expect(await press('ArrowLeft')).toBe(true)
      expect(textInput()).toHaveFocus()
      expect(await press('ArrowRight')).toBe(false)
      expect(item('C')).toHaveFocus()

      await focus(textInput())
      textInput().setSelectionRange(0, 0)
      expect(await press('ArrowRight')).toBe(true)
      expect(textInput()).toHaveFocus()
      expect(await press('ArrowLeft')).toBe(false)
      expect(item('A')).toHaveFocus()
    })

    it('keeps the key in a text input with Shift held or a selection', async () => {
      await render(
        <FieldGroup
          field={<input type="text" defaultValue="abc" />}
          rootProps={{ modifierKeys: ['Shift'] }}
        />,
      )
      await focus(textInput())
      textInput().setSelectionRange(3, 3)
      expect(await press('ArrowRight', { shiftKey: true })).toBe(true)
      expect(textInput()).toHaveFocus()
      textInput().setSelectionRange(0, 3)
      expect(await press('ArrowRight')).toBe(true)
      expect(textInput()).toHaveFocus()
    })

    it.each([
      { name: 'an empty field', value: '', expected: 'A' },
      { name: 'a filled field', value: 'abc', expected: 'B' },
    ])('gives Home and End to the Root only from $name', async ({ value, expected }) => {
      await render(
        <FieldGroup
          field={<input type="text" defaultValue={value} />}
          rootProps={{ enableHomeAndEndKeys: true }}
        />,
      )
      await focus(textInput())
      textInput().setSelectionRange(0, 0)
      await press('Home')
      expect(focused()).toBe(expected)
    })

    it.each([
      { name: 'ArrowRight', key: 'ArrowRight' },
      { name: 'ArrowLeft', key: 'ArrowLeft' },
      { name: 'ArrowDown', key: 'ArrowDown' },
      { name: 'ArrowUp', key: 'ArrowUp' },
    ])('leaves $name to a select inside an item', async ({ key }) => {
      await render(
        <FieldGroup
          asChild
          field={
            <select data-testid="field">
              <option>1</option>
              <option>2</option>
            </select>
          }
        />,
      )
      await focus(screen.getByTestId('field'))
      expect(await press(key)).toBe(true)
      expect(screen.getByTestId('field')).toHaveFocus()
      expect(tabStops()).toEqual(['B'])
    })

    it('leaves every arrow to an editable element inside an item', async () => {
      await render(
        <FieldGroup
          asChild
          field={
            <div data-testid="field" contentEditable suppressContentEditableWarning tabIndex={0}>
              text
            </div>
          }
        />,
      )
      await focus(screen.getByTestId('field'))
      for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp']) {
        expect(await press(key)).toBe(true)
        expect(screen.getByTestId('field')).toHaveFocus()
      }
      expect(tabStops()).toEqual(['B'])
    })

    it.each(['email', 'number', 'date', 'time', 'datetime-local', 'month', 'week', 'range'])(
      'leaves every arrow and Home and End to an input of type %s',
      async (type) => {
        const onHighlightedIndexChange = vi.fn()
        await render(
          <FieldGroup
            field={<input type={type} />}
            rootProps={{ enableHomeAndEndKeys: true, onHighlightedIndexChange }}
          />,
        )
        await focus(textInput())
        onHighlightedIndexChange.mockClear()
        for (const key of ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'Home', 'End']) {
          expect(await press(key)).toBe(true)
          expect(textInput()).toHaveFocus()
        }
        expect(onHighlightedIndexChange).not.toHaveBeenCalled()
      },
    )

    it.each(['checkbox', 'radio', 'button', 'color'])(
      'moves the group from an input of type %s',
      async (type) => {
        await render(<FieldGroup field={<input type={type} />} />)
        await focus(textInput())
        expect(await press('ArrowRight')).toBe(false)
        expect(item('C')).toHaveFocus()
      },
    )

    it('moves the group from a text input that is aria-disabled', async () => {
      await render(
        <FieldGroup field={<input type="text" defaultValue="abc" aria-disabled="true" />} />,
      )
      await focus(textInput())
      textInput().setSelectionRange(1, 1)
      expect(await press('ArrowRight')).toBe(false)
      expect(item('C')).toHaveFocus()
    })

    it('selects the text of a text field that receives focus', async () => {
      await render(<FieldGroup field={<input type="text" defaultValue="abc" />} />)
      textInput().setSelectionRange(1, 1)
      await focus(textInput())
      expect([textInput().selectionStart, textInput().selectionEnd]).toEqual([0, 3])
    })
  })

  describe('order and prop: onMapChange', () => {
    it('follows DOM order across wrappers and fragments', async () => {
      await render(
        <Composite.Root data-testid="root">
          <div>
            <Composite.Item data-testid="item-A">A</Composite.Item>
          </div>
          <React.Fragment>
            <Composite.Item data-testid="item-B">B</Composite.Item>
            <span>
              <span>
                <Composite.Item data-testid="item-C">C</Composite.Item>
              </span>
            </span>
          </React.Fragment>
          <Composite.Item data-testid="item-D">D</Composite.Item>
        </Composite.Root>,
      )
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('B')).toHaveFocus()
      await press('ArrowRight')
      expect(item('C')).toHaveFocus()
      await press('ArrowRight')
      expect(item('D')).toHaveFocus()
    })

    it('reserves an explicit index and numbers the other items around it', async () => {
      const onMapChange = vi.fn()
      await render(
        <Group rootProps={{ onMapChange, loopFocus: false }} itemProps={{ B: { index: 0 } }} />,
      )
      await settle()
      const map = onMapChange.mock.lastCall![0]
      expect(map.get(item('B')).index).toBe(0)
      expect(map.get(item('A')).index).toBe(1)
      expect(map.get(item('C')).index).toBe(2)
      expect(tabStops()).toEqual(['B'])
      await focus(item('B'))
      await press('ArrowRight')
      expect(item('A')).toHaveFocus()
    })

    it('re-indexes a moved group of items', async () => {
      const { setProps } = await render(
        <Sections order={['X', 'Y']} rootProps={{ loopFocus: false }} />,
      )
      await focus(item('Y2'))
      expect(await press('ArrowRight')).toBe(true)
      expect(item('Y2')).toHaveFocus()
      await setProps({ order: ['Y', 'X'] })
      await settle()
      await focus(item('Y2'))
      expect(await press('ArrowRight')).toBe(false)
      expect(item('X1')).toHaveFocus()
    })

    it('publishes one entry per item in DOM order with the index, disabled, focusableWhenDisabled and metadata', async () => {
      const onMapChange = vi.fn()
      const metadata = { id: 'c' }
      await render(
        <Group
          rootProps={{ onMapChange }}
          itemProps={{ B: { disabled: true, focusableWhenDisabled: false }, C: { metadata } }}
        />,
      )
      await settle()
      const map = onMapChange.mock.lastCall![0]
      expect(Array.from(map.keys())).toEqual([item('A'), item('B'), item('C')])
      expect(map.get(item('A'))).toEqual({
        index: 0,
        disabled: false,
        focusableWhenDisabled: true,
        metadata: undefined,
      })
      expect(map.get(item('B'))).toEqual({
        index: 1,
        disabled: true,
        focusableWhenDisabled: false,
        metadata: undefined,
      })
      expect(map.get(item('C'))).toEqual({
        index: 2,
        disabled: false,
        focusableWhenDisabled: true,
        metadata,
      })
    })

    it('calls the app’s onMapChange before the Root handles the same map', async () => {
      const order: string[] = []
      await render(
        <Group
          rootProps={{
            onMapChange: () => order.push('map'),
            onHighlightedIndexChange: () => order.push('change'),
          }}
          itemProps={{ A: SKIPPED }}
        />,
      )
      await settle()
      expect(tabStops()).toEqual(['B'])
      expect(order.indexOf('map')).not.toBe(-1)
      expect(order.indexOf('map')).toBeLessThan(order.indexOf('change'))
    })

    it('does not loop under a render element whose ref changes every render', async () => {
      const onRender = vi.fn()
      await render(
        <Composite.Root data-testid="root">
          <Composite.Item data-testid="item-A">A</Composite.Item>
          <UnstableRefItem onRender={onRender} />
        </Composite.Root>,
      )
      await settle()
      expect(onRender.mock.calls.length).toBeLessThan(10)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('B')).toHaveFocus()
    })
  })

  describe('server rendering', () => {
    it.each([
      { name: 'defaultHighlightedIndex', rootProps: { defaultHighlightedIndex: 1 } },
      { name: 'highlightedIndex', rootProps: { highlightedIndex: 1 } },
    ])('renders tabindex 0 on the item at $name on the server', async ({ rootProps }) => {
      const { container } = await renderToString(
        <Group rootProps={rootProps} itemProps={{ C: { disabled: true } }} />,
      )
      const at = (label: string) => container.querySelector(`[data-testid="item-${label}"]`)
      expect(at('A')).toHaveAttribute('tabindex', '-1')
      expect(at('B')).toHaveAttribute('tabindex', '0')
      expect(at('C')).toHaveAttribute('tabindex', '-1')
      expect(at('C')).toHaveAttribute('aria-disabled', 'true')
      expect(at('C')).toHaveAttribute('data-disabled')
      expect(at('A')).toHaveAttribute('data-focusable')
      expect(at('A')).toHaveAttribute('data-orientation', 'both')
      const group = container.querySelector('[data-testid="root"]')
      expect(group).toHaveAttribute('data-orientation', 'both')
      expect(group).not.toHaveAttribute('tabindex')
      expect(group).not.toHaveAttribute('role')
    })

    it('renders tabindex -1 on a skipped item at the default index on the server', async () => {
      const { container } = await renderToString(<Group itemProps={{ A: SKIPPED }} />)
      expect(container.querySelector('[data-testid="item-A"]')).toHaveAttribute('tabindex', '-1')
    })

    it('hydrates without a mismatch, a warning or an error, keeping the elements', async () => {
      const { container, hydrate } = await renderToString(
        <Group rootProps={{ defaultHighlightedIndex: 1 }} />,
      )
      const second = container.querySelector('[data-testid="item-B"]')
      await expect(async () => {
        await expect(hydrate).not.toErrorDev()
      }).not.toWarnDev()
      expect(container.querySelector('[data-testid="item-B"]')).toBe(second)
      expect(second).toHaveAttribute('tabindex', '0')
    })

    it('corrects an out-of-range default index after hydration', async () => {
      const { container, hydrate } = await renderToString(
        <Group rootProps={{ defaultHighlightedIndex: 5 }} />,
      )
      expect(container.querySelectorAll('[tabindex="0"]')).toHaveLength(0)
      await hydrate()
      await waitFor(() => {
        expect(container.querySelector('[data-testid="item-A"]')).toHaveAttribute('tabindex', '0')
      })
    })
  })

  describe('development warnings', () => {
    it.each([
      { name: '0', cols: 0 },
      { name: 'a fraction', cols: 1.5 },
      { name: 'a negative number', cols: -2 },
    ])('warns for cols $name and navigates as a flat list', async ({ cols }) => {
      await expect(async () => {
        await render(<Group labels={['A', 'B', 'C', 'D']} rootProps={{ cols }} />)
        await settle()
      }).toWarnDev('cols')
      await focus(item('A'))
      await press('ArrowDown')
      expect(item('B')).toHaveFocus()
    })

    it.each([
      { name: 'itemSizes', rootProps: { itemSizes: [{ width: 2, height: 1 }] } },
      { name: 'dense', rootProps: { dense: true } },
    ])('warns for $name without cols', async ({ name, rootProps }) => {
      await expect(async () => {
        await render(<Group rootProps={rootProps} />)
        await settle()
      }).toWarnDev(name)
    })

    it('warns for itemSizes whose length differs from the number of items', async () => {
      await expect(async () => {
        await render(<Group rootProps={{ cols: 2, itemSizes: [{ width: 1, height: 1 }] }} />)
        await settle()
      }).toWarnDev('itemSizes')
    })

    it('does not warn for a valid grid', async () => {
      await expect(async () => {
        await render(
          <Group
            rootProps={{
              cols: 2,
              dense: true,
              itemSizes: [
                { width: 1, height: 1 },
                { width: 1, height: 1 },
                { width: 2, height: 1 },
              ],
            }}
          />,
        )
        await settle()
      }).not.toWarnDev()
    })
  })

  describe.skipIf(isJSDOM)('tab order with real keys', () => {
    it('is one tab stop from both sides, never the Root', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Group around />)
      await focus(screen.getByTestId('before'))
      await act(async () => browserUser.keyboard('{Tab}'))
      expect(item('A')).toHaveFocus()
      await act(async () => browserUser.keyboard('{ArrowRight}'))
      await waitFor(() => {
        expect(item('B')).toHaveFocus()
      })
      await act(async () => browserUser.keyboard('{Tab}'))
      expect(screen.getByTestId('after')).toHaveFocus()
      await act(async () => browserUser.keyboard('{Shift>}{Tab}{/Shift}'))
      expect(item('B')).toHaveFocus()
      await act(async () => browserUser.keyboard('{Shift>}{Tab}{/Shift}'))
      expect(screen.getByTestId('before')).toHaveFocus()
    })

    it('makes a clicked item the tab stop and starts the next Tab after it', async () => {
      const onHighlightedIndexChange = vi.fn()
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Group around rootProps={{ onHighlightedIndexChange }} />)
      expect(tabStops()).toEqual(['A'])
      await act(async () => browserUser.click(item('B')))
      expect(item('B')).toHaveFocus()
      expect(tabStops()).toEqual(['B'])
      expect(reasons(onHighlightedIndexChange)).toEqual(['focus-in'])
      await act(async () => browserUser.keyboard('{Tab}'))
      expect(screen.getByTestId('after')).toHaveFocus()
    })

    it('shows the focus ring on the item an arrow key moved to', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<Group around />)
      await focus(screen.getByTestId('before'))
      await act(async () => browserUser.keyboard('{Tab}'))
      await act(async () => browserUser.keyboard('{ArrowRight}'))
      await waitFor(() => {
        expect(item('B')).toHaveFocus()
      })
      expect(item('B').matches(':focus-visible')).toBe(true)
    })
  })

  describe.skipIf(isJSDOM)('fields with real keys', () => {
    it.each(['email', 'number', 'date', 'range'])(
      'leaves all four arrows to an input of type %s',
      async (type) => {
        const onHighlightedIndexChange = vi.fn()
        const { userEvent: browserUser } = await import('vitest/browser')
        await render(
          <FieldGroup
            field={<input type={type} defaultValue={type === 'email' ? 'a@b.c' : undefined} />}
            rootProps={{ onHighlightedIndexChange }}
          />,
        )
        await focus(textInput())
        onHighlightedIndexChange.mockClear()
        for (const key of ['{ArrowRight}', '{ArrowLeft}', '{ArrowDown}', '{ArrowUp}']) {
          await act(async () => browserUser.keyboard(key))
          await settle()
          expect(textInput()).toHaveFocus()
        }
        expect(onHighlightedIndexChange).not.toHaveBeenCalled()
      },
    )

    it('selects the text of a field an arrow key moves to, and a click places the caret', async () => {
      const { userEvent: browserUser } = await import('vitest/browser')
      await render(<FieldGroup field={<input type="text" defaultValue="hello" />} />)
      await focus(item('A'))
      await act(async () => browserUser.keyboard('{ArrowRight}'))
      await waitFor(() => {
        expect(textInput()).toHaveFocus()
      })
      expect([textInput().selectionStart, textInput().selectionEnd]).toEqual([0, 5])

      await focus(item('A'))
      await act(async () => browserUser.click(textInput()))
      expect(textInput()).toHaveFocus()
      expect(textInput().selectionStart).toBe(textInput().selectionEnd)
    })
  })

  describe.skipIf(isJSDOM)('scrolling', () => {
    const horizontal = {
      style: { display: 'flex', overflow: 'auto', width: 100 },
    }
    const wide = { style: { flex: '0 0 80px', height: 20 } }
    const labels = ['A', 'B', 'C', 'D']
    const itemProps = { A: wide, B: wide, C: wide, D: wide }

    it('scrolls the moved-to item into view horizontally in ltr', async () => {
      await render(<Group labels={labels} rootProps={horizontal} itemProps={itemProps} />)
      expect(root().scrollLeft).toBe(0)
      await focus(item('A'))
      for (let step = 0; step < 3; step += 1) {
        await press('ArrowRight')
      }
      expect(item('D')).toHaveFocus()
      expect(root().scrollLeft).toBeGreaterThan(0)
      const box = root().getBoundingClientRect()
      expect(item('D').getBoundingClientRect().right).toBeLessThanOrEqual(box.right + 1)
    })

    it('scrolls the moved-to item into view horizontally in rtl', async () => {
      await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <Group labels={labels} rootProps={horizontal} itemProps={itemProps} />
          </div>
        </DirectionProvider>,
      )
      expect(root().scrollLeft).toBe(0)
      await focus(item('A'))
      for (let step = 0; step < 3; step += 1) {
        await press('ArrowLeft')
      }
      expect(item('D')).toHaveFocus()
      expect(root().scrollLeft).toBeLessThan(0)
      const box = root().getBoundingClientRect()
      expect(item('D').getBoundingClientRect().left).toBeGreaterThanOrEqual(box.left - 1)
    })

    it('scrolls the moved-to item into view vertically', async () => {
      const tall = { style: { height: 80, flex: '0 0 auto' } }
      await render(
        <Group
          labels={labels}
          rootProps={{
            orientation: 'vertical',
            style: { display: 'flex', flexDirection: 'column', overflow: 'auto', height: 100 },
          }}
          itemProps={{ A: tall, B: tall, C: tall, D: tall }}
        />,
      )
      expect(root().scrollTop).toBe(0)
      await focus(item('A'))
      for (let step = 0; step < 3; step += 1) {
        await press('ArrowDown')
      }
      expect(item('D')).toHaveFocus()
      expect(root().scrollTop).toBeGreaterThan(0)
      const box = root().getBoundingClientRect()
      expect(item('D').getBoundingClientRect().bottom).toBeLessThanOrEqual(box.bottom + 1)
    })
  })

  describe.skipIf(isJSDOM)('visibility', () => {
    it('skips an item hidden with display none at key time', async () => {
      await render(<Group itemProps={{ B: { style: { display: 'none' } } }} />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('C')).toHaveFocus()
    })

    it('keeps the tab stop on a first item hidden by a class until the first key moves it', async () => {
      await render(
        <div>
          <style>{'.hidden-item { display: none; }'}</style>
          <Group itemProps={{ A: { className: 'hidden-item' } }} />
        </div>,
      )
      expect(getComputedStyle(item('A')).display).toBe('none')
      await settle()
      expect(tabStops()).toEqual(['A'])
      await press('ArrowRight', {}, root())
      expect(tabStops()).toEqual(['B'])
      expect(item('B')).toHaveFocus()
    })
  })
})
