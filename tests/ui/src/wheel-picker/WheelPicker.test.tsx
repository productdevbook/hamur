import { composingKey } from '../neutral/composingKey'
import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { WheelPicker } from '@base-ui/react/wheel-picker'
import { createRenderer, isJSDOM } from '#test-utils'
import { act, screen, waitFor } from '@mui/internal-test-utils'
import { shadowContainer } from '../neutral/shadow'
import { reasons, tick, useWarningClock, values } from '../neutral/timing'
import {
  Column,
  HOURS,
  MINUTES,
  Picker,
  ROW,
  byTestId,
  centred,
  click,
  days,
  dispatch,
  flush,
  focusSelected,
  hours,
  keydown,
  minutes,
  option,
  options,
  pointer,
  scrollEnd,
  scrollOn,
  scrollToRow,
  selected,
  useLayout,
} from './fixtures'

/**
 * The behavior tests of WheelPicker. Upstream has no such part, so this file is the spec: it is
 * written once in the neutral form and runs on every adapter and on the React mirror.
 *
 * jsdom has no layout and no scrolling of its own, so the cases that dispatch a scroll in progress
 * run there, and the ones that measure run in a browser.
 */
describe('<WheelPicker />', () => {
  const { render, renderToString } = createRenderer()
  const scrolls = useLayout()

  const mount = async (element: React.ReactElement) => {
    const result = await render(element)
    await flush()
    return result
  }

  describe('markup', () => {
    it('renders a group of two listboxes named by their labels', async () => {
      await mount(<Picker />)

      expect(screen.getByRole('group', { name: 'Time' })).toBe(byTestId('root'))
      expect(screen.getByRole('listbox', { name: 'Hour' })).toBe(hours())
      expect(screen.getByRole('listbox', { name: 'Minute' })).toBe(minutes())
      expect(options(hours()).map((each) => each.textContent)).toEqual(HOURS)
      expect(options(minutes()).map((each) => each.textContent)).toEqual(MINUTES)
      expect(byTestId('indicator')).toHaveAttribute('aria-hidden', 'true')
    })

    it('selects one option of each column and makes it its one tab stop', async () => {
      await mount(<Picker />)

      expect(options(hours()).map((each) => each.getAttribute('aria-selected'))).toEqual(
        HOURS.map((hour) => String(hour === '09')),
      )
      expect(options(hours()).filter((each) => each.tabIndex === 0)).toEqual([
        option(hours(), '09'),
      ])
      expect(options(minutes()).filter((each) => each.tabIndex === 0)).toEqual([
        option(minutes(), '30'),
      ])
      expect(option(hours(), '09')).toHaveAttribute('data-selected')
      expect(option(hours(), '09')).toHaveAttribute('data-value', '09')
      expect(option(hours(), '08')).not.toHaveAttribute('data-selected')
      expect(hours()).toHaveAttribute('tabindex', '-1')
    })

    it('tabs through the columns, one stop each', async () => {
      const { user } = await mount(<Picker />)

      await user.tab()
      expect(option(hours(), '09')).toHaveFocus()
      await user.tab()
      expect(option(minutes(), '30')).toHaveFocus()
    })

    it('hands the Column its state', async () => {
      await mount(
        <Picker
          hour={{
            className: (state: { disabled: boolean; readOnly: boolean }) =>
              `disabled-${state.disabled} readonly-${state.readOnly}`,
            readOnly: true,
          }}
        />,
      )

      expect(hours()).toHaveClass('disabled-false', 'readonly-true')
    })

    it('keeps the name a column has of its own', async () => {
      await mount(<Picker hour={{ 'aria-label': 'Hours' }} />)

      expect(hours()).not.toHaveAttribute('aria-labelledby')
      expect(screen.getByRole('listbox', { name: 'Hours' })).toBe(hours())
    })

    it('pairs a row of labels with a row of columns in order', async () => {
      await mount(
        <WheelPicker.Root>
          <WheelPicker.ColumnLabel>Hour</WheelPicker.ColumnLabel>
          <WheelPicker.ColumnLabel>Minute</WheelPicker.ColumnLabel>
          <Column data-testid="hour" items={HOURS} />
          <Column data-testid="minute" items={MINUTES} />
        </WheelPicker.Root>,
      )

      expect(screen.getByRole('listbox', { name: 'Hour' })).toBe(hours())
      expect(screen.getByRole('listbox', { name: 'Minute' })).toBe(minutes())
    })
  })

  describe('development warnings', () => {
    useWarningClock()

    it('warns for a column without a name', async () => {
      await expect(async () => {
        await render(
          <WheelPicker.Root>
            <Column items={HOURS} />
          </WheelPicker.Root>,
        )
        await tick(1)
      }).toWarnDev('has no accessible name')
    })

    it('does not warn for labelled columns', async () => {
      await expect(async () => {
        await render(<Picker />)
        await tick(1)
      }).not.toWarnDev()
    })
  })

  describe('prop: defaultValue and value', () => {
    it('shows the first enabled item without a value and reports nothing', async () => {
      const onValueChange = vi.fn()
      await mount(
        <Picker
          hour={{
            defaultValue: undefined,
            isItemDisabled: (item: string) => item === '07',
            onValueChange,
          }}
        />,
      )

      expect(selected(hours())).toBe('08')
      expect(option(hours(), '07')).toHaveAttribute('aria-disabled', 'true')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('opens with the value at the middle', async () => {
      await mount(<Picker />)

      expect(hours().scrollTop).toBe(2 * ROW)
      expect(minutes().scrollTop).toBe(2 * ROW)
    })

    it('follows a controlled value', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await mount(
        <Picker hour={{ defaultValue: undefined, value: '09', onValueChange }} />,
      )

      await setProps({ hour: { defaultValue: undefined, value: '12', onValueChange } })
      await flush()

      expect(selected(hours())).toBe('12')
      if (isJSDOM) {
        expect(scrolls.at(-1)).toEqual({ top: 5 * ROW, behavior: 'smooth' })
      } else {
        await waitFor(() => expect(hours().scrollTop).toBe(5 * ROW))
      }
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('matches object items with isItemEqualToValue', async () => {
      await mount(
        <WheelPicker.Root>
          <WheelPicker.Column
            data-testid="hour"
            aria-label="Unit"
            items={UNITS}
            value={{ id: 'kg' }}
            isItemEqualToValue={(item: Unit, value: Unit) => item.id === value.id}
            itemToStringLabel={(item: Unit) => item.name}
            itemToStringValue={(item: Unit) => item.id}
          >
            {(item: Unit) => (
              <WheelPicker.Item key={item.id} value={item}>
                {item.name}
              </WheelPicker.Item>
            )}
          </WheelPicker.Column>
        </WheelPicker.Root>,
      )

      expect(selected(hours())).toBe('Kilogram')
      expect(option(hours(), 'Kilogram')).toHaveAttribute('data-value', 'kg')
    })
  })

  describe('scrolling', () => {
    it('selects the row at rest, once, with reason scroll', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)

      await scrollToRow(hours(), 4)

      expect(values(onValueChange)).toEqual(['11'])
      expect(reasons(onValueChange)).toEqual(['scroll'])
      expect(selected(hours())).toBe('11')
      expect(selected(minutes())).toBe('30')
    })

    it.skipIf(!isJSDOM)('selects nothing while the column is moving', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)

      await scrollOn(hours(), 3)
      await scrollOn(hours(), 3.6)

      expect(onValueChange).not.toHaveBeenCalled()
      expect(hours()).toHaveAttribute('data-scrolling')
      expect(byTestId('root')).toHaveAttribute('data-scrolling')
      expect(minutes()).not.toHaveAttribute('data-scrolling')

      await scrollOn(hours(), 4)
      expect(onValueChange).not.toHaveBeenCalled()
      await scrollEnd(hours())

      expect(values(onValueChange)).toEqual(['11'])
      expect(hours()).not.toHaveAttribute('data-scrolling')
      expect(byTestId('root')).not.toHaveAttribute('data-scrolling')
    })

    it.skipIf(!isJSDOM)('settles without a scrollend event', async () => {
      const onValueChange = vi.fn()
      delete (HTMLElement.prototype as any).onscrollend
      await mount(<Picker hour={{ onValueChange }} />)

      await scrollOn(hours(), 4)
      expect(onValueChange).not.toHaveBeenCalled()

      await waitFor(() => expect(values(onValueChange)).toEqual(['11']))
    })

    it('goes past a disabled row the way it moved', async () => {
      const onValueChange = vi.fn()
      await mount(
        <Picker hour={{ onValueChange, isItemDisabled: (item: string) => item === '11' }} />,
      )

      await scrollToRow(hours(), 4)

      await waitFor(() => expect(values(onValueChange)).toEqual(['12']))
    })

    it.each([
      {
        name: 'the change is canceled',
        hour: { onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel() },
      },
      {
        name: 'a controlled value does not follow',
        hour: { defaultValue: undefined, value: '09' },
      },
      { name: 'the column is read-only', hour: { readOnly: true } },
    ])('goes back when $name', async ({ hour }) => {
      await mount(<Picker hour={hour} />)

      await scrollToRow(hours(), 4)

      expect(selected(hours())).toBe('09')
      if (isJSDOM) {
        expect(scrolls.at(-1)).toEqual({ top: 2 * ROW, behavior: 'smooth' })
      } else {
        await waitFor(() => expect(hours().scrollTop).toBe(2 * ROW))
      }
    })

    it('reports nothing from a read-only picker', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker rootProps={{ readOnly: true }} hour={{ onValueChange }} />)

      await scrollToRow(hours(), 4)
      await click(option(hours(), '11'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(hours()).toHaveAttribute('aria-readonly', 'true')
      expect(byTestId('root')).toHaveAttribute('data-readonly')
    })

    it.skipIf(!isJSDOM).each([
      { name: 'actionsRef', by: 'actions' },
      { name: 'a press outside', by: 'press' },
      { name: 'a form submit', by: 'submit' },
    ])('settles a moving column at once by $name', async ({ by }) => {
      const actionsRef = { current: null as { settle(): void } | null }
      const onValueChange = vi.fn()
      let submitted: unknown
      await mount(
        <form
          data-testid="form"
          onSubmit={(event) => {
            event.preventDefault()
            submitted = new FormData(event.target as HTMLFormElement).get('hour')
          }}
        >
          <Picker rootProps={{ actionsRef }} hour={{ name: 'hour', onValueChange }} />
        </form>,
      )

      await scrollOn(hours(), 3.4)
      expect(onValueChange).not.toHaveBeenCalled()
      if (by === 'actions') {
        await act(async () => actionsRef.current!.settle())
      } else if (by === 'press') {
        await pointer(document.body, 'pointerdown')
      } else {
        await dispatch(byTestId('form'), new Event('submit', { bubbles: true, cancelable: true }))
      }

      expect(values(onValueChange)).toEqual(['10'])
      expect(hours().scrollTop).toBe(3 * ROW)
      if (by === 'submit') {
        expect(submitted).toBe('10')
      }
    })

    it.skipIf(!isJSDOM)(
      'submits what a controlled owner keeps, not what it was asked',
      async () => {
        let submitted: unknown
        const onValueChange = vi.fn()
        await mount(
          <form
            data-testid="form"
            onSubmit={(event) => {
              event.preventDefault()
              submitted = new FormData(event.target as HTMLFormElement).get('hour')
            }}
          >
            <Picker hour={{ name: 'hour', defaultValue: undefined, value: '09', onValueChange }} />
          </form>,
        )

        await scrollOn(hours(), 5)
        await dispatch(byTestId('form'), new Event('submit', { bubbles: true, cancelable: true }))

        expect(values(onValueChange)).toEqual(['12'])
        expect(submitted).toBe('09')
      },
    )

    it.skipIf(!isJSDOM)('waits for the rest before it shows an outside value', async () => {
      const { setProps } = await mount(<Picker hour={{ defaultValue: undefined, value: '09' }} />)

      await scrollOn(hours(), 3)
      const before = scrolls.length
      await setProps({ hour: { defaultValue: undefined, value: '12' } })
      await flush()
      expect(scrolls).toHaveLength(before)

      await scrollEnd(hours())
      expect(scrolls.at(-1)!.top).toBe(5 * ROW)
    })
  })

  describe('pressing', () => {
    it('selects the pressed item with reason item-press and moves to it', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)

      await click(option(hours(), '10'))
      await flush()

      expect(values(onValueChange)).toEqual(['10'])
      expect(reasons(onValueChange)).toEqual(['item-press'])
      expect(selected(hours())).toBe('10')
    })

    it('selects nothing on a disabled item', async () => {
      const onValueChange = vi.fn()
      await mount(
        <Picker hour={{ onValueChange, isItemDisabled: (item: string) => item === '10' }} />,
      )

      await click(option(hours(), '10'))

      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected(hours())).toBe('09')
    })

    it.skipIf(!isJSDOM)('only stops a column that is moving', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)

      await scrollOn(hours(), 3)
      await pointer(option(hours(), '11'), 'pointerdown')
      await click(option(hours(), '11'))

      expect(values(onValueChange)).toEqual(['10'])

      await pointer(option(hours(), '11'), 'pointerdown')
      await click(option(hours(), '11'))

      expect(values(onValueChange)).toEqual(['10', '11'])
    })

    it.skipIf(!isJSDOM)('only stops the scroll a key started', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)
      await focusSelected(hours())

      await keydown('End')
      await pointer(option(hours(), '10'), 'pointerdown')
      await click(option(hours(), '10'))

      expect(values(onValueChange)).toEqual(['12'])
      expect(hours().scrollTop).toBe(5 * ROW)
    })
  })

  describe('dragging with the mouse', () => {
    it.skipIf(!isJSDOM)('selects where the drag ends, not the pressed row', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)
      const row = option(hours(), '09')

      await pointer(row, 'pointerdown', { clientY: 100 })
      await pointer(row, 'pointermove', { clientY: 40 })
      expect(hours()).toHaveAttribute('data-dragging')
      expect(hours().scrollTop).toBe(2 * ROW + 60)
      await pointer(row, 'pointercancel', { clientY: 40 })
      await click(option(hours(), '07'))
      expect(onValueChange).not.toHaveBeenCalled()

      await act(async () => {
        hours().scrollTop = scrolls.at(-1)!.top
      })
      await dispatch(hours(), new Event('scroll'))
      await scrollEnd(hours())

      expect(reasons(onValueChange)).toEqual(['drag'])
      expect(hours()).not.toHaveAttribute('data-dragging')
    })
  })

  describe('keys', () => {
    it.each([
      { key: 'ArrowDown', expected: '10' },
      { key: 'ArrowUp', expected: '08' },
      { key: 'Home', expected: '07' },
      { key: 'End', expected: '12' },
      { key: 'PageDown', expected: '12' },
      { key: 'PageUp', expected: '07' },
    ])('$key selects $expected at once and moves focus to it', async ({ key, expected }) => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)
      await focusSelected(hours())

      const event = await keydown(key)
      await flush()

      expect(event.defaultPrevented).toBe(true)
      expect(values(onValueChange)).toEqual([expected])
      expect(reasons(onValueChange)).toEqual(['keyboard'])
      expect(option(hours(), expected)).toHaveFocus()
    })

    it.skipIf(!isJSDOM)('goes on from the row it settles in a controlled column', async () => {
      const onValueChange = vi.fn()
      function Controlled() {
        const [value, setValue] = React.useState('09')
        return (
          <Picker
            hour={{
              defaultValue: undefined,
              value,
              onValueChange: (next: string, details: unknown) => {
                onValueChange(next, details)
                setValue(next)
              },
            }}
          />
        )
      }
      await mount(<Controlled />)
      await focusSelected(hours())

      await scrollOn(hours(), 3)
      await keydown('ArrowDown')
      await flush()

      expect(values(onValueChange)).toEqual(['10', '11'])
      expect(selected(hours())).toBe('11')
      expect(option(hours(), '11')).toHaveFocus()
    })

    it('passes over a disabled item and stops at the ends', async () => {
      const onValueChange = vi.fn()
      await mount(
        <Picker
          hour={{
            onValueChange,
            defaultValue: '11',
            isItemDisabled: (item: string) => item === '12',
          }}
        />,
      )
      await focusSelected(hours())

      await keydown('ArrowDown')
      expect(onValueChange).not.toHaveBeenCalled()

      await keydown('Home')
      await flush()
      await keydown('ArrowUp')

      expect(values(onValueChange)).toEqual(['07'])
    })

    it('leaves Enter and modified keys alone and keeps Space from scrolling', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)
      await focusSelected(hours())

      expect((await keydown('Enter')).defaultPrevented).toBe(false)
      expect(composingKey(document.activeElement!, 'ArrowDown')).toBe(true)
      expect((await keydown('ArrowDown', { ctrlKey: true })).defaultPrevented).toBe(false)
      expect((await keydown(' ')).defaultPrevented).toBe(true)
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('finds a typed number with or without its leading zero', async () => {
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange, defaultValue: '11' }} />)
      await focusSelected(hours())

      await keydown('8')

      expect(values(onValueChange)).toEqual(['08'])
    })

    it('goes through the matches of a repeated letter', async () => {
      const onValueChange = vi.fn()
      await mount(
        <Picker
          hour={{ onValueChange, items: ['March', 'April', 'May'], defaultValue: 'April' }}
        />,
      )
      await focusSelected(hours())

      await keydown('m')
      await flush()
      await keydown('m')

      expect(values(onValueChange)).toEqual(['May', 'March'])
    })

    it.each([
      { direction: 'ltr', next: 'ArrowRight', previous: 'ArrowLeft' },
      { direction: 'rtl', next: 'ArrowLeft', previous: 'ArrowRight' },
    ])(
      'moves between columns with the arrows in $direction',
      async ({ direction, next, previous }) => {
        await mount(
          <Picker
            rootProps={{ style: { direction } }}
            hour={{ style: { direction } }}
            minute={{ style: { direction } }}
          />,
        )
        await focusSelected(hours())

        await keydown(next)
        expect(option(minutes(), '30')).toHaveFocus()
        await keydown(next)
        expect(option(minutes(), '30')).toHaveFocus()
        await keydown(previous)
        expect(option(hours(), '09')).toHaveFocus()
      },
    )

    it('passes over a disabled column', async () => {
      await mount(
        <WheelPicker.Root>
          <Column data-testid="hour" aria-label="Hour" items={HOURS} />
          <Column data-testid="off" aria-label="Off" items={['x']} disabled />
          <Column data-testid="minute" aria-label="Minute" items={MINUTES} />
        </WheelPicker.Root>,
      )
      await focusSelected(hours())

      await keydown('ArrowRight')

      expect(option(minutes(), '00')).toHaveFocus()
    })

    it.skipIf(isJSDOM)('passes over a hidden column', async () => {
      await mount(
        <WheelPicker.Root>
          <Column data-testid="hour" aria-label="Hour" items={HOURS} />
          <div style={{ display: 'none' }}>
            <Column aria-label="Hidden" items={['x']} />
          </div>
          <Column data-testid="minute" aria-label="Minute" items={MINUTES} />
        </WheelPicker.Root>,
      )
      await focusSelected(hours())

      await keydown('ArrowRight')

      expect(option(minutes(), '00')).toHaveFocus()
    })

    it.skipIf(!isJSDOM)('scrolls instantly under reduced motion', async () => {
      vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduce') }))
      try {
        await mount(<Picker />)
        await focusSelected(hours())

        await keydown('ArrowDown')
        await flush()

        expect(scrolls.at(-1)).toEqual({ top: 3 * ROW, behavior: 'instant' })
      } finally {
        vi.unstubAllGlobals()
      }
    })
  })

  describe('prop: disabled', () => {
    it.each([
      { name: 'the Root', props: { rootProps: { disabled: true } } },
      { name: 'the Column', props: { hour: { disabled: true } } },
    ])('takes a column out of use from $name', async ({ props }) => {
      const onValueChange = vi.fn()
      await mount(<Picker {...props} hour={{ ...props.hour, onValueChange }} />)

      expect(hours()).toHaveAttribute('aria-disabled', 'true')
      expect(hours()).toHaveAttribute('data-disabled')
      expect(hours().style.overflowY).toBe('hidden')
      expect(options(hours()).every((each) => each.tabIndex === -1)).toBe(true)
      await click(option(hours(), '10'))
      await act(async () => option(hours(), '09').focus())
      await keydown('ArrowDown')

      expect(onValueChange).not.toHaveBeenCalled()
      expect(selected(hours())).toBe('09')
    })
  })

  describe('linked columns', () => {
    const items = (count: number) => ({ items: days(count), defaultValue: 31 })

    it('takes the last item when the value is gone, at once and with reason none', async () => {
      const onValueChange = vi.fn()
      const { setProps } = await mount(<Picker hour={{ ...items(31), onValueChange }} />)

      await setProps({ hour: { ...items(28), onValueChange } })
      await flush()

      expect(selected(hours())).toBe('28')
      expect(values(onValueChange)).toEqual([28])
      expect(reasons(onValueChange)).toEqual(['none'])
      expect(hours().scrollTop).toBe(27 * ROW)
    })

    it('keeps focus in the column when the focused option goes', async () => {
      const { setProps } = await mount(<Picker hour={items(31)} />)
      await focusSelected(hours())
      expect(option(hours(), '31')).toHaveFocus()

      await setProps({ hour: items(28) })
      await flush()

      expect(option(hours(), '28')).toHaveFocus()
    })

    it('keeps the first item it chose itself when others come before it', async () => {
      const onValueChange = vi.fn()
      const hour = { defaultValue: undefined, onValueChange }
      const { setProps } = await mount(<Picker hour={{ ...hour, items: HOURS }} />)
      expect(selected(hours())).toBe('07')

      await setProps({ hour: { ...hour, items: ['05', '06', ...HOURS] } })
      await flush()

      expect(selected(hours())).toBe('07')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('keeps the value when the items still hold it', async () => {
      const onValueChange = vi.fn()
      const hour = { defaultValue: 15, onValueChange }
      const { setProps } = await mount(<Picker hour={{ ...hour, items: days(31) }} />)

      await setProps({ hour: { ...hour, items: days(28) } })
      await flush()

      expect(selected(hours())).toBe('15')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('tells a controlled owner that keeps a lost value only once', async () => {
      const onValueChange = vi.fn()
      const hour = { value: 31, defaultValue: undefined, onValueChange }
      const { setProps } = await mount(<Picker hour={{ ...hour, items: days(31) }} />)

      await setProps({ hour: { ...hour, items: days(28) } })
      await flush()
      await setProps({ hour: { ...hour, items: days(28) } })
      await flush()

      expect(values(onValueChange)).toEqual([28])
      expect(selected(hours())).toBe('28')
    })
  })

  describe('forms', () => {
    const read = (name: string) => new FormData(byTestId('form') as HTMLFormElement).get(name)

    it('submits the value, and the default again after a reset', async () => {
      const onValueChange = vi.fn()
      await mount(
        <form data-testid="form">
          <Picker hour={{ name: 'hour', onValueChange }} />
        </form>,
      )
      expect(read('hour')).toBe('09')
      await focusSelected(hours())
      await keydown('End')
      expect(read('hour')).toBe('12')

      await act(async () => (byTestId('form') as HTMLFormElement).reset())
      await flush()

      expect(reasons(onValueChange)).toEqual(['keyboard', 'none'])
      expect(selected(hours())).toBe('09')
      expect(read('hour')).toBe('09')
    })

    it('resets through the replacement owner in the same task', async () => {
      const { container } = shadowContainer()
      await render(
        <div>
          <form id="owner" />
          <Picker hour={{ form: 'owner' }} />
        </div>,
        { container },
      )
      await flush()
      const column = container.querySelector('[data-testid="hour"]')!
      await click(option(column, '12'))
      expect(selected(column)).toBe('12')
      const replacement = document.createElement('form')
      replacement.id = 'owner'
      container.querySelector('#owner')!.replaceWith(replacement)
      await act(async () => replacement.reset())
      await flush()
      expect(selected(column)).toBe('09')
    })

    it('resets an unnamed column linked to a local shadow form', async () => {
      const { container } = shadowContainer()
      await render(
        <div>
          <form id="outside" />
          <Picker hour={{ form: 'outside' }} />
        </div>,
        { container },
      )
      await flush()
      const column = container.querySelector('[data-testid="hour"]')!
      await click(option(column, '12'))
      expect(selected(column)).toBe('12')
      await act(async () => container.querySelector('form')!.reset())
      await flush()
      expect(selected(column)).toBe('09')
    })

    it('submits a column outside the form through the form prop', async () => {
      await mount(
        <div>
          <form id="outside" data-testid="form" />
          <Picker hour={{ name: 'hour', form: 'outside' }} />
        </div>,
      )

      expect(read('hour')).toBe('09')
    })

    it.each([
      { name: 'without a name', hour: {} },
      { name: 'when disabled', hour: { name: 'hour', disabled: true } },
    ])('submits nothing $name', async ({ hour }) => {
      await mount(
        <form data-testid="form">
          <Picker hour={hour} />
        </form>,
      )

      expect(read('hour')).toBe(null)
    })
  })

  describe('server rendering', () => {
    it('renders every option, the selection, the tab stop and the hidden input', async () => {
      const { container } = await renderToString(<Picker hour={{ name: 'hour' }} />)

      const column = container.querySelector('[role="listbox"]') as HTMLElement
      expect(options(column).map((each) => each.textContent)).toEqual(HOURS)
      expect(selected(column)).toBe('09')
      expect(options(column).filter((each) => each.getAttribute('tabindex') === '0')).toHaveLength(
        1,
      )
      expect(column.getAttribute('style')).toContain('--wheel-picker-item-height')
      expect(container.querySelector('input[name="hour"]')).toHaveValue('09')
      expect(container.querySelector('script')).toBe(null)
    })

    it('names a column by a label the app linked, before it hydrates', async () => {
      const { container } = await renderToString(
        <WheelPicker.Root aria-label="Time">
          <WheelPicker.ColumnLabel id="hour-name">Hour</WheelPicker.ColumnLabel>
          <Column aria-labelledby="hour-name" items={HOURS} />
        </WheelPicker.Root>,
      )

      expect(container.querySelector('#hour-name')).toHaveTextContent('Hour')
      expect(container.querySelector('[role="listbox"]')).toHaveAttribute(
        'aria-labelledby',
        'hour-name',
      )
    })

    it('renders the script of renderBeforeHydration right after the column', async () => {
      const { container } = await renderToString(
        <Picker hour={{ renderBeforeHydration: true, name: 'hour' }} minute={null} />,
      )

      const column = container.querySelector('[role="listbox"]')!
      expect(column.nextElementSibling?.tagName).toBe('SCRIPT')
    })

    it('hydrates to the value at the middle and reports nothing', async () => {
      const onValueChange = vi.fn()
      const { hydrate } = await renderToString(<Picker hour={{ onValueChange }} />)

      await act(async () => {
        await hydrate()
        await new Promise((resolve) => {
          setTimeout(resolve, 40)
        })
      })

      expect(hours().scrollTop).toBe(2 * ROW)
      expect(screen.getByRole('listbox', { name: 'Hour' })).toBe(hours())
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe.skipIf(isJSDOM)('layout', () => {
    const expectCentred = (column: Element, text: string) => {
      const row = centred(column)
      expect(row.text).toBe(text)
      expect(row.away).toBeLessThan(1)
    }

    it('is five rows high with the value at the middle', async () => {
      await mount(<Picker />)

      expect(hours().getBoundingClientRect().height).toBeCloseTo(5 * ROW, 0)
      expectCentred(hours(), '09')
      expectCentred(minutes(), '30')
    })

    it('keeps the value at the middle with text at twice the size', async () => {
      document.documentElement.style.fontSize = '200%'
      try {
        await mount(<Picker />)

        expect(hours().getBoundingClientRect().height).toBeCloseTo(10 * ROW, 0)
        expectCentred(hours(), '09')
      } finally {
        document.documentElement.style.fontSize = ''
      }
    })

    it('shows the value once a hidden picker is shown', async () => {
      await mount(
        <div data-testid="shell" style={{ display: 'none' }}>
          <Picker />
        </div>,
      )

      byTestId('shell').style.display = 'block'

      await waitFor(() => expect(hours().scrollTop).toBe(2 * ROW))
      expectCentred(hours(), '09')
    })

    it('brings a key press to the middle without scrolling the page', async () => {
      await mount(
        <div style={{ paddingBottom: 3000 }}>
          <Picker />
        </div>,
      )
      await focusSelected(hours())

      await keydown('ArrowDown')

      await waitFor(() => expect(hours().scrollTop).toBe(3 * ROW))
      expectCentred(hours(), '10')
      expect(window.scrollY).toBe(0)
    })

    it('selects once for a turn of the mouse wheel', async () => {
      const { commands } = await import('vitest/browser')
      const onValueChange = vi.fn()
      await mount(<Picker hour={{ onValueChange }} />)

      await act(async () => {
        await (commands as any).wheelOver('[data-testid="hour"]', ROW)
      })

      await waitFor(() => expect(onValueChange).toHaveBeenCalledTimes(1))
      await flush()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(reasons(onValueChange)).toEqual(['scroll'])
      expectCentred(hours(), values(onValueChange)[0])
    })
  })
})

interface Unit {
  id: string
  name?: string
}

const UNITS: Unit[] = [
  { id: 'g', name: 'Gram' },
  { id: 'kg', name: 'Kilogram' },
  { id: 't', name: 'Tonne' },
]
