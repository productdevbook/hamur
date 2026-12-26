import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { AvailabilityGrid } from '@base-ui/react/availability-grid'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { createRenderer, isJSDOM } from '#test-utils'
import { shadowContainer } from '../neutral/shadow'
import { act, fireEvent, screen } from '@mui/internal-test-utils'
import { afterReset } from '../neutral/formReset'
import { frames, reasons, tick, useWarningClock, values } from '../neutral/timing'
import {
  CELL_HEIGHT,
  RESPONSES,
  Schedule,
  TIMES,
  after,
  before,
  byId,
  cell,
  cells,
  centre,
  click,
  dayButton,
  dayHeader,
  drag,
  focus,
  grid,
  key,
  layout,
  marked,
  plain,
  press,
  range,
  root,
  slotId,
  status,
  tabStops,
  timeButton,
  timeHeader,
} from './fixtures'

/**
 * The behavior tests of AvailabilityGrid. Upstream has no availability grid, so this file is the
 * spec: it is written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * jsdom has no layout, so the fixtures give each cell its box there; the cases that need real
 * layout, scrolling or sticky headers run in a browser only.
 */

describe('<AvailabilityGrid />', () => {
  const { render, renderToString } = createRenderer()

  async function renderGrid(element: any) {
    const result = await render(element)
    layout()
    return result
  }

  describe('markup', () => {
    it('renders a div holding a table with the grid role, its rows and headers', async () => {
      await renderGrid(<Schedule />)

      expect(root().tagName).toBe('DIV')
      expect(grid().tagName).toBe('TABLE')
      expect(grid().querySelectorAll('thead th[scope="col"]')).toHaveLength(3)
      expect(grid().querySelectorAll('tbody tr')).toHaveLength(6)
      expect(grid().querySelectorAll('tbody th[scope="row"]')).toHaveLength(6)
      expect(cells()).toHaveLength(18)
      expect(cells()[0].tagName).toBe('TD')
      expect(dayButton(1)).toHaveAttribute('type', 'button')
      expect(timeButton('09:00')).toHaveAttribute('type', 'button')
    })

    it('writes the day and slot counts on the Root', async () => {
      await renderGrid(<Schedule />)

      expect(root().style.getPropertyValue('--availability-grid-days').trim()).toBe('3')
      expect(root().style.getPropertyValue('--availability-grid-slots').trim()).toBe('6')
      expect(root()).toHaveAttribute('data-touch-mode', 'hold')
    })

    it('shows the short day and the start of the slot in the headers', async () => {
      await renderGrid(<Schedule />)

      expect(dayButton(1)).toHaveTextContent('Mon')
      expect(dayButton(1)).toHaveAccessibleName('Monday')
      expect(plain(timeButton('09:30').textContent)).toBe('9:30 AM')
      expect(timeHeader('09:00')).toHaveAttribute('data-hour-start')
      expect(timeHeader('09:30')).not.toHaveAttribute('data-hour-start')
    })

    it('keeps the style the app gives the Grid beside its own', async () => {
      await render(
        <AvailabilityGrid.Root minTime="09:00" maxTime="10:00">
          <AvailabilityGrid.Grid style={{ width: 300 }} />
        </AvailabilityGrid.Root>,
      )

      expect(grid().style.width).toBe('300px')
      expect(grid().style.touchAction).toBe('manipulation')
    })
  })

  describe('roles and names', () => {
    it('names the grid with the grid label and each slot with its day and times', async () => {
      await renderGrid(<Schedule />)

      expect(grid()).toHaveAccessibleName('Availability')
      expect(grid()).toHaveAttribute('aria-multiselectable', 'true')
      expect(plain(cell(2, '09:30').getAttribute('aria-label'))).toBe(
        'Tuesday, 9:30 AM to 10:00 AM',
      )
    })

    it('is named by its Caption in place of the label', async () => {
      await renderGrid(<Schedule caption />)

      expect(grid()).toHaveAccessibleName('Working hours')
      expect(grid()).not.toHaveAttribute('aria-label')
    })

    it('uses the labels the app gives', async () => {
      await renderGrid(
        <Schedule rootProps={{ labels: { grid: 'Saatler', cell: '{day} {start}-{end}' } }} />,
      )

      expect(grid()).toHaveAccessibleName('Saatler')
      expect(plain(cell(1, '09:00').getAttribute('aria-label'))).toBe('Monday 9:00 AM-9:30 AM')
    })

    it('says the selected state with aria-selected and the block ends with data attributes', async () => {
      await renderGrid(<Schedule rootProps={{ defaultValue: [range(2, '09:30', '10:45')] }} />)

      expect(cell(2, '09:00')).toHaveAttribute('aria-selected', 'false')
      expect(cell(2, '09:30')).toHaveAttribute('aria-selected', 'true')
      expect(cell(2, '09:30')).toHaveAttribute('data-selected')
      expect(marked('data-selected')).toEqual(['2 09:30', '2 10:00'])
      expect(marked('data-range-start')).toEqual(['2 09:30'])
      expect(marked('data-range-end')).toEqual(['2 10:00'])
      expect(marked('data-partial')).toEqual(['2 10:30'])
    })

    it('presses a header as much as its day or time is selected', async () => {
      await renderGrid(
        <Schedule
          rootProps={{ defaultValue: [range(1, '09:00', '12:00'), range(2, '09:00', '09:30')] }}
        />,
      )

      expect(dayButton(1)).toHaveAttribute('aria-pressed', 'true')
      expect(dayButton(2)).toHaveAttribute('aria-pressed', 'mixed')
      expect(dayButton(3)).toHaveAttribute('aria-pressed', 'false')
      expect(timeButton('09:00')).toHaveAttribute('aria-pressed', 'mixed')
    })

    it('takes dates as days', async () => {
      await renderGrid(<Schedule rootProps={{ days: ['2026-03-02', '2026-03-03'] }} />)

      expect(dayHeader('2026-03-02')).toHaveTextContent('Mon, Mar 2')
      expect(dayButton('2026-03-02')).toHaveAccessibleName('Monday, March 2, 2026')
      expect(cells()).toHaveLength(12)
    })

    it('shows the seven weekdays from firstDayOfWeek', async () => {
      await renderGrid(<Schedule rootProps={{ days: undefined, firstDayOfWeek: 1 }} />)

      expect(
        [...grid().querySelectorAll('th[data-day]')].map((th) => th.getAttribute('data-day')),
      ).toEqual(['1', '2', '3', '4', '5', '6', '0'])
    })
  })

  describe('value', () => {
    it('adds the merged ranges and reports them once with the pointer reason', async () => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ onValueChange }} />)

      const pointer = await press(cell(1, '09:30'))
      await pointer.moveTo(cell(2, '10:30'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(marked('data-selected')).toEqual([])
      expect(marked('data-preview')).toHaveLength(6)
      expect(root()).toHaveAttribute('data-painting', 'add')

      await pointer.up()

      expect(values(onValueChange)).toEqual([
        [range(1, '09:30', '11:00'), range(2, '09:30', '11:00')],
      ])
      expect(reasons(onValueChange)).toEqual(['pointer'])
      expect(marked('data-selected')).toHaveLength(6)
      expect(marked('data-preview')).toEqual([])
      expect(root()).not.toHaveAttribute('data-painting')
    })

    it('stays at a controlled value the app does not change', async () => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ value: [], onValueChange }} />)

      await click(cell(1, '09:00'))

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(marked('data-selected')).toEqual([])
    })

    it('follows the value of an app that writes it back', async () => {
      function Controlled() {
        const [value, setValue] = React.useState([range(3, '09:00', '09:30')])
        return (
          <React.Fragment>
            <Schedule rootProps={{ value, onValueChange: setValue }} />
            <button type="button" data-testid="reset-value" onClick={() => setValue([])}>
              Empty
            </button>
          </React.Fragment>
        )
      }
      await renderGrid(<Controlled />)

      await click(cell(1, '09:00'))
      expect(marked('data-selected')).toEqual(['1 09:00', '3 09:00'])

      await click(byId('reset-value'))
      expect(marked('data-selected')).toEqual([])
    })

    it('keeps the value when the change is canceled', async () => {
      const onValueChange = vi.fn((_: unknown, details: { cancel(): void }) => details.cancel())
      await renderGrid(<Schedule rootProps={{ onValueChange }} />)

      await drag(cell(1, '09:00'), cell(1, '10:00'))

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(marked('data-selected')).toEqual([])
      expect(status()).toHaveTextContent('')
    })

    it('keeps minutes off the slots and on days not shown', async () => {
      const onValueChange = vi.fn()
      const outside = [range(1, '07:15', '07:45'), range(5, '09:00', '10:00')]
      await renderGrid(<Schedule rootProps={{ defaultValue: outside, onValueChange }} />)

      await click(cell(1, '09:00'))

      expect(values(onValueChange)).toEqual([
        [range(1, '07:15', '07:45'), range(1, '09:00', '09:30'), range(5, '09:00', '10:00')],
      ])
    })
  })

  describe('pointer', () => {
    it('removes when the first slot was selected', async () => {
      await renderGrid(<Schedule rootProps={{ defaultValue: [range(1, '09:00', '10:00')] }} />)

      const pointer = await press(cell(1, '09:30'))
      await pointer.moveTo(cell(1, '10:30'))
      expect(root()).toHaveAttribute('data-painting', 'remove')
      expect(cell(1, '10:30')).toHaveAttribute('data-preview', 'remove')
      await pointer.up()

      expect(marked('data-selected')).toEqual(['1 09:00'])
    })

    it.each([
      { paintMode: 'add', expected: ['1 09:00', '1 09:30', '1 10:00'] },
      { paintMode: 'remove', expected: [] },
    ])('lets paintMode $paintMode decide, not the first slot', async ({ paintMode, expected }) => {
      const start = paintMode === 'add' ? '09:00' : '10:00'
      await renderGrid(
        <Schedule rootProps={{ paintMode, defaultValue: [range(1, '09:00', '10:00')] }} />,
      )

      await drag(cell(1, start), cell(1, paintMode === 'add' ? '10:00' : '09:00'))

      expect(marked('data-selected')).toEqual(expected)
    })

    it.each(['disabled', 'readOnly'])('cancels a drag when %s becomes true', async (flag) => {
      const onValueChange = vi.fn()
      const { setProps } = await renderGrid(<Schedule rootProps={{ onValueChange }} />)
      const pointer = await press(cell(1, '09:30'))
      await pointer.moveTo(cell(2, '10:30'))
      expect(marked('data-preview')).toHaveLength(6)
      await setProps({ rootProps: { onValueChange, [flag]: true } })
      await pointer.up()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('shrinks the preview when the pointer comes back', async () => {
      await renderGrid(<Schedule />)

      const pointer = await press(cell(1, '09:00'))
      await pointer.moveTo(cell(3, '11:30'))
      expect(marked('data-preview')).toHaveLength(18)
      await pointer.moveTo(cell(1, '09:30'))
      expect(marked('data-preview')).toEqual(['1 09:00', '1 09:30'])
    })

    it('paints to the nearest slot when the pointer leaves the grid', async () => {
      await renderGrid(<Schedule />)

      const pointer = await press(cell(2, '11:00'))
      await pointer.moveTo({ clientX: 2000, clientY: 2000 })
      await pointer.up()

      expect(marked('data-selected')).toEqual(['2 11:00', '3 11:00', '2 11:30', '3 11:30'])
    })

    it.each(['Escape', 'pointercancel'])('restores on %s and reports nothing', async (how) => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ onValueChange }} />)

      const pointer = await press(cell(1, '09:00'))
      await pointer.moveTo(cell(1, '10:30'))
      expect(marked('data-preview')).toHaveLength(4)
      if (how === 'Escape') {
        await act(async () => {
          fireEvent.keyDown(document.body, { key: 'Escape' })
        })
      } else {
        await pointer.cancel()
      }
      expect(marked('data-preview')).toEqual([])
      expect(status()).toHaveTextContent('Canceled')
      await pointer.up()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('toggles on a click with no pointer events, as assistive technology sends it', async () => {
      await renderGrid(<Schedule />)

      await click(cell(2, '09:00'))
      expect(marked('data-selected')).toEqual(['2 09:00'])
      await click(cell(2, '09:00'))
      expect(marked('data-selected')).toEqual([])
    })

    it('extends from the last painted slot with Shift', async () => {
      await renderGrid(<Schedule />)

      await click(cell(1, '09:00'))
      await click(cell(2, '10:00'), { shiftKey: true })

      expect(marked('data-selected')).toHaveLength(6)
    })

    it('ignores the secondary button', async () => {
      await renderGrid(<Schedule />)

      await press(cell(1, '09:00'), { button: 2 })

      expect(marked('data-preview')).toEqual([])
    })
  })

  describe('touch', () => {
    useWarningClock()

    it('paints after the hold, not before', async () => {
      await renderGrid(<Schedule />)

      const pointer = await press(cell(1, '09:00'), { pointerType: 'touch' })
      await tick(249)
      expect(marked('data-preview')).toEqual([])
      await tick(1)
      expect(marked('data-preview')).toEqual(['1 09:00'])
      await pointer.moveTo(cell(1, '10:00'))
      await pointer.up()

      expect(marked('data-selected')).toEqual(['1 09:00', '1 09:30', '1 10:00'])
    })

    it('leaves a finger that moves first to the scroll', async () => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ onValueChange }} />)

      const pointer = await press(cell(1, '09:00'), { pointerType: 'touch' })
      await pointer.moveTo(cell(1, '10:30'))
      await tick(1000)
      expect(marked('data-preview')).toEqual([])
      await pointer.up()

      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('toggles on a tap', async () => {
      await renderGrid(<Schedule />)

      const pointer = await press(cell(1, '09:00'), { pointerType: 'touch' })
      await pointer.up()

      expect(marked('data-selected')).toEqual(['1 09:00'])
    })

    it('honors longPressDelay', async () => {
      await renderGrid(<Schedule rootProps={{ longPressDelay: 600 }} />)

      await press(cell(1, '09:00'), { pointerType: 'touch' })
      await tick(599)
      expect(marked('data-preview')).toEqual([])
      await tick(1)
      expect(marked('data-preview')).toEqual(['1 09:00'])
    })

    it('paints at once with touchMode drag and keeps the finger from scrolling', async () => {
      await renderGrid(<Schedule rootProps={{ touchMode: 'drag' }} />)

      expect(grid().style.touchAction).toBe('none')
      await press(cell(1, '09:00'), { pointerType: 'touch' })
      expect(marked('data-preview')).toEqual(['1 09:00'])
    })
  })

  describe('headers', () => {
    it('toggles a whole day', async () => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ onValueChange }} />)

      await click(dayButton(2), { detail: 1 })
      expect(marked('data-selected')).toHaveLength(6)
      await click(dayButton(2), { detail: 0 })
      expect(marked('data-selected')).toEqual([])
      expect(reasons(onValueChange)).toEqual(['pointer', 'keyboard'])
    })

    it('toggles a time on every day, filling a part first', async () => {
      await renderGrid(<Schedule rootProps={{ defaultValue: [range(1, '10:00', '10:30')] }} />)

      await click(timeButton('10:00'), { detail: 1 })
      expect(marked('data-selected')).toEqual(['1 10:00', '2 10:00', '3 10:00'])
      await click(timeButton('10:00'), { detail: 1 })
      expect(marked('data-selected')).toEqual([])
    })
  })

  describe('unavailable slots', () => {
    const rootProps = { isSlotUnavailable: (_: unknown, time: string) => time === '09:30' }

    it('disables the slot and gives it no selected state', async () => {
      await renderGrid(<Schedule rootProps={rootProps} />)

      expect(cell(1, '09:30')).toHaveAttribute('aria-disabled', 'true')
      expect(cell(1, '09:30')).toHaveAttribute('data-unavailable')
      expect(cell(1, '09:30')).not.toHaveAttribute('aria-selected')
      expect(cell(1, '09:00')).not.toHaveAttribute('aria-disabled')
    })

    it('starts nothing on one and is skipped by a drag across it', async () => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ ...rootProps, onValueChange }} />)

      await drag(cell(1, '09:30'), cell(1, '10:30'))
      await click(cell(1, '09:30'))
      expect(onValueChange).not.toHaveBeenCalled()

      await drag(cell(1, '09:00'), cell(1, '10:00'))
      expect(marked('data-selected')).toEqual(['1 09:00', '1 10:00'])
    })
  })

  describe('keyboard', () => {
    it('has one tab stop, on the first selected slot, else the first', async () => {
      await renderGrid(<Schedule />)
      expect(tabStops().map(slotId)).toEqual(['1 09:00'])
    })

    it('starts the tab stop on the first selected slot', async () => {
      await renderGrid(<Schedule rootProps={{ defaultValue: [range(2, '10:00', '10:30')] }} />)
      expect(tabStops().map(slotId)).toEqual(['2 10:00'])
    })

    it('leaves the grid with one Tab and returns to the same slot', async () => {
      const { user } = await renderGrid(<Schedule />)

      await focus(before())
      await user.tab()
      expect(cell(1, '09:00')).toHaveFocus()
      await key('ArrowDown')
      await user.tab()
      expect(after()).toHaveFocus()
      await user.tab({ shift: true })
      expect(cell(1, '09:30')).toHaveFocus()
    })

    it.each([
      { name: 'ArrowRight', init: {}, day: 3, time: '10:00' },
      { name: 'ArrowLeft', init: {}, day: 1, time: '10:00' },
      { name: 'ArrowUp', init: {}, day: 2, time: '09:30' },
      { name: 'ArrowDown', init: {}, day: 2, time: '10:30' },
      { name: 'Home', init: {}, day: 1, time: '10:00' },
      { name: 'End', init: {}, day: 3, time: '10:00' },
      { name: 'Home', init: { ctrlKey: true }, day: 1, time: '09:00' },
      { name: 'End', init: { ctrlKey: true }, day: 3, time: '11:30' },
      { name: 'PageUp', init: {}, day: 2, time: '09:00' },
      { name: 'PageDown', init: {}, day: 2, time: '11:00' },
    ])('moves with $name $init to day $day at $time', async ({ name, init, day, time }) => {
      await renderGrid(<Schedule />)
      await focus(cell(2, '10:00'))

      expect(await key(name, init)).toBe(false)

      expect(cell(day, time)).toHaveFocus()
      expect(tabStops()).toEqual([cell(day, time)])
      expect(marked('data-highlighted')).toEqual([`${day} ${time}`])
      expect(marked('data-selected')).toEqual([])
    })

    it('swaps ArrowLeft and ArrowRight right to left', async () => {
      await renderGrid(
        <DirectionProvider direction="rtl">
          <Schedule />
        </DirectionProvider>,
      )
      await focus(cell(2, '09:00'))

      expect(composingKey(cell(2, '09:00'), 'ArrowRight')).toBe(true)
      await key('ArrowRight')
      expect(cell(1, '09:00')).toHaveFocus()
      await key('ArrowLeft')
      expect(cell(2, '09:00')).toHaveFocus()
    })

    it('reaches the headers from the first row and column', async () => {
      await renderGrid(<Schedule />)
      await focus(cell(1, '09:00'))

      await key('ArrowUp')
      expect(dayButton(1)).toHaveFocus()
      expect(tabStops()).toEqual([dayButton(1)])
      await key('ArrowDown')
      await key('ArrowLeft')
      expect(timeButton('09:00')).toHaveFocus()
    })

    it.each([' ', 'Enter'])('toggles the slot with "%s"', async (name) => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ onValueChange }} />)
      await focus(cell(1, '09:00'))

      expect(await key(name)).toBe(false)
      expect(marked('data-selected')).toEqual(['1 09:00'])
      await key(name)

      expect(marked('data-selected')).toEqual([])
      expect(reasons(onValueChange)).toEqual(['keyboard', 'keyboard'])
    })

    it('grows and shrinks a rectangle with Shift and the arrows', async () => {
      await renderGrid(<Schedule />)
      await focus(cell(1, '09:00'))

      await key('ArrowDown', { shiftKey: true })
      await key('ArrowRight', { shiftKey: true })
      expect(marked('data-selected')).toEqual(['1 09:00', '2 09:00', '1 09:30', '2 09:30'])
      expect(cell(2, '09:30')).toHaveFocus()

      await key('ArrowUp', { shiftKey: true })
      expect(marked('data-selected')).toEqual(['1 09:00', '2 09:00'])
    })

    it('grows a rectangle by an hour with Shift+PageDown', async () => {
      await renderGrid(<Schedule />)
      await focus(cell(1, '09:00'))

      await key('PageDown', { shiftKey: true })

      expect(marked('data-selected')).toEqual(['1 09:00', '1 09:30', '1 10:00'])
    })

    it('puts back what a rectangle painted over with Escape', async () => {
      await renderGrid(<Schedule rootProps={{ defaultValue: [range(1, '10:00', '10:30')] }} />)
      await focus(cell(1, '09:00'))
      await key('PageDown', { shiftKey: true })
      expect(marked('data-selected')).toHaveLength(3)

      expect(await key('Escape')).toBe(false)

      expect(marked('data-selected')).toEqual(['1 10:00'])
      expect(status()).toHaveTextContent('Canceled')
      expect(await key('Escape')).toBe(true)
    })

    it('leaves a value the app replaced to it on Escape', async () => {
      const replaced = [range(3, '11:00', '11:30')]
      function Controlled() {
        const [value, setValue] = React.useState([] as unknown[])
        return (
          <React.Fragment>
            <Schedule rootProps={{ value, onValueChange: setValue }} />
            <button type="button" data-testid="replace" onClick={() => setValue(replaced)}>
              Replace
            </button>
          </React.Fragment>
        )
      }
      await renderGrid(<Controlled />)
      await focus(cell(1, '09:00'))
      await key('ArrowDown', { shiftKey: true })
      expect(marked('data-selected')).toEqual(['1 09:00', '1 09:30'])
      await click(byId('replace'))
      expect(cell(1, '09:30')).toHaveFocus()

      expect(await key('Escape')).toBe(true)
      expect(marked('data-selected')).toEqual(['3 11:00'])
    })

    it('leaves Escape to the page after a plain move', async () => {
      await renderGrid(<Schedule />)
      await focus(cell(1, '09:00'))
      await key('ArrowDown', { shiftKey: true })
      await key('ArrowDown')

      expect(await key('Escape')).toBe(true)
      expect(marked('data-selected')).toEqual(['1 09:00', '1 09:30'])
    })

    it('toggles the time with Shift+Space and the day with Ctrl+Space', async () => {
      await renderGrid(<Schedule />)
      await focus(cell(2, '09:30'))

      await key(' ', { shiftKey: true })
      expect(marked('data-selected')).toEqual(['1 09:30', '2 09:30', '3 09:30'])
      await key(' ', { shiftKey: true })
      expect(marked('data-selected')).toEqual([])

      await key(' ', { ctrlKey: true })
      expect(marked('data-selected')).toEqual(TIMES.map((time) => `2 ${time}`))
    })

    it.each(['ctrlKey', 'metaKey'])('selects all with %s+A, then clears', async (modifier) => {
      await renderGrid(<Schedule />)
      await focus(cell(1, '09:00'))

      expect(await key('a', { [modifier]: true })).toBe(false)
      expect(marked('data-selected')).toHaveLength(18)
      await key('a', { [modifier]: true })
      expect(marked('data-selected')).toEqual([])
    })

    it.each(['Delete', 'Backspace'])('erases with %s', async (name) => {
      await renderGrid(<Schedule rootProps={{ defaultValue: [range(1, '09:00', '10:00')] }} />)
      await focus(cell(1, '09:00'))

      await key(name)
      expect(marked('data-selected')).toEqual(['1 09:30'])
      await key(name)
      expect(marked('data-selected')).toEqual(['1 09:30'])
    })
  })

  describe('status', () => {
    useWarningClock()

    const said = () => plain(status().textContent)

    it('is a polite, atomic live region that is empty at first', async () => {
      await renderGrid(<Schedule />)

      expect(status()).toHaveAttribute('aria-live', 'polite')
      expect(status()).toHaveAttribute('aria-atomic', 'true')
      expect(said()).toBe('')
    })

    it('tells what a drag added and removed', async () => {
      await renderGrid(<Schedule />)

      await drag(cell(1, '09:00'), cell(2, '09:30'))
      expect(said()).toBe('Added Monday to Tuesday, 9:00 AM to 10:00 AM')

      await drag(cell(1, '09:00'), cell(1, '09:30'))
      expect(said()).toBe('Removed Monday, 9:00 AM to 10:00 AM')
    })

    it('says nothing for one slot', async () => {
      await renderGrid(<Schedule />)

      await click(cell(1, '09:00'))

      expect(said()).toBe('')
    })

    it('tells a keyboard rectangle once it rests', async () => {
      await renderGrid(<Schedule />)
      await focus(cell(1, '09:00'))

      await key('ArrowDown', { shiftKey: true })
      await tick(200)
      await key('ArrowDown', { shiftKey: true })
      await tick(299)
      expect(said()).toBe('')
      await tick(1)

      expect(said()).toBe('Added Monday, 9:00 AM to 10:30 AM')
    })
  })

  describe('prop: readOnly', () => {
    it('changes nothing by pointer, key or header', async () => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ readOnly: true, onValueChange }} />)

      await drag(cell(1, '09:00'), cell(1, '10:00'))
      await click(cell(1, '09:00'))
      await click(dayButton(1))
      await focus(cell(1, '09:00'))
      await key(' ')
      await key('a', { ctrlKey: true })

      expect(onValueChange).not.toHaveBeenCalled()
      expect(root()).toHaveAttribute('data-readonly')
      expect(grid()).toHaveAttribute('aria-readonly', 'true')
      expect(grid().style.touchAction).toBe('')
      expect(dayButton(1)).toHaveAttribute('aria-disabled', 'true')
      expect(dayButton(1)).not.toHaveAttribute('aria-pressed')
    })

    it('still moves through the slots, not into the headers, and keeps their state', async () => {
      await renderGrid(<Schedule rootProps={{ readOnly: true }} />)
      await focus(cell(1, '09:00'))

      await key('ArrowUp')
      expect(cell(1, '09:00')).toHaveFocus()
      await key('ArrowDown')
      expect(cell(1, '09:30')).toHaveFocus()
      expect(cell(1, '09:30')).toHaveAttribute('aria-selected', 'false')
    })

    it('stays in the tab order after a header took focus', async () => {
      const { user } = await renderGrid(<Schedule rootProps={{ readOnly: true }} />)
      await focus(dayButton(2))
      expect(dayButton(2)).toHaveFocus()
      expect(tabStops().map(slotId)).toEqual(['1 09:00'])

      await focus(after())
      await user.tab({ shift: true })
      expect(cell(1, '09:00')).toHaveFocus()
    })
  })

  describe('prop: disabled', () => {
    it('takes the grid out of the tab order and changes nothing', async () => {
      const onValueChange = vi.fn()
      await renderGrid(<Schedule rootProps={{ disabled: true, onValueChange }} />)

      await drag(cell(1, '09:00'), cell(1, '10:00'))
      await click(cell(1, '09:00'))
      await click(dayButton(1))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(tabStops()).toEqual([])
      expect(grid()).toHaveAttribute('aria-disabled', 'true')
      expect(root()).toHaveAttribute('data-disabled')
    })
  })

  describe('prop: responses', () => {
    const rootProps = { responses: RESPONSES, readOnly: true }

    it('names how many are free, describes who, and gives each slot a level', async () => {
      await renderGrid(<Schedule rootProps={rootProps} />)

      expect(plain(cell(1, '09:00').getAttribute('aria-label'))).toBe(
        'Monday, 9:00 AM to 9:30 AM, 2 of 2 available',
      )
      expect(cell(1, '09:00')).toHaveAttribute('aria-description', 'Ada, Ben')
      expect(cell(1, '09:00')).toHaveAttribute('data-level', '4')
      expect(cell(1, '09:30')).toHaveAttribute('data-level', '3')
      expect(cell(1, '10:00')).toHaveAttribute('data-level', '0')
      expect(cell(1, '09:00').style.getPropertyValue('--availability-grid-level').trim()).toBe('4')
      expect(cell(1, '09:00')).not.toHaveAttribute('aria-selected')
      expect(grid()).not.toHaveAttribute('aria-multiselectable')
    })

    it('maps the counts with levels and getLevel', async () => {
      await renderGrid(
        <Schedule
          rootProps={{ ...rootProps, levels: 3, getLevel: (count: number) => (count ? 2 : 0) }}
        />,
      )

      expect(cell(1, '09:00')).toHaveAttribute('data-level', '2')
      expect(cell(1, '09:30')).toHaveAttribute('data-level', '2')
      expect(cell(1, '10:00')).toHaveAttribute('data-level', '0')
    })

    it('labels the legend with the counts each level covers', async () => {
      await renderGrid(<Schedule rootProps={rootProps} />)

      expect(byId('level-0')).toHaveTextContent('None')
      expect(plain(byId('level-1').textContent)).toBe('')
      expect(plain(byId('level-2').textContent)).toBe('')
      expect(byId('level-3')).toHaveTextContent('1')
      expect(byId('level-4')).toHaveTextContent('2')
      expect(byId('level-4')).toHaveAttribute('data-level', '4')
    })
  })

  describe('ActiveCell', () => {
    it('is hidden from assistive technology and empty until a slot is active', async () => {
      await renderGrid(<Schedule />)

      expect(byId('active')).toHaveAttribute('aria-hidden', 'true')
      expect(byId('active')).toHaveAttribute('data-empty')
      expect(byId('active')).toHaveTextContent('')
    })

    it('follows focus and tells an unavailable slot', async () => {
      await renderGrid(
        <Schedule
          rootProps={{ isSlotUnavailable: (_: unknown, time: string) => time === '09:30' }}
        />,
      )

      await focus(cell(1, '09:00'))
      expect(plain(byId('active').textContent)).toContain('Monday, 9:00 AM to 9:30 AM')
      await key('ArrowDown')
      expect(byId('active')).toHaveTextContent('unavailable')
      await focus(after())
      expect(byId('active')).toHaveAttribute('data-empty')
    })

    it('shows the slot under the pointer over the focused one', async () => {
      const { user } = await renderGrid(<Schedule />)
      await focus(cell(1, '09:00'))

      await user.hover(cell(3, '10:00'))

      expect(plain(byId('active').textContent)).toContain('Wednesday')

      await user.hover(dayButton(2))

      expect(plain(byId('active').textContent)).toContain('Monday')
    })
  })

  describe('forms', () => {
    const hours = [range(1, '09:00', '09:30')]

    it('submits the merged ranges as JSON under the name', async () => {
      await renderGrid(
        <form data-testid="form">
          <Schedule rootProps={{ name: 'free', defaultValue: hours }} />
        </form>,
      )

      await click(cell(1, '09:30'))

      expect(new FormData(byId('form') as HTMLFormElement).get('free')).toBe(
        JSON.stringify([range(1, '09:00', '10:00')]),
      )
    })

    it('goes back to the default value on reset', async () => {
      const onValueChange = vi.fn()
      await renderGrid(
        <form data-testid="form">
          <Schedule rootProps={{ name: 'free', defaultValue: hours, onValueChange }} />
        </form>,
      )
      await click(cell(2, '09:00'))

      await act(async () => {
        ;(byId('form') as HTMLFormElement).reset()
      })
      await afterReset()

      expect(marked('data-selected')).toEqual(['1 09:00'])
      expect(reasons(onValueChange)).toEqual(['pointer', 'form-reset'])
      expect(new FormData(byId('form') as HTMLFormElement).get('free')).toBe(JSON.stringify(hours))
    })

    it('follows the form prop to another form', async () => {
      function Moved() {
        const [form, setForm] = React.useState('first')
        return (
          <React.Fragment>
            <form id="first" data-testid="first" />
            <form id="second" data-testid="second" />
            <Schedule rootProps={{ name: 'free', form, defaultValue: hours }} />
            <button type="button" data-testid="move" onClick={() => setForm('second')}>
              Move
            </button>
          </React.Fragment>
        )
      }
      const reset = async (id: string) => {
        await act(async () => {
          ;(byId(id) as HTMLFormElement).reset()
        })
        await afterReset()
      }
      await renderGrid(<Moved />)
      await click(cell(2, '09:00'))
      await click(byId('move'))
      expect(new FormData(byId('second') as HTMLFormElement).has('free')).toBe(true)

      await reset('first')
      expect(marked('data-selected')).toEqual(['1 09:00', '2 09:00'])
      await reset('second')
      expect(marked('data-selected')).toEqual(['1 09:00'])
    })

    it('is invalid while required and empty', async () => {
      await renderGrid(
        <form data-testid="form">
          <Schedule rootProps={{ name: 'free', required: true }} />
        </form>,
      )
      const form = byId('form') as HTMLFormElement
      expect(form.checkValidity()).toBe(false)

      await click(cell(1, '09:00'))

      expect(form.checkValidity()).toBe(true)
    })

    it('takes its name from the Field label and reports to the Field', async () => {
      await renderGrid(
        <Field.Root name="free">
          <Field.Label>Free times</Field.Label>
          <Schedule />
        </Field.Root>,
      )
      expect(grid()).toHaveAccessibleName('Free times')
      expect(root()).not.toHaveAttribute('data-filled')

      await click(cell(1, '09:00'))

      expect(root()).toHaveAttribute('data-filled')
      expect(root()).toHaveAttribute('data-dirty')
    })

    it('focuses the control from a Field label inside a shadow root', async () => {
      const { shadow, container } = shadowContainer()
      const { user } = await render(
        <Field.Root>
          <Field.Label data-testid="label">Free times</Field.Label>
          <Schedule />
        </Field.Root>,
        { container },
      )
      await user.click(container.querySelector<HTMLElement>('[data-testid="label"]')!)
      expect(shadow.activeElement).toBe(container.querySelector('[role="gridcell"][tabindex="0"]'))
    })

    it('focuses the tab stop on a press of the Field label', async () => {
      const { user } = await renderGrid(
        <Field.Root>
          <Field.Label>Free times</Field.Label>
          <Schedule />
        </Field.Root>,
      )

      await user.click(screen.getByText('Free times'))

      expect(cell(1, '09:00')).toHaveFocus()
    })

    it('is touched and validated by the Field when focus leaves it, not on a move inside', async () => {
      const validate = vi.fn(() => null)
      await renderGrid(
        <Field.Root validationMode="onBlur" validate={validate}>
          <Schedule />
        </Field.Root>,
      )

      await focus(cell(1, '09:00'))
      await key('ArrowDown')
      expect(root()).toHaveAttribute('data-focused')
      expect(root()).not.toHaveAttribute('data-touched')
      expect(validate).not.toHaveBeenCalled()

      await focus(after())
      expect(root()).toHaveAttribute('data-touched')
      expect(root()).not.toHaveAttribute('data-focused')
      expect(validate).toHaveBeenCalledTimes(1)
    })

    it('is disabled by its Field', async () => {
      await renderGrid(
        <Field.Root disabled>
          <Schedule />
        </Field.Root>,
      )

      await click(cell(1, '09:00'))

      expect(marked('data-selected')).toEqual([])
      expect(tabStops()).toEqual([])
      expect(root()).toHaveAttribute('data-disabled')
    })

    it('gives a Form its value by the Field name and shows the Field error', async () => {
      const onFormSubmit = vi.fn()
      await renderGrid(
        <Form onFormSubmit={onFormSubmit}>
          <Field.Root name="free">
            <Schedule rootProps={{ required: true }} />
            <Field.Error data-testid="error" match="valueMissing">
              Paint a time.
            </Field.Error>
          </Field.Root>
          <button type="submit" data-testid="send">
            Send
          </button>
        </Form>,
      )

      await click(byId('send'))
      expect(byId('error')).toHaveTextContent('Paint a time.')
      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(cell(1, '09:00')).toHaveFocus()

      await click(cell(1, '09:00'))
      await click(byId('send'))

      expect(onFormSubmit.mock.calls[0][0]).toEqual({ free: [range(1, '09:00', '09:30')] })
    })
  })

  describe.skipIf(isJSDOM)('layout', () => {
    const rows = 48
    const day = { minTime: '00:00', maxTime: '24:00' }

    function Scroller() {
      return (
        <div
          data-testid="scroller"
          style={{ height: 240, width: 360, overflow: 'auto', position: 'relative' }}
        >
          <style>
            {'table { border-spacing: 0 }' +
              'thead th { position: sticky; top: 0; height: 30px; background: white; z-index: 1 }'}
          </style>
          <Schedule rootProps={day} />
        </div>
      )
    }

    it('keeps the focused slot clear of the sticky day headers', async () => {
      await render(<Scroller />)
      await focus(cell(1, '00:00'))
      await key('End', { ctrlKey: true })
      for (let index = 0; index < rows - 1; index += 1) {
        await key('ArrowUp')
      }

      const header = dayHeader(1).getBoundingClientRect()
      expect(cell(3, '00:00')).toHaveFocus()
      expect(cell(3, '00:00').getBoundingClientRect().top).toBeGreaterThanOrEqual(header.bottom - 1)
    })

    it('scrolls its container while a drag holds at the bottom edge', async () => {
      await render(<Scroller />)
      const scroller = byId('scroller')
      scroller.scrollIntoView()
      const box = scroller.getBoundingClientRect()

      const pointer = await press(cell(1, '00:00'))
      await pointer.moveTo({ clientX: centre(cell(1, '00:00')).clientX, clientY: box.bottom - 4 })
      await frames(10)

      expect(scroller.scrollTop).toBeGreaterThan(CELL_HEIGHT)
      expect(marked('data-preview').length).toBeGreaterThan(8)
      await pointer.cancel()
    })
  })

  describe('server rendering', () => {
    const hours = [range(2, '09:30', '10:00')]

    it('renders the slots, their names, the state and one tab stop', async () => {
      const { container } = await renderToString(<Schedule rootProps={{ defaultValue: hours }} />)

      expect(container.querySelectorAll('[role="gridcell"]')).toHaveLength(18)
      expect(container.querySelectorAll('[aria-selected="true"]')).toHaveLength(1)
      expect(container.querySelectorAll('table [tabindex="0"]')).toHaveLength(1)
      expect(
        plain(container.querySelector('[aria-selected="true"]')!.getAttribute('aria-label')),
      ).toBe('Tuesday, 9:30 AM to 10:00 AM')
    })

    it('works after hydration', async () => {
      const { hydrate } = await renderToString(<Schedule rootProps={{ defaultValue: hours }} />)

      await hydrate()
      await click(cell(1, '09:00'))

      expect(marked('data-selected')).toEqual(['1 09:00', '2 09:30'])
    })
  })

  describe('development warnings', () => {
    it('warns about a range it cannot read', async () => {
      await expect(async () => {
        await render(<Schedule rootProps={{ defaultValue: [range(1, '10:00', '09:00')] }} />)
      }).toWarnDev('AvailabilityGrid ignores the ranges')
    })
  })
})
