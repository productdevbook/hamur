import { describe, expect, it, vi } from 'vitest'
import { createRenderer } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import {
  TestSplitter,
  focus,
  panel,
  percentText,
  root,
  separator,
  separators,
  values,
  wait,
  keyDown,
} from './fixtures'

/**
 * Splitter.Separator: the separator role and its value attributes, the range every panel's
 * constraints allow, the primary panel, names and the unnamed warning, value text, the data
 * attributes, `disabled` and orientation changes. Decisions 5, 6, 7, 20 and the Separator table of
 * `docs/design/log/splitter.md`; 5.3 and 5.10 of `splitter-research.md`.
 */

const THREE = {
  panels: ['a', { value: 'b', props: { minSize: 15 } }, { value: 'c', props: { minSize: 10 } }],
  rootProps: { defaultValue: { a: 20, b: 50, c: 30 } },
}

describe('<Splitter.Separator />', () => {
  const { render } = createRenderer()

  describe('semantics', () => {
    it('is a focusable separator with the primary panel’s values and the line’s orientation', async () => {
      await render(<TestSplitter />)
      expect(screen.getByRole('separator')).toBe(separator())
      expect(separator()).toHaveAttribute('tabindex', '0')
      expect(separator()).toHaveAttribute('aria-orientation', 'vertical')
      expect(separator()).toHaveAttribute('aria-valuenow', '50')
      expect(separator()).toHaveAttribute('aria-valuemin', '0')
      expect(separator()).toHaveAttribute('aria-valuemax', '100')
      expect(separator()).toHaveAttribute('aria-valuetext', percentText(50))
    })

    it('has aria-orientation="horizontal" in a vertical Root', async () => {
      await render(<TestSplitter rootProps={{ orientation: 'vertical' }} />)
      expect(separator()).toHaveAttribute('aria-orientation', 'horizontal')
      expect(separator()).toHaveAttribute('data-orientation', 'horizontal')
    })

    it('sets data-orientation to the line, not the layout', async () => {
      await render(<TestSplitter />)
      expect(root()).toHaveAttribute('data-orientation', 'horizontal')
      expect(separator()).toHaveAttribute('data-orientation', 'vertical')
    })

    it('points aria-controls at the primary panel’s id', async () => {
      await render(<TestSplitter />)
      expect(panel('a').id).not.toBe('')
      expect(separator()).toHaveAttribute('aria-controls', panel('a').id)
    })

    it('points aria-controls at an id the app gives the panel', async () => {
      await render(<TestSplitter panels={[{ value: 'a', props: { id: 'navigation' } }, 'b']} />)
      expect(panel('a')).toHaveAttribute('id', 'navigation')
      expect(separator()).toHaveAttribute('aria-controls', 'navigation')
    })

    it('sets touch-action: none inline', async () => {
      await render(<TestSplitter />)
      expect(separator().style.touchAction).toBe('none')
    })

    it('swaps aria-orientation and keeps the layout when the Root’s orientation changes', async () => {
      const { setProps } = await render(
        <TestSplitter rootProps={{ defaultValue: { a: 30, b: 70 } }} />,
      )
      expect(separator()).toHaveAttribute('aria-orientation', 'vertical')
      await setProps({ rootProps: { defaultValue: { a: 30, b: 70 }, orientation: 'vertical' } })
      expect(root()).toHaveAttribute('data-orientation', 'vertical')
      expect(separator()).toHaveAttribute('aria-orientation', 'horizontal')
      expect(separator()).toHaveAttribute('aria-valuenow', '30')
    })
  })

  describe('range', () => {
    it.each([
      {
        name: 'minSize and maxSize of the primary panel',
        a: { minSize: 20, maxSize: 70 },
        b: {},
        min: '20',
        max: '70',
      },
      { name: 'the other panel’s minSize', a: {}, b: { minSize: 40 }, min: '0', max: '60' },
      { name: 'the other panel’s maxSize', a: {}, b: { maxSize: 70 }, min: '30', max: '100' },
      {
        name: 'collapsedSize when the primary panel is collapsible',
        a: { minSize: 20, collapsible: true },
        b: {},
        min: '0',
        max: '100',
      },
      {
        name: 'a collapsedSize above 0',
        a: { minSize: 20, collapsible: true, collapsedSize: 5 },
        b: {},
        min: '5',
        max: '100',
      },
    ])('takes aria-valuemin and aria-valuemax from $name', async ({ a, b, min, max }) => {
      await render(
        <TestSplitter
          panels={[
            { value: 'a', props: a },
            { value: 'b', props: b },
          ]}
        />,
      )
      expect(separator()).toHaveAttribute('aria-valuemin', min)
      expect(separator()).toHaveAttribute('aria-valuemax', max)
    })

    it('gives the second of three separators its own panel’s range', async () => {
      await render(<TestSplitter {...THREE} />)
      expect(separator(1)).toHaveAttribute('aria-controls', panel('b').id)
      expect(separator(1)).toHaveAttribute('aria-valuenow', '50')
      expect(separator(1)).toHaveAttribute('aria-valuemin', '15')
      expect(separator(1)).toHaveAttribute('aria-valuemax', '70')
    })

    it('gives the first of three separators the range the cascade over every panel allows', async () => {
      await render(<TestSplitter {...THREE} />)
      expect(separator(0)).toHaveAttribute('aria-valuenow', '20')
      expect(separator(0)).toHaveAttribute('aria-valuemin', '0')
      expect(separator(0)).toHaveAttribute('aria-valuemax', '75')
    })

    it.each([
      { name: 'step 1', step: 1, now: '33' },
      { name: 'step 0.5', step: 0.5, now: '33.3' },
      { name: 'step 0.25', step: 0.25, now: '33.34' },
    ])('rounds aria-valuenow to the decimals of $name', async ({ step, now }) => {
      await render(<TestSplitter rootProps={{ step, defaultValue: { a: 33.34, b: 66.66 } }} />)
      expect(separator()).toHaveAttribute('aria-valuenow', now)
    })

    it.each([
      {
        name: 'data-at-min at the smallest size',
        size: 20,
        present: 'data-at-min',
        absent: 'data-at-max',
      },
      {
        name: 'data-at-max at the largest size',
        size: 70,
        present: 'data-at-max',
        absent: 'data-at-min',
      },
    ])('sets $name of the primary panel', async ({ size, present, absent }) => {
      await render(
        <TestSplitter
          panels={[{ value: 'a', props: { minSize: 20, maxSize: 70 } }, 'b']}
          rootProps={{ defaultValue: { a: size, b: 100 - size } }}
        />,
      )
      expect(separator()).toHaveAttribute(present)
      expect(separator()).not.toHaveAttribute(absent)
    })

    it('sets neither data-at-min nor data-at-max inside the range', async () => {
      await render(
        <TestSplitter panels={[{ value: 'a', props: { minSize: 20, maxSize: 70 } }, 'b']} />,
      )
      expect(separator()).not.toHaveAttribute('data-at-min')
      expect(separator()).not.toHaveAttribute('data-at-max')
    })
  })

  describe('prop: primaryPanel', () => {
    it('reports the panel after it with primaryPanel="after"', async () => {
      await render(
        <TestSplitter
          rootProps={{ defaultValue: { a: 30, b: 70 } }}
          separatorProps={{ 0: { primaryPanel: 'after' } }}
        />,
      )
      expect(separator()).toHaveAttribute('aria-valuenow', '70')
      expect(separator()).toHaveAttribute('aria-controls', panel('b').id)
      expect(separator()).toHaveAccessibleName('Panel B')
    })

    it('shrinks the panel after it to its smallest size on Home with primaryPanel="after"', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <TestSplitter
          panels={['a', { value: 'b', props: { minSize: 20 } }]}
          rootProps={{ defaultValue: { a: 30, b: 70 }, onValueChange }}
          separatorProps={{ 0: { primaryPanel: 'after' } }}
        />,
      )
      expect(separator()).toHaveAttribute('aria-valuenow', '70')
      await focus(separator())
      await user.keyboard('{Home}')
      expect(values(onValueChange)).toEqual([{ a: 80, b: 20 }])
      expect(separator()).toHaveAttribute('aria-valuenow', '20')
    })
  })

  describe('name', () => {
    it('takes its name from the primary panel’s aria-label', async () => {
      await render(<TestSplitter />)
      expect(separator()).toHaveAccessibleName('Panel A')
    })

    it('takes its name from the primary panel’s aria-labelledby', async () => {
      await render(
        <div>
          <h2 id="navigation-heading">Navigation</h2>
          <TestSplitter
            labels={false}
            panels={[{ value: 'a', props: { 'aria-labelledby': 'navigation-heading' } }, 'b']}
          />
        </div>,
      )
      expect(separator()).toHaveAccessibleName('Navigation')
    })

    it('keeps the name its own aria-label gives it', async () => {
      await render(<TestSplitter separatorProps={{ 0: { 'aria-label': 'Resize sidebar' } }} />)
      expect(separator()).toHaveAccessibleName('Resize sidebar')
    })

    it('warns in development when neither it nor its primary panel is named', async () => {
      await expect(async () => {
        await render(<TestSplitter labels={false} />)
        await wait(20)
      }).toWarnDev('Splitter')
    })

    it('does not warn when its primary panel is named', async () => {
      await expect(async () => {
        await render(<TestSplitter />)
        await wait(20)
      }).not.toWarnDev()
    })
  })

  describe('prop: getAriaValueText', () => {
    it('sets aria-valuetext from the formatted value and the size', async () => {
      const getAriaValueText = vi.fn(
        (formattedValue: string, value: number) => `${value} percent (${formattedValue})`,
      )
      await render(<TestSplitter separatorProps={{ 0: { getAriaValueText } }} />)
      expect(separator()).toHaveAttribute('aria-valuetext', `50 percent (${percentText(50)})`)
      expect(getAriaValueText).toHaveBeenCalledWith(percentText(50), 50)
    })

    it('formats the default value text with the Root’s locale', async () => {
      await render(<TestSplitter rootProps={{ locale: 'de-DE' }} />)
      expect(separator()).toHaveAttribute('aria-valuetext', percentText(50, 'de-DE'))
    })
  })

  describe('prop: disabled', () => {
    it('makes only that Separator static', async () => {
      await render(<TestSplitter {...THREE} separatorProps={{ 0: { disabled: true } }} />)
      expect(separators()).toHaveLength(2)
      expect(separator(0)).toHaveAttribute('role', 'separator')
      expect(separator(0)).toHaveAttribute('aria-orientation', 'vertical')
      expect(separator(0)).toHaveAttribute('data-disabled')
      expect(separator(0)).not.toHaveAttribute('tabindex')
      expect(separator(0)).not.toHaveAttribute('aria-valuenow')
      expect(separator(0)).not.toHaveAttribute('aria-valuemin')
      expect(separator(0)).not.toHaveAttribute('aria-valuemax')
      expect(separator(0)).not.toHaveAttribute('aria-controls')
      expect(separator(1)).toHaveAttribute('tabindex', '0')
      expect(separator(1)).toHaveAttribute('aria-valuenow', '50')
      expect(separator(1)).not.toHaveAttribute('data-disabled')
    })

    it('does not move on a key while the other Separator does', async () => {
      const onValueChange = vi.fn()
      await render(
        <TestSplitter
          {...THREE}
          rootProps={{ ...THREE.rootProps, onValueChange }}
          separatorProps={{ 0: { disabled: true } }}
        />,
      )
      await keyDown(separator(0), 'ArrowRight')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(panel('a').style.flexGrow).toBe('20')
      await keyDown(separator(1), 'ArrowRight')
      expect(values(onValueChange)).toEqual([{ a: 20, b: 51, c: 29 }])
    })
  })
})
