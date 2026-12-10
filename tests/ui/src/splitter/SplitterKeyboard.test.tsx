import { describe, expect, it, vi } from 'vitest'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer } from '#test-utils'
import { fireEvent } from '@mui/internal-test-utils'
import {
  TestSplitter,
  focus,
  panel,
  percentText,
  reasons,
  separator,
  sizeOf,
  values,
  keyDown,
} from './fixtures'

/**
 * Splitter keyboard and collapse: arrows on the layout axis by `step` and `largeStep`, Page Up and
 * Page Down, Home and End to the reachable bounds, RTL, Enter and double-click collapsing and
 * restoring, `inert` on a panel collapsed to 0, the controlled `value`, `cancel()` and the
 * keyboard and pointer reasons. Decisions 2, 6, 8, 9, 10, 13 and 19 of
 * `docs/design/log/splitter.md`; 5.4, 5.5 and 5.10 of `splitter-research.md`.
 */

const COLLAPSIBLE = { value: 'a', props: { collapsible: true, minSize: 20 } }

describe('Splitter keyboard', () => {
  const { render } = createRenderer()

  async function setup(props: Record<string, any> = {}) {
    const onValueChange = vi.fn()
    const onValueCommitted = vi.fn()
    const result = await render(
      <TestSplitter
        {...props}
        rootProps={{ onValueChange, onValueCommitted, ...props.rootProps }}
      />,
    )
    expect(onValueChange).not.toHaveBeenCalled()
    await focus(separator())
    return { ...result, onValueChange, onValueCommitted }
  }

  describe('arrows', () => {
    it('ArrowRight moves a vertical separator right by step and commits the change', async () => {
      const { user, onValueChange, onValueCommitted } = await setup()
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
      await user.keyboard('{ArrowRight}')
      expect(values(onValueChange)).toEqual([{ a: 51, b: 49 }])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(values(onValueCommitted)).toEqual([{ a: 51, b: 49 }])
      expect(reasons(onValueCommitted)).toEqual(['keyboard'])
      expect(separator()).toHaveAttribute('aria-valuenow', '51')
      expect(separator()).toHaveAttribute('aria-valuetext', percentText(51))
      expect(sizeOf('a')).toBe(51)
      expect(sizeOf('b')).toBe(49)
    })

    it.each([
      { name: 'ArrowLeft by step', keys: '{ArrowLeft}', a: 49 },
      { name: 'Shift+ArrowRight by largeStep', keys: '{Shift>}{ArrowRight}{/Shift}', a: 60 },
      { name: 'Shift+ArrowLeft by largeStep', keys: '{Shift>}{ArrowLeft}{/Shift}', a: 40 },
    ])('moves the line with $name in a horizontal Root', async ({ keys, a }) => {
      const { user, onValueChange } = await setup()
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
      await user.keyboard(keys)
      expect(values(onValueChange)).toEqual([{ a, b: 100 - a }])
    })

    it.each([
      { name: 'ArrowDown by step', keys: '{ArrowDown}', a: 51 },
      { name: 'ArrowUp by step', keys: '{ArrowUp}', a: 49 },
      { name: 'Shift+ArrowDown by largeStep', keys: '{Shift>}{ArrowDown}{/Shift}', a: 60 },
    ])('moves the line with $name in a vertical Root', async ({ keys, a }) => {
      const { user, onValueChange } = await setup({ rootProps: { orientation: 'vertical' } })
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
      await user.keyboard(keys)
      expect(values(onValueChange)).toEqual([{ a, b: 100 - a }])
    })

    it.each([
      { name: 'ArrowUp in a horizontal Root', orientation: 'horizontal', key: '{ArrowUp}' },
      { name: 'ArrowDown in a horizontal Root', orientation: 'horizontal', key: '{ArrowDown}' },
      { name: 'ArrowLeft in a vertical Root', orientation: 'vertical', key: '{ArrowLeft}' },
      { name: 'ArrowRight in a vertical Root', orientation: 'vertical', key: '{ArrowRight}' },
    ])('does nothing on $name', async ({ orientation, key }) => {
      const { user, onValueChange } = await setup({ rootProps: { orientation } })
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
      await user.keyboard(key)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
    })

    it.each([
      {
        name: 'ArrowLeft moves the line left, growing the panel on the right',
        key: '{ArrowLeft}',
        a: 51,
      },
      { name: 'ArrowRight moves the line right, shrinking it', key: '{ArrowRight}', a: 49 },
    ])('in RTL, $name', async ({ key, a }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <div dir="rtl">
            <TestSplitter rootProps={{ onValueChange }} />
          </div>
        </DirectionProvider>,
      )
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
      await focus(separator())
      await user.keyboard(key)
      expect(values(onValueChange)).toEqual([{ a, b: 100 - a }])
    })

    it('moves by the Root’s step and largeStep', async () => {
      const { user, onValueChange } = await setup({ rootProps: { step: 5, largeStep: 25 } })
      await user.keyboard('{ArrowRight}')
      await user.keyboard('{Shift>}{ArrowLeft}{/Shift}')
      expect(values(onValueChange)).toEqual([
        { a: 55, b: 45 },
        { a: 30, b: 70 },
      ])
    })

    it('commits each key press', async () => {
      const { user, onValueCommitted } = await setup()
      await user.keyboard('{ArrowRight}{ArrowRight}{ArrowRight}')
      expect(values(onValueCommitted)).toEqual([
        { a: 51, b: 49 },
        { a: 52, b: 48 },
        { a: 53, b: 47 },
      ])
    })

    it('passes the Separator as eventDetails.trigger', async () => {
      const { user, onValueChange } = await setup()
      await user.keyboard('{ArrowRight}')
      expect(onValueChange.mock.calls[0][1].trigger).toBe(separator())
    })

    it('does not call onValueChange at the end of the range', async () => {
      const { user, onValueChange } = await setup({
        panels: [{ value: 'a', props: { maxSize: 50 } }, 'b'],
      })
      expect(separator()).toHaveAttribute('data-at-max')
      await user.keyboard('{ArrowRight}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowLeft}')
      expect(values(onValueChange)).toEqual([{ a: 49, b: 51 }])
    })

    it.each([
      { name: 'Escape', key: '{Escape}' },
      { name: 'F6', key: '{F6}' },
    ])('does nothing on $name', async ({ key }) => {
      const { user, onValueChange } = await setup()
      await user.keyboard(key)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
    })

    it('handles no keys on a panel', async () => {
      const onValueChange = vi.fn()
      await render(<TestSplitter actions rootProps={{ onValueChange }} />)
      await keyDown(panel('a'), 'ArrowRight')
      await keyDown(panel('a'), 'Home')
      expect(onValueChange).not.toHaveBeenCalled()
      await keyDown(separator(), 'ArrowRight')
      expect(values(onValueChange)).toEqual([{ a: 51, b: 49 }])
    })
  })

  describe('Page Up, Page Down, Home and End', () => {
    it.each([
      { name: 'Page Up grows the primary panel by largeStep', key: '{PageUp}', a: 60 },
      { name: 'Page Down shrinks it by largeStep', key: '{PageDown}', a: 40 },
    ])('$name', async ({ key, a }) => {
      const { user, onValueChange } = await setup()
      await user.keyboard(key)
      expect(values(onValueChange)).toEqual([{ a, b: 100 - a }])
    })

    it('Page Up grows the panel after with primaryPanel="after"', async () => {
      const { user, onValueChange } = await setup({
        separatorProps: { 0: { primaryPanel: 'after' } },
      })
      await user.keyboard('{PageUp}')
      expect(values(onValueChange)).toEqual([{ a: 40, b: 60 }])
    })

    it.each([
      {
        name: 'Home to its minSize',
        key: '{Home}',
        a: { minSize: 20, maxSize: 70 },
        b: {},
        size: 20,
      },
      {
        name: 'End to its maxSize',
        key: '{End}',
        a: { minSize: 20, maxSize: 70 },
        b: {},
        size: 70,
      },
      {
        name: 'End to what the other panel’s minSize leaves',
        key: '{End}',
        a: {},
        b: { minSize: 40 },
        size: 60,
      },
      {
        name: 'Home to what the other panel’s maxSize leaves',
        key: '{Home}',
        a: {},
        b: { maxSize: 70 },
        size: 30,
      },
      {
        name: 'Home to its collapsedSize when collapsible',
        key: '{Home}',
        a: { minSize: 20, collapsible: true, collapsedSize: 5 },
        b: {},
        size: 5,
      },
    ])('moves the primary panel with $name', async ({ key, a, b, size }) => {
      const { user, onValueChange } = await setup({
        panels: [
          { value: 'a', props: a },
          { value: 'b', props: b },
        ],
      })
      await user.keyboard(key)
      expect(values(onValueChange)).toEqual([{ a: size, b: 100 - size }])
      expect(separator()).toHaveAttribute('aria-valuenow', String(size))
    })
  })

  describe('collapse', () => {
    it('Enter collapses a collapsible primary panel and Enter again restores its previous size', async () => {
      const { user, onValueChange, onValueCommitted } = await setup({
        panels: [COLLAPSIBLE, 'b'],
        rootProps: { defaultValue: { a: 45, b: 55 } },
      })
      expect(panel('a')).not.toHaveAttribute('data-collapsed')
      await user.keyboard('{Enter}')
      expect(sizeOf('a')).toBe(0)
      expect(panel('a')).toHaveAttribute('data-collapsed')
      expect(separator()).toHaveAttribute('aria-valuenow', '0')
      await user.keyboard('{Enter}')
      expect(sizeOf('a')).toBe(45)
      expect(panel('a')).not.toHaveAttribute('data-collapsed')
      expect(values(onValueChange)).toEqual([
        { a: 0, b: 100 },
        { a: 45, b: 55 },
      ])
      expect(reasons(onValueChange)).toEqual(['keyboard', 'keyboard'])
      expect(values(onValueCommitted)).toEqual(values(onValueChange))
    })

    it('Enter collapses to collapsedSize, not to minSize', async () => {
      const { user } = await setup({
        panels: [{ value: 'a', props: { collapsible: true, minSize: 20, collapsedSize: 5 } }, 'b'],
      })
      await user.keyboard('{Enter}')
      expect(sizeOf('a')).toBe(5)
      expect(panel('a')).toHaveAttribute('data-collapsed')
    })

    it('Enter does nothing on a panel that is not collapsible', async () => {
      const { user, onValueChange } = await setup({
        panels: [{ value: 'a', props: { minSize: 20 } }, 'b'],
      })
      await user.keyboard('{Enter}')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(sizeOf('a')).toBe(50)
    })

    it.each([
      { name: 'its minSize without a defaultSize', props: {}, size: 20 },
      { name: 'its defaultSize', props: { defaultSize: 35 }, size: 35 },
    ])('Enter restores a panel collapsed at start to $name', async ({ props, size }) => {
      const { user } = await setup({
        panels: [{ value: 'a', props: { ...COLLAPSIBLE.props, ...props } }, 'b'],
        rootProps: { defaultValue: { a: 0, b: 100 } },
      })
      expect(panel('a')).toHaveAttribute('data-collapsed')
      await user.keyboard('{Enter}')
      expect(sizeOf('a')).toBe(size)
      expect(panel('a')).not.toHaveAttribute('data-collapsed')
    })

    it('a double-click does what Enter does, with reason pointer', async () => {
      const onValueChange = vi.fn()
      const onValueCommitted = vi.fn()
      await render(
        <TestSplitter
          panels={[COLLAPSIBLE, 'b']}
          rootProps={{ defaultValue: { a: 45, b: 55 }, onValueChange, onValueCommitted }}
        />,
      )
      expect(sizeOf('a')).toBe(45)
      await fireEvent.doubleClick(separator())
      expect(sizeOf('a')).toBe(0)
      await fireEvent.doubleClick(separator())
      expect(sizeOf('a')).toBe(45)
      expect(reasons(onValueChange)).toEqual(['pointer', 'pointer'])
      expect(values(onValueCommitted)).toEqual([
        { a: 0, b: 100 },
        { a: 45, b: 55 },
      ])
    })

    it('a double-click does nothing on a panel that is not collapsible', async () => {
      const onValueChange = vi.fn()
      await render(<TestSplitter rootProps={{ onValueChange }} />)
      await fireEvent.doubleClick(separator())
      expect(onValueChange).not.toHaveBeenCalled()
      expect(sizeOf('a')).toBe(50)
    })

    it('makes a panel collapsed to 0 inert and lifts it on restore', async () => {
      const { user } = await setup({ panels: [COLLAPSIBLE, 'b'], actions: true })
      expect(panel('a')).not.toHaveAttribute('inert')
      await user.keyboard('{Enter}')
      expect(panel('a')).toHaveAttribute('inert')
      await user.keyboard('{Enter}')
      expect(panel('a')).not.toHaveAttribute('inert')
    })

    it('keeps a panel collapsed to a collapsedSize above 0 interactive', async () => {
      const { user } = await setup({
        panels: [{ value: 'a', props: { collapsible: true, minSize: 20, collapsedSize: 5 } }, 'b'],
      })
      await user.keyboard('{Enter}')
      expect(panel('a')).toHaveAttribute('data-collapsed')
      expect(panel('a')).not.toHaveAttribute('inert')
    })

    it('makes a panel collapsed at start inert', async () => {
      await render(
        <TestSplitter panels={[COLLAPSIBLE, 'b']} rootProps={{ defaultValue: { a: 0, b: 100 } }} />,
      )
      expect(panel('a')).toHaveAttribute('inert')
      expect(panel('b')).not.toHaveAttribute('inert')
    })
  })

  describe('controlled value and cancel()', () => {
    it('does not move a controlled value the app does not update', async () => {
      const { user, onValueChange } = await setup({ rootProps: { value: { a: 30, b: 70 } } })
      expect(separator()).toHaveAttribute('aria-valuenow', '30')
      await user.keyboard('{ArrowRight}')
      expect(values(onValueChange)).toEqual([{ a: 31, b: 69 }])
      expect(separator()).toHaveAttribute('aria-valuenow', '30')
      expect(sizeOf('a')).toBe(30)
    })

    it('shows a new controlled value without calling onValueChange', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await render(
        <TestSplitter rootProps={{ value: { a: 30, b: 70 }, onValueChange }} />,
      )
      expect(sizeOf('a')).toBe(30)
      await setProps({ rootProps: { value: { a: 45, b: 55 }, onValueChange } })
      expect(sizeOf('a')).toBe(45)
      expect(separator()).toHaveAttribute('aria-valuenow', '45')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('keeps the layout when onValueChange calls cancel()', async () => {
      const onValueChange = vi.fn((_value, eventDetails) => {
        eventDetails.cancel()
      })
      const { user } = await render(<TestSplitter rootProps={{ onValueChange }} />)
      await focus(separator())
      await user.keyboard('{ArrowRight}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
      expect(sizeOf('a')).toBe(50)
    })
  })
})
