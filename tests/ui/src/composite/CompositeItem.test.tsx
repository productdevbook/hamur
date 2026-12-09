import { describe, expect, it, vi } from 'vitest'
import { Composite } from '@base-ui/react/composite'
import { createRenderer } from '#test-utils'
import { fireEvent } from '@mui/internal-test-utils'
import { ControlledGroup, Group, focus, item, press, root, tabStops } from './fixtures'

const SKIPPED = { disabled: true, focusableWhenDisabled: false }

const names = (element: HTMLElement) =>
  element
    .getAttributeNames()
    .filter((name) => name !== 'tabindex')
    .toSorted()

/**
 * Composite.Item: the roving `tabindex`, the state and data attributes, `render`, `className` and
 * `style`, and disabled items (focusable, skipped, native, an app's own `aria-disabled`, every item
 * skipped). Decisions 29 to 32 and 44, and the "Disabled items" and Neutral test suite sections
 * (groups 1, 2 and 7) of `docs/design/log/composite.md`.
 */
describe('<Composite.Item />', () => {
  const { render } = createRenderer()

  describe('markup', () => {
    it('renders a div with tabindex 0 on the first item and -1 on the others', async () => {
      await render(<Group />)
      expect(item('A').tagName).toBe('DIV')
      expect(item('A')).toHaveAttribute('tabindex', '0')
      expect(item('B')).toHaveAttribute('tabindex', '-1')
      expect(item('C')).toHaveAttribute('tabindex', '-1')
    })

    it('replaces the app’s tabIndex with the roving one', async () => {
      await render(<Group itemProps={{ A: { tabIndex: -1 }, B: { tabIndex: 0 } }} />)
      expect(item('A')).toHaveAttribute('tabindex', '0')
      expect(item('B')).toHaveAttribute('tabindex', '-1')
    })

    it('writes no role, aria-hidden or inert, and passes the app’s role through', async () => {
      await render(<Group itemProps={{ B: { role: 'option' } }} />)
      expect(item('A')).not.toHaveAttribute('role')
      expect(item('B')).toHaveAttribute('role', 'option')
      for (const label of ['A', 'B', 'C']) {
        expect(item(label)).not.toHaveAttribute('aria-hidden')
        expect(item(label)).not.toHaveAttribute('inert')
      }
    })

    it('renders the element render gives, keeping the roving tabindex', async () => {
      await render(<Group itemProps={{ A: { render: <button type="button" /> } }} />)
      expect(item('A').tagName).toBe('BUTTON')
      expect(item('A')).toHaveAttribute('tabindex', '0')
      expect(item('A')).toHaveTextContent('A')
    })

    it('applies className and style', async () => {
      await render(<Group itemProps={{ A: { className: 'custom', style: { color: 'red' } } }} />)
      expect(item('A')).toHaveClass('custom')
      expect(item('A').style.color).toBe('red')
    })
  })

  describe('state and data attributes', () => {
    it.each([
      { name: 'both', orientation: undefined, expected: 'both' },
      { name: 'horizontal', orientation: 'horizontal', expected: 'horizontal' },
      { name: 'vertical', orientation: 'vertical', expected: 'vertical' },
    ])('writes data-orientation $name from the Root', async ({ orientation, expected }) => {
      await render(<Group rootProps={{ orientation }} />)
      expect(item('A')).toHaveAttribute('data-orientation', expected)
      expect(item('C')).toHaveAttribute('data-orientation', expected)
    })

    it('writes data-focusable by default and no data-disabled or aria-disabled', async () => {
      await render(<Group />)
      expect(item('A')).toHaveAttribute('data-focusable')
      expect(item('A')).not.toHaveAttribute('data-disabled')
      expect(item('A')).not.toHaveAttribute('aria-disabled')
    })

    it('writes aria-disabled and data-disabled, never the native disabled attribute', async () => {
      await render(
        <Group itemProps={{ A: { disabled: true, render: <button type="button" /> } }} />,
      )
      expect(item('A')).toHaveAttribute('aria-disabled', 'true')
      expect(item('A')).toHaveAttribute('data-disabled')
      expect(item('A')).toHaveAttribute('data-focusable')
      expect(item('A')).not.toHaveAttribute('disabled')
    })

    it('drops data-focusable with focusableWhenDisabled false', async () => {
      await render(<Group itemProps={{ B: SKIPPED, C: { focusableWhenDisabled: false } }} />)
      expect(item('B')).not.toHaveAttribute('data-focusable')
      expect(item('B')).toHaveAttribute('data-disabled')
      expect(item('B')).toHaveAttribute('aria-disabled', 'true')
      expect(item('C')).not.toHaveAttribute('data-focusable')
      expect(item('C')).not.toHaveAttribute('data-disabled')
      expect(item('A')).toHaveAttribute('data-focusable')
    })

    it('writes no attribute that marks the tab stop', async () => {
      await render(<Group />)
      expect(names(item('A'))).toEqual(names(item('B')))
      expect(item('A')).not.toHaveAttribute('data-highlighted')
      expect(item('A')).not.toHaveAttribute('data-active')
    })

    it('passes disabled, focusable and orientation to a render function', async () => {
      await render(
        <Group
          rootProps={{ orientation: 'vertical' }}
          itemProps={{
            B: {
              ...SKIPPED,
              render: (props: any, state: any) => (
                <section
                  {...props}
                  data-state={JSON.stringify([state.disabled, state.focusable, state.orientation])}
                />
              ),
            },
          }}
        />,
      )
      expect(item('B').tagName).toBe('SECTION')
      expect(item('B')).toHaveAttribute('data-state', '[true,false,"vertical"]')
    })

    it('passes the state to a className function', async () => {
      await render(
        <Group
          itemProps={{
            A: {
              disabled: true,
              className: (state: any) =>
                `${state.disabled ? 'off' : 'on'} ${state.focusable ? 'reachable' : 'skipped'} ${state.orientation}`,
            },
          }}
        />,
      )
      expect(item('A')).toHaveClass('off')
      expect(item('A')).toHaveClass('reachable')
      expect(item('A')).toHaveClass('both')
    })
  })

  describe('disabled items', () => {
    it('reaches a disabled item that stays focusable with the arrow keys', async () => {
      await render(<Group itemProps={{ B: { disabled: true } }} />)
      await focus(item('A'))
      expect(await press('ArrowRight')).toBe(false)
      expect(item('B')).toHaveFocus()
      expect(tabStops()).toEqual(['B'])
    })

    it('skips a disabled item with focusableWhenDisabled false', async () => {
      await render(<Group itemProps={{ B: SKIPPED }} />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('C')).toHaveFocus()
      await press('ArrowLeft')
      expect(item('A')).toHaveFocus()
    })

    it('lets a disabled focusable item hold the starting tab stop', async () => {
      await render(
        <Group rootProps={{ defaultHighlightedIndex: 1 }} itemProps={{ B: { disabled: true } }} />,
      )
      expect(tabStops()).toEqual(['B'])
    })

    it('renders tabindex -1 on a skipped item even at the highlighted index', async () => {
      await render(<ControlledGroup initial={1} itemProps={{ B: SKIPPED }} />)
      expect(item('B')).toHaveAttribute('tabindex', '-1')
    })

    it('skips an item rendered with the native disabled attribute', async () => {
      await render(
        <Group
          itemProps={{
            A: { render: <button type="button" /> },
            B: { render: <button type="button" disabled /> },
            C: { render: <button type="button" /> },
          }}
        />,
      )
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('C')).toHaveFocus()
    })

    it('skips a natively disabled item even when disabledIndices leaves it out', async () => {
      await render(
        <Group
          rootProps={{ disabledIndices: [] }}
          itemProps={{
            A: { render: <button type="button" /> },
            B: { render: <button type="button" disabled /> },
            C: { render: <button type="button" /> },
          }}
        />,
      )
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('C')).toHaveFocus()
    })

    it('keeps an item with the app’s own aria-disabled and no disabled prop focusable', async () => {
      await render(<Group itemProps={{ B: { 'aria-disabled': 'true' } }} />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('B')).toHaveFocus()
    })

    it('lets the Root’s disabledIndices win over the derived list', async () => {
      await render(<Group rootProps={{ disabledIndices: [1] }} />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('C')).toHaveFocus()
    })

    it('reaches a skipped item that the Root’s disabledIndices leaves out', async () => {
      await render(<Group rootProps={{ disabledIndices: [] }} itemProps={{ B: SKIPPED }} />)
      await focus(item('A'))
      await press('ArrowRight')
      expect(item('B')).toHaveFocus()
    })

    it('moves nothing, throws nothing and has no tab stop when every item is skipped', async () => {
      const onHighlightedIndexChange = vi.fn()
      await render(
        <Group
          rootProps={{ onHighlightedIndexChange }}
          itemProps={{ A: SKIPPED, B: SKIPPED, C: SKIPPED }}
        />,
      )
      expect(tabStops()).toEqual([])
      expect(await press('ArrowRight', {}, root())).toBe(true)
      expect(await press('ArrowDown', {}, root())).toBe(true)
      expect(tabStops()).toEqual([])
      expect(onHighlightedIndexChange.mock.calls.every((call) => call[1].reason === 'none')).toBe(
        true,
      )
    })

    it('prevents mousedown on a skipped item only', async () => {
      await render(<Group itemProps={{ A: { disabled: true }, B: SKIPPED }} />)
      expect(await fireEvent.mouseDown(item('B'))).toBe(false)
      expect(await fireEvent.mouseDown(item('A'))).toBe(true)
      expect(await fireEvent.mouseDown(item('C'))).toBe(true)
    })

    it('runs the app’s handlers on a disabled item', async () => {
      const onClick = vi.fn()
      const { user } = await render(<Group itemProps={{ B: { disabled: true, onClick } }} />)
      await user.click(item('B'))
      expect(onClick).toHaveBeenCalledTimes(1)
    })
  })

  describe('outside a Root', () => {
    it('throws the missing-context error', async () => {
      await expect(render(<Composite.Item>alone</Composite.Item>)).rejects.toThrow('Base UI')
    })
  })
})
