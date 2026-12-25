import * as React from 'react'
import { describe, expect, it, vi } from 'vitest'
import { DateField } from '@base-ui/react/date-field'
import { Field } from '@base-ui/react/field'
import { Form } from '@base-ui/react/form'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, pasteText } from '#test-utils'
import { act, fireEvent, screen } from '@mui/internal-test-utils'

/**
 * The behavior tests of DateField. Upstream has no DateField, so this file is the spec
 * (`docs/design/log/date-field-research.md` section 7): it is written once in the neutral form
 * and runs on every adapter and on the React mirror. Every test pins `locale` (and `today` when a
 * starting point is read), so nothing depends on the clock or the machine's locale.
 *
 * Typing goes through `beforeinput` (Testing Library's `user.keyboard` sends it), which is what
 * the controller listens to; navigation and editing keys go through `keydown`.
 */

const TODAY = '2026-11-07'

function Dates(props: { rootProps?: Record<string, any>; clear?: boolean; after?: boolean }) {
  const { rootProps = {}, clear = false, after = false } = props
  return (
    <div>
      <DateField.Root aria-label="Birthday" locale="en-US" today={TODAY} {...rootProps}>
        <DateField.Input data-testid="input" />
        {clear ? <DateField.Clear data-testid="clear" /> : null}
      </DateField.Root>
      {after ? <button type="button">after</button> : null}
    </div>
  )
}

/** The input of an editable segment, or the span of a literal (the first one). */
function seg(type: string): HTMLInputElement {
  const found = document.querySelector<HTMLInputElement>(`[data-type="${type}"]`)
  if (!found) {
    throw new Error(`No segment of type ${type}`)
  }
  return found
}

const editable = () =>
  Array.from(document.querySelectorAll<HTMLInputElement>('input[data-type]')).map(
    (element) => element.dataset.type,
  )
const hidden = () => document.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
const group = () => screen.getByRole('group')
const texts = () =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-type]')).map((element) =>
    element.tagName === 'INPUT' ? (element as HTMLInputElement).value : element.textContent,
  )
const isNovember8 = (date: string) => date === '2026-11-08'
const submitted = (form: HTMLFormElement) => Array.from(new FormData(form).entries())

async function focus(type: string) {
  await act(() => seg(type).focus())
  expect(seg(type)).toHaveFocus()
}

function beforeInput(target: HTMLElement, data: string) {
  return fireEvent(
    target,
    new InputEvent('beforeinput', {
      inputType: 'insertText',
      data,
      bubbles: true,
      cancelable: true,
    }),
  )
}

function cut(target: HTMLElement) {
  const data: Record<string, string> = {}
  const event = new Event('cut', { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', {
    value: {
      setData: (type: string, value: string) => {
        data[type] = value
      },
      getData: (type: string) => data[type] ?? '',
    },
  })
  fireEvent(target, event)
  return data
}

describe('<DateField />', () => {
  const { render, renderToString } = createRenderer()

  describe('roles and ARIA', () => {
    it('renders a group named by the root label and the hidden value text', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      const ids = group().getAttribute('aria-labelledby')!.split(' ')
      expect(ids).toHaveLength(2)
      expect(ids[0]).toBe(group().id)
      const valueText = document.getElementById(ids[1])!
      expect(valueText.textContent).toBe('Saturday, November 7, 2026')
      expect(group()).toHaveAccessibleName('Birthday Saturday, November 7, 2026')
    })

    it('leaves the value text empty without a value', async () => {
      await render(<Dates />)
      const ids = group().getAttribute('aria-labelledby')!.split(' ')
      expect(document.getElementById(ids[1])!.textContent).toBe('')
      expect(group()).toHaveAccessibleName('Birthday')
    })

    it('is named by Field.Label and the value text inside a Field', async () => {
      await render(
        <Field.Root>
          <Field.Label data-testid="label">Birthday</Field.Label>
          <DateField.Root locale="en-US" defaultValue="2026-11-07">
            <DateField.Input />
          </DateField.Root>
        </Field.Root>,
      )
      const label = screen.getByTestId('label')
      const ids = group().getAttribute('aria-labelledby')!.split(' ')
      expect(ids[0]).toBe(label.id)
      expect(ids).toHaveLength(2)
      expect(group()).toHaveAccessibleName('Birthday Saturday, November 7, 2026')
      expect(screen.getByRole('spinbutton', { name: 'month Birthday' })).toBe(seg('month'))
    })

    it('renders one spinbutton per editable segment in the locale order', async () => {
      await render(<Dates />)
      const spinbuttons = screen.getAllByRole('spinbutton')
      expect(spinbuttons.map((element) => element.getAttribute('aria-label'))).toEqual([
        'month',
        'day',
        'year',
      ])
      for (const element of spinbuttons) {
        expect(element.tagName).toBe('INPUT')
        expect(element).toHaveAttribute('type', 'text')
        expect(element).not.toHaveAttribute('name')
      }
    })

    it('gives a segment aria-valuemin and aria-valuemax, and aria-valuenow only when filled', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-02-07' }} />)
      expect(seg('day')).toHaveAttribute('aria-valuemin', '1')
      expect(seg('day')).toHaveAttribute('aria-valuemax', '28')
      expect(seg('day')).toHaveAttribute('aria-valuenow', '7')
      expect(seg('day')).not.toHaveAttribute('aria-valuetext')
      expect(seg('year')).toHaveAttribute('aria-valuemin', '1')
      expect(seg('year')).toHaveAttribute('aria-valuemax', '9999')
    })

    it('omits aria-valuenow on an empty segment and gives it the aria-valuetext "Empty"', async () => {
      const { user } = await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      expect(seg('day')).toHaveAttribute('aria-valuenow', '7')

      await focus('day')
      await user.keyboard('{Delete}')
      expect(seg('day')).not.toHaveAttribute('aria-valuenow')
      expect(seg('day')).toHaveAttribute('aria-valuetext', 'Empty')
      expect(seg('day')).toHaveAttribute('aria-valuemin', '1')
      expect(seg('day')).toHaveAttribute('aria-valuemax', '30')
    })

    it('translates the empty text with labels.empty', async () => {
      await render(<Dates rootProps={{ labels: { empty: 'Leer', month: 'Monat' } }} />)
      expect(seg('month')).toHaveAttribute('aria-valuetext', 'Leer')
      expect(seg('month')).toHaveAttribute('aria-label', 'Monat')
    })

    it('reads the month segment as the month name', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      expect(seg('month')).toHaveAttribute('aria-valuenow', '11')
      expect(seg('month')).toHaveAttribute('aria-valuetext', 'November')
    })

    it('renders literals as aria-hidden spans', async () => {
      await render(<Dates />)
      const literals = Array.from(document.querySelectorAll('[data-type="literal"]'))
      expect(literals).toHaveLength(2)
      for (const literal of literals) {
        expect(literal.tagName).toBe('SPAN')
        expect(literal).toHaveAttribute('aria-hidden', 'true')
        expect(literal.textContent).toBe('/')
      }
    })

    it('shows the placeholders mm/dd/yyyy and empty values', async () => {
      await render(<Dates />)
      expect(seg('month')).toHaveAttribute('placeholder', 'mm')
      expect(seg('day')).toHaveAttribute('placeholder', 'dd')
      expect(seg('year')).toHaveAttribute('placeholder', 'yyyy')
      expect(texts()).toEqual(['', '/', '', '/', ''])
      expect(seg('month')).toHaveAttribute('data-placeholder')
    })

    it('marks numeric segments with inputmode numeric', async () => {
      await render(<Dates />)
      for (const type of ['month', 'day', 'year']) {
        expect(seg(type)).toHaveAttribute('inputmode', 'numeric')
        expect(seg(type)).toHaveAttribute('autocomplete', 'off')
      }
    })

    it('puts the bday autocomplete tokens on the segments with autoComplete="bday"', async () => {
      await render(<Dates rootProps={{ autoComplete: 'bday' }} />)
      expect(seg('year')).toHaveAttribute('autocomplete', 'bday-year')
      expect(seg('month')).toHaveAttribute('autocomplete', 'bday-month')
      expect(seg('day')).toHaveAttribute('autocomplete', 'bday-day')
    })

    it('puts aria-invalid on the segments and not on the group', async () => {
      await render(<Dates rootProps={{ invalid: true }} />)
      for (const type of ['month', 'day', 'year']) {
        expect(seg(type)).toHaveAttribute('aria-invalid', 'true')
        expect(seg(type)).toHaveAttribute('data-invalid')
      }
      expect(group()).not.toHaveAttribute('aria-invalid')
      expect(group()).toHaveAttribute('data-invalid')
    })

    it('does not put aria-invalid on valid segments', async () => {
      await render(<Dates />)
      expect(seg('month')).not.toHaveAttribute('aria-invalid')
      expect(group()).not.toHaveAttribute('data-invalid')
    })

    it('drops the value attributes with segmentRole="textbox"', async () => {
      await render(<Dates rootProps={{ segmentRole: 'textbox', defaultValue: '2026-11-07' }} />)
      expect(screen.queryAllByRole('spinbutton')).toHaveLength(0)
      const month = screen.getAllByRole('textbox')[0]
      expect(month).toBe(seg('month'))
      expect(month).not.toHaveAttribute('aria-valuenow')
      expect(month).not.toHaveAttribute('aria-valuemin')
      expect(month).not.toHaveAttribute('aria-valuemax')
      expect(month).not.toHaveAttribute('aria-valuetext')
      expect(month).toHaveValue('11')
    })
  })

  describe('typing', () => {
    it('types a whole date, moving on as each segment completes', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onValueChange }} />)
      await focus('month')
      await user.keyboard('11')
      expect(seg('day')).toHaveFocus()
      await user.keyboard('07')
      expect(seg('year')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('2026')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
      expect(onValueChange.mock.calls[0][1].reason).toBe('type')
      expect(texts()).toEqual(['11', '/', '7', '/', '2026'])
    })

    it.each([2, 3, 9])('advances at once after month %s', async (digit) => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard(String(digit))
      expect(seg('month')).toHaveValue(String(digit))
      expect(seg('day')).toHaveFocus()
    })

    it('waits after month 1, since 10 to 12 may follow', async () => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard('1')
      expect(seg('month')).toHaveFocus()
      expect(seg('month')).toHaveValue('1')
      await user.keyboard('2')
      expect(seg('month')).toHaveValue('12')
      expect(seg('day')).toHaveFocus()
    })

    it('restarts a segment with the digit that would overflow it', async () => {
      const { user } = await render(<Dates rootProps={{ autoAdvance: false }} />)
      await focus('month')
      await user.keyboard('1')
      await user.keyboard('5')
      expect(seg('month')).toHaveValue('5')
      expect(seg('month')).toHaveAttribute('aria-valuenow', '5')
    })

    it('advances the day by the month length: 3 waits in January, advances in February', async () => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard('2')
      await user.keyboard('3')
      expect(seg('day')).toHaveValue('3')
      expect(seg('year')).toHaveFocus()

      await focus('month')
      await user.keyboard('{Delete}')
      await user.keyboard('1')
      await act(() => seg('day').focus())
      await user.keyboard('{Delete}')
      await user.keyboard('3')
      expect(seg('day')).toHaveFocus()
    })

    it('advances a year only at four digits', async () => {
      const { user } = await render(<Dates />)
      await focus('year')
      await user.keyboard('202')
      expect(seg('year')).toHaveValue('202')
      expect(seg('year')).toHaveFocus()
    })

    it('keeps focus on the segment with autoAdvance={false}', async () => {
      const { user } = await render(<Dates rootProps={{ autoAdvance: false }} />)
      await focus('month')
      await user.keyboard('11')
      expect(seg('month')).toHaveValue('11')
      expect(seg('month')).toHaveFocus()
      await user.keyboard('3')
      expect(seg('month')).toHaveValue('3')
      expect(seg('month')).toHaveFocus()
    })

    it('moves on when the separator is typed into a filled segment', async () => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard('1')
      expect(seg('month')).toHaveFocus()
      await user.keyboard('/')
      expect(seg('month')).toHaveValue('1')
      expect(seg('day')).toHaveFocus()
    })

    it('replaces a filled date typed with its separators', async () => {
      const { user } = await render(<Dates rootProps={{ defaultValue: '2020-01-05' }} />)
      await focus('month')
      await user.keyboard('12/25/2027')
      expect(texts()).toEqual(['12', '/', '25', '/', '2027'])
    })

    it('does not move on when the separator is typed into an empty segment', async () => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard('/')
      expect(seg('month')).toHaveFocus()
      expect(seg('month')).toHaveValue('')
    })

    it('picks a month by its name: n then o is November', async () => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard('no')
      expect(seg('month')).toHaveValue('11')
      expect(seg('month')).toHaveAttribute('aria-valuetext', 'November')
      expect(seg('day')).toHaveFocus()
      expect(seg('day')).toHaveValue('')
    })

    it('narrows a month name prefix: j u l is July', async () => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard('ju')
      expect(seg('month')).toHaveFocus()
      await user.keyboard('l')
      expect(seg('month')).toHaveValue('7')
      expect(seg('day')).toHaveFocus()
    })

    it('ignores letters in the day and year segments', async () => {
      const { user } = await render(<Dates />)
      await focus('day')
      await user.keyboard('n')
      expect(seg('day')).toHaveValue('')
      expect(seg('day')).toHaveFocus()
      expect(seg('month')).toHaveValue('')
      await focus('year')
      await user.keyboard('x')
      expect(seg('year')).toHaveValue('')
    })

    it('applies a multi-character insertText (an IME commit) to the segments in turn', async () => {
      const onValueChange = vi.fn()
      await render(<Dates rootProps={{ onValueChange }} />)
      await focus('month')
      await beforeInput(seg('month'), '11072026')
      expect(texts()).toEqual(['11', '/', '7', '/', '2026'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
    })

    it('reads full-width digits as their ASCII form', async () => {
      const onValueChange = vi.fn()
      await render(<Dates rootProps={{ onValueChange, defaultValue: '2020-11-07' }} />)
      await focus('year')
      await beforeInput(seg('year'), '２０２６')
      expect(seg('year')).toHaveValue('2026')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
    })

    it('reads a full-width letter as its ASCII form (NFKC): ｎ is November', async () => {
      await render(<Dates />)
      await focus('month')
      await beforeInput(seg('month'), 'ｎ')
      expect(seg('month')).toHaveValue('11')
      expect(seg('day')).toHaveFocus()
    })

    it('cancels the beforeinput it handles', async () => {
      await render(<Dates />)
      await focus('month')
      const notCanceled = await beforeInput(seg('month'), '3')
      expect(notCanceled).toBe(false)
      expect(seg('month')).toHaveValue('3')
    })

    it('waits for compositionend and then applies the committed digits', async () => {
      await render(<Dates />)
      await focus('month')
      await fireEvent.compositionStart(seg('month'))
      await fireEvent(
        seg('month'),
        new InputEvent('beforeinput', {
          inputType: 'insertCompositionText',
          data: '１',
          bubbles: true,
          cancelable: true,
        }),
      )
      expect(seg('month')).toHaveAttribute('data-placeholder')
      await fireEvent.compositionEnd(seg('month'), { data: '１１' })
      expect(seg('month')).toHaveValue('11')
      expect(seg('day')).toHaveFocus()
    })
  })

  describe('keyboard', () => {
    it('ArrowUp on an empty segment starts from placeholderValue', async () => {
      const { user } = await render(<Dates rootProps={{ placeholderValue: '2020-05-15' }} />)
      await focus('month')
      await user.keyboard('{ArrowUp}')
      expect(seg('month')).toHaveValue('5')
      await focus('year')
      await user.keyboard('{ArrowDown}')
      expect(seg('year')).toHaveValue('2020')
    })

    it('ArrowUp on an empty segment starts from today without placeholderValue', async () => {
      const { user } = await render(<Dates />)
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(seg('day')).toHaveValue('7')
      await user.keyboard('{ArrowUp}')
      expect(seg('day')).toHaveValue('8')
    })

    it('ArrowUp and ArrowDown wrap inside the segment without carrying into the next', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-12-31', onValueChange }} />,
      )
      await focus('month')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-01-31')
      expect(onValueChange.mock.calls[0][1].reason).toBe('step')
      await user.keyboard('{ArrowDown}')
      expect(onValueChange.mock.calls[1][0]).toBe('2026-12-31')
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange.mock.calls[2][0]).toBe('2026-12-01')
      await user.keyboard('{ArrowDown}')
      expect(onValueChange.mock.calls[3][0]).toBe('2026-12-31')
    })

    it.each([
      { segment: 'day', key: 'PageUp', expected: '2026-11-14' },
      { segment: 'day', key: 'PageDown', expected: '2026-11-30' },
      { segment: 'month', key: 'PageUp', expected: '2026-02-07' },
      { segment: 'month', key: 'PageDown', expected: '2026-08-07' },
      { segment: 'year', key: 'PageUp', expected: '2036-11-07' },
      { segment: 'year', key: 'PageDown', expected: '2016-11-07' },
    ])('$key moves the $segment by its page amount', async ({ segment, key, expected }) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-07', onValueChange }} />,
      )
      await focus(segment)
      await user.keyboard(`{${key}}`)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(expected)
    })

    it('Home and End set the segment to its smallest and largest number', async () => {
      const { user } = await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      await focus('day')
      await user.keyboard('{End}')
      expect(seg('day')).toHaveValue('30')
      await user.keyboard('{Home}')
      expect(seg('day')).toHaveValue('1')
      await focus('month')
      await user.keyboard('{End}')
      expect(seg('month')).toHaveValue('12')
    })

    it('ArrowRight and ArrowLeft move between the editable segments', async () => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard('{ArrowRight}')
      expect(seg('day')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(seg('year')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(seg('year')).toHaveFocus()
      await user.keyboard('{ArrowLeft}{ArrowLeft}')
      expect(seg('month')).toHaveFocus()
      await user.keyboard('{ArrowLeft}')
      expect(seg('month')).toHaveFocus()
    })

    it('swaps ArrowLeft and ArrowRight inside a right-to-left DirectionProvider', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Dates />
        </DirectionProvider>,
      )
      await focus('day')
      await user.keyboard('{ArrowLeft}')
      expect(seg('year')).toHaveFocus()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(seg('month')).toHaveFocus()
    })

    it('swaps ArrowLeft and ArrowRight for the ar-EG locale', async () => {
      const { user } = await render(<Dates rootProps={{ locale: 'ar-EG' }} />)
      expect(editable()).toEqual(['day', 'month', 'year'])
      await focus('month')
      await user.keyboard('{ArrowLeft}')
      expect(seg('year')).toHaveFocus()
      await user.keyboard('{ArrowRight}{ArrowRight}')
      expect(seg('day')).toHaveFocus()
    })

    it('Backspace drops the last digit', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-07', onValueChange }} />,
      )
      await focus('year')
      await user.keyboard('{Backspace}')
      expect(seg('year')).toHaveValue('202')
      expect(onValueChange).not.toHaveBeenCalled()
      await focus('month')
      await user.keyboard('{Backspace}')
      expect(seg('month')).toHaveValue('1')
    })

    it('Backspace on an empty segment moves to the previous one', async () => {
      const { user } = await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      await focus('day')
      await user.keyboard('{Delete}')
      expect(seg('day')).toHaveValue('')
      await user.keyboard('{Backspace}')
      expect(seg('month')).toHaveFocus()
      expect(seg('month')).toHaveValue('11')
    })

    it('Backspace on a filled segment stays in it', async () => {
      const { user } = await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      await focus('day')
      await user.keyboard('{Backspace}')
      expect(seg('day')).toHaveFocus()
      expect(seg('day')).toHaveValue('')
    })

    it('Delete clears the segment', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-07', onValueChange }} />,
      )
      await focus('year')
      await user.keyboard('{Delete}')
      expect(seg('year')).toHaveValue('')
      expect(seg('year')).toHaveFocus()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
    })

    it('cut copies the segment text and clears it', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      await focus('year')
      const data = cut(seg('year'))
      expect(data['text/plain']).toBe('2026')
      expect(seg('year')).toHaveValue('')
    })

    it('makes every editable segment a tab stop', async () => {
      const { user } = await render(<Dates clear after />)
      await user.keyboard('{Tab}')
      expect(seg('month')).toHaveFocus()
      await user.keyboard('{Tab}')
      expect(seg('day')).toHaveFocus()
      await user.keyboard('{Tab}')
      expect(seg('year')).toHaveFocus()
      await user.keyboard('{Tab}')
      expect(screen.getByRole('button', { name: 'after' })).toHaveFocus()
      expect(screen.getByTestId('clear')).toHaveAttribute('tabindex', '-1')
    })

    it.each(['Enter', 'Escape', 'Tab'])('does not capture %s', async (key) => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      await focus('day')
      const notCanceled = await fireEvent.keyDown(seg('day'), { key })
      expect(notCanceled).toBe(true)
    })

    it('captures ArrowUp (the sibling of the not-captured keys)', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      await focus('day')
      const notCanceled = await fireEvent.keyDown(seg('day'), { key: 'ArrowUp' })
      expect(notCanceled).toBe(false)
      expect(seg('day')).toHaveValue('8')
    })

    it.each([
      { name: 'Ctrl', modifier: { ctrlKey: true } },
      { name: 'Meta', modifier: { metaKey: true } },
      { name: 'Alt', modifier: { altKey: true } },
    ])('leaves $name with an arrow key untouched', async ({ modifier }) => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      await focus('day')
      const up = await fireEvent.keyDown(seg('day'), { key: 'ArrowUp', ...modifier })
      expect(up).toBe(true)
      const right = await fireEvent.keyDown(seg('day'), { key: 'ArrowRight', ...modifier })
      expect(right).toBe(true)
      expect(seg('day')).toHaveValue('7')
      expect(seg('day')).toHaveFocus()
    })
  })

  describe('paste', () => {
    it('fills every segment from the ISO form', async () => {
      const onValueChange = vi.fn()
      await render(<Dates rootProps={{ onValueChange }} />)
      await focus('day')
      await pasteText(seg('day'), '2026-11-07')
      expect(texts()).toEqual(['11', '/', '7', '/', '2026'])
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
      expect(onValueChange.mock.calls[0][1].reason).toBe('paste')
    })

    it('fills every segment from the displayed form', async () => {
      const onValueChange = vi.fn()
      await render(<Dates rootProps={{ onValueChange }} />)
      await focus('month')
      await pasteText(seg('month'), '11/07/2026')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
    })

    it('maps the displayed form of de-DE in its order', async () => {
      const onValueChange = vi.fn()
      await render(<Dates rootProps={{ onValueChange, locale: 'de-DE' }} />)
      await focus('day')
      await pasteText(seg('day'), '07.11.2026')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
    })

    it.each(['hello', '13/45/2026', '02/30/2026'])(
      'ignores the unparseable text %s',
      async (text) => {
        const onValueChange = vi.fn()
        await render(<Dates rootProps={{ onValueChange }} />)
        await focus('month')
        await pasteText(seg('month'), text)
        expect(texts()).toEqual(['', '/', '', '/', ''])
        expect(onValueChange).not.toHaveBeenCalled()
      },
    )

    it('types a digits-only paste into the focused segment', async () => {
      await render(<Dates />)
      await focus('year')
      await pasteText(seg('year'), '1999')
      expect(texts()).toEqual(['', '/', '', '/', '1999'])
    })
  })

  describe('value', () => {
    it('never reports a partial value, and reports incomplete parts instead', async () => {
      const onValueChange = vi.fn()
      const onIncompleteChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onValueChange, onIncompleteChange }} />)
      await focus('month')
      await user.keyboard('11')
      expect(onIncompleteChange).toHaveBeenCalledTimes(1)
      expect(onIncompleteChange.mock.calls[0][0]).toMatchObject({
        month: 11,
        day: null,
        year: null,
      })
      await user.keyboard('07')
      expect(onIncompleteChange).toHaveBeenCalledTimes(2)
      expect(onIncompleteChange.mock.calls[1][0]).toMatchObject({ month: 11, day: 7, year: null })
      await user.keyboard('202')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('6')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls.every(([value]) => value === '2026-11-07')).toBe(true)
    })

    it('does not commit while a segment is half typed; blur commits it with reason blur', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onValueChange }} after />)
      await focus('day')
      await user.keyboard('07')
      await user.keyboard('2026')
      await focus('month')
      await user.keyboard('1')
      expect(seg('month')).toHaveFocus()
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'after' }))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('2026-01-07')
      expect(onValueChange.mock.calls[0][1].reason).toBe('blur')
    })

    it('clamps the day on blur when a short year makes it too large, with reason blur', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ onValueChange, defaultValue: '2024-02-29' }} after />,
      )
      await focus('year')
      await user.keyboard('202')
      expect(seg('day')).toHaveValue('29')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'after' }))
      expect(seg('day')).toHaveValue('28')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('0202-02-28')
      expect(onValueChange.mock.calls[0][1].reason).toBe('blur')
    })

    it('takes a year of fewer than four digits as that year on blur', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ onValueChange, defaultValue: '2026-11-07' }} after />,
      )
      await focus('year')
      await user.keyboard('26')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.click(screen.getByRole('button', { name: 'after' }))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe('0026-11-07')
    })

    it('clamps the day when the month changes: 31 then February is February 28', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ onValueChange }} />)
      await focus('day')
      await user.keyboard('31')
      await user.keyboard('2026')
      expect(seg('day')).toHaveValue('31')
      await focus('month')
      await user.keyboard('2')
      expect(seg('day')).toHaveValue('28')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-02-28')
    })

    it('accepts February 29 with an empty year and clamps it once the year is not leap', async () => {
      const { user } = await render(<Dates />)
      await focus('month')
      await user.keyboard('229')
      expect(seg('day')).toHaveValue('29')
      expect(seg('day')).toHaveAttribute('aria-valuemax', '29')
      await user.keyboard('2026')
      expect(seg('day')).toHaveValue('28')
    })

    it('reports null with reason clear when a complete value loses a segment', async () => {
      const onValueChange = vi.fn()
      const onIncompleteChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-07', onValueChange, onIncompleteChange }} />,
      )
      await focus('day')
      await user.keyboard('{Delete}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear')
      expect(seg('month')).toHaveValue('11')
      expect(seg('year')).toHaveValue('2026')
      expect(onIncompleteChange.mock.calls.at(-1)[0]).toMatchObject({
        month: 11,
        day: null,
        year: 2026,
      })
    })

    it('reports null with reason clear when Backspace removes the last digit of a complete value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-07', onValueChange }} />,
      )
      await focus('day')
      await user.keyboard('{Backspace}')
      expect(seg('day')).toHaveValue('')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear')
    })

    it('shows defaultValue', async () => {
      await render(<Dates rootProps={{ defaultValue: '2026-11-07' }} />)
      expect(texts()).toEqual(['11', '/', '7', '/', '2026'])
      expect(group()).toHaveAttribute('data-filled')
      expect(group()).not.toHaveAttribute('data-empty')
    })

    it('replaces the segments when a controlled value changes from outside', async () => {
      const { setProps } = await render(
        <DateField.Root aria-label="Birthday" locale="en-US" value="2026-11-07">
          <DateField.Input />
        </DateField.Root>,
      )
      expect(texts()).toEqual(['11', '/', '7', '/', '2026'])
      await setProps({ value: '2020-01-02' })
      expect(texts()).toEqual(['1', '/', '2', '/', '2020'])
      await setProps({ value: null })
      expect(texts()).toEqual(['', '/', '', '/', ''])
    })

    it('keeps a controlled value that does not change and restores its segments', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <DateField.Root
          aria-label="Birthday"
          locale="en-US"
          value="2026-11-07"
          onValueChange={onValueChange}
        >
          <DateField.Input />
        </DateField.Root>,
      )
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-08')
      expect(seg('day')).toHaveValue('7')
    })

    it('restores the segments when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-07', onValueChange }} />,
      )
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(seg('day')).toHaveValue('7')
      expect(hidden()).toHaveValue('2026-11-07')
    })

    it('changes the segments when onValueChange does not cancel (the sibling)', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-07', onValueChange }} />,
      )
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(seg('day')).toHaveValue('8')
      expect(hidden()).toHaveValue('2026-11-08')
    })

    it('Clear clears a partial value', async () => {
      const onIncompleteChange = vi.fn()
      const { user } = await render(<Dates clear rootProps={{ onIncompleteChange }} />)
      await focus('month')
      await user.keyboard('11')
      expect(group()).toHaveAttribute('data-incomplete')
      await user.click(screen.getByTestId('clear'))
      expect(texts()).toEqual(['', '/', '', '/', ''])
      expect(group()).toHaveAttribute('data-empty')
      expect(group()).not.toHaveAttribute('data-incomplete')
      expect(screen.getByTestId('clear')).toHaveAttribute('aria-label', 'Clear')
    })

    it('Clear clears a complete value with reason clear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates clear rootProps={{ onValueChange, defaultValue: '2026-11-07' }} />,
      )
      await user.click(screen.getByTestId('clear'))
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear')
    })

    it('shows the leading zeros with forceLeadingZeros without changing the value', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates
          rootProps={{ forceLeadingZeros: true, defaultValue: '2026-01-07', onValueChange }}
        />,
      )
      expect(texts()).toEqual(['01', '/', '07', '/', '2026'])
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(seg('day')).toHaveValue('08')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-01-08')
    })

    it('shows no leading zeros with forceLeadingZeros={false}', async () => {
      await render(<Dates rootProps={{ forceLeadingZeros: false, defaultValue: '2026-01-07' }} />)
      expect(texts()).toEqual(['1', '/', '7', '/', '2026'])
    })
  })

  describe('min, max and unavailable dates', () => {
    it('marks a value before min invalid without blocking it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ min: '2026-11-05', defaultValue: '2026-11-06', onValueChange }} />,
      )
      expect(seg('day')).not.toHaveAttribute('aria-invalid')
      expect(hidden().validity.rangeUnderflow).toBe(false)
      await focus('day')
      await user.keyboard('{ArrowDown}{ArrowDown}')
      expect(onValueChange.mock.calls.at(-1)[0]).toBe('2026-11-04')
      expect(seg('day')).toHaveAttribute('aria-invalid', 'true')
      expect(group()).toHaveAttribute('data-invalid')
      expect(hidden()).toHaveAttribute('min', '2026-11-05')
      expect(hidden().validity.rangeUnderflow).toBe(true)
    })

    it('marks a value after max invalid', async () => {
      await render(<Dates rootProps={{ max: '2026-11-05', defaultValue: '2026-11-06' }} />)
      expect(seg('day')).toHaveAttribute('aria-invalid', 'true')
      expect(hidden()).toHaveAttribute('max', '2026-11-05')
      expect(hidden().validity.rangeOverflow).toBe(true)
    })

    it('blocks submission of an unavailable date until corrected', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Dates
            rootProps={{ name: 'day', isDateUnavailable: isNovember8, defaultValue: '2026-11-07' }}
          />
        </form>,
      )
      const form = screen.getByTestId<HTMLFormElement>('form')
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(form.checkValidity()).toBe(false)
      await user.keyboard('{ArrowUp}')
      expect(form.checkValidity()).toBe(true)
    })

    it('marks a date isDateUnavailable rejects invalid', async () => {
      const { user } = await render(
        <Dates rootProps={{ isDateUnavailable: isNovember8, defaultValue: '2026-11-07' }} />,
      )
      expect(seg('day')).not.toHaveAttribute('aria-invalid')
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(seg('day')).toHaveAttribute('aria-invalid', 'true')
      expect(group()).toHaveAttribute('data-invalid')
    })

    it('warns in development when min is after max', async () => {
      await expect(async () => {
        await render(<Dates rootProps={{ min: '2026-11-20', max: '2026-11-10' }} />)
      }).toWarnDev('DateField: `min` (2026-11-20) is after `max` (2026-11-10)')
    })
  })

  describe('locales', () => {
    it.each([
      { locale: 'en-US', order: ['month', 'day', 'year'], text: ['11', '/', '7', '/', '2026'] },
      { locale: 'de-DE', order: ['day', 'month', 'year'], text: ['7', '.', '11', '.', '2026'] },
      { locale: 'ja-JP', order: ['year', 'month', 'day'], text: ['2026', '/', '11', '/', '7'] },
      {
        locale: 'ar-EG',
        order: ['day', 'month', 'year'],
        text: ['٧', '‏/', '١١', '‏/', '٢٠٢٦'],
      },
    ])('orders the segments and literals for $locale', async ({ locale, order, text }) => {
      await render(<Dates rootProps={{ locale, defaultValue: '2026-11-07' }} />)
      expect(editable()).toEqual(order)
      expect(texts()).toEqual(text)
    })

    it('uses en-US when no locale is given', async () => {
      await render(
        <DateField.Root aria-label="Birthday" defaultValue="2026-11-07">
          <DateField.Input />
        </DateField.Root>,
      )
      expect(editable()).toEqual(['month', 'day', 'year'])
    })

    it('accepts and shows Arabic-Indic digits in ar-EG', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Dates rootProps={{ locale: 'ar-EG', onValueChange }} />)
      await focus('day')
      await user.keyboard('٠٧')
      expect(seg('day')).toHaveValue('٧')
      expect(seg('month')).toHaveFocus()
      await user.keyboard('11٢٠٢٦')
      expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
      expect(seg('year')).toHaveValue('٢٠٢٦')
    })

    it('names the segments in the locale', async () => {
      await render(<Dates rootProps={{ locale: 'de-DE' }} />)
      expect(seg('month')).toHaveAttribute('aria-label', 'Monat')
      expect(seg('month')).toHaveAttribute('placeholder', '––')
    })
  })

  describe('form', () => {
    it('renders a hidden native date input with name, required, min and max', async () => {
      await render(
        <Dates
          rootProps={{ name: 'birthday', required: true, min: '2000-01-01', max: '2030-12-31' }}
        />,
      )
      const input = hidden()
      expect(input).toHaveAttribute('type', 'date')
      expect(input).toHaveAttribute('name', 'birthday')
      expect(input).toBeRequired()
      expect(input).toHaveAttribute('min', '2000-01-01')
      expect(input).toHaveAttribute('max', '2030-12-31')
      expect(input).toHaveAttribute('tabindex', '-1')
    })

    it('submits the canonical value under the name, and the segments never submit', async () => {
      await render(
        <form data-testid="form">
          <Dates rootProps={{ name: 'birthday', defaultValue: '2026-11-07' }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['birthday', '2026-11-07'],
      ])
    })

    it('submits an empty string without a value', async () => {
      await render(
        <form data-testid="form">
          <Dates rootProps={{ name: 'birthday' }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([['birthday', '']])
    })

    it('does not submit a disabled field', async () => {
      await render(
        <form data-testid="form">
          <Dates rootProps={{ name: 'birthday', defaultValue: '2026-11-07', disabled: true }} />
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([])
    })

    it('makes a required empty field fail valueMissing', async () => {
      const { user } = await render(<Dates rootProps={{ name: 'birthday', required: true }} />)
      expect(hidden().validity.valueMissing).toBe(true)
      await focus('month')
      await user.keyboard('11072026')
      expect(hidden().validity.valueMissing).toBe(false)
    })

    it('sets the incomplete message as custom validity while partial, and clears it once complete', async () => {
      const { user } = await render(<Dates rootProps={{ name: 'birthday' }} />)
      expect(hidden().validity.customError).toBe(false)
      await focus('month')
      await user.keyboard('11')
      expect(hidden().validity.customError).toBe(true)
      expect(hidden().validationMessage).toBe('Please fill in every part of the value.')
      await user.keyboard('072026')
      expect(hidden().validity.customError).toBe(false)
    })

    it('translates the incomplete message with labels.incomplete', async () => {
      const { user } = await render(
        <Dates rootProps={{ name: 'birthday', labels: { incomplete: 'Unvollständig' } }} />,
      )
      await focus('month')
      await user.keyboard('11')
      expect(hidden().validationMessage).toBe('Unvollständig')
    })

    it('moves focus from the hidden input to the first empty segment', async () => {
      const { user } = await render(<Dates rootProps={{ name: 'birthday' }} />)
      await focus('month')
      await user.keyboard('11')
      await act(() => seg('month').blur())
      await act(() => hidden().focus())
      expect(seg('day')).toHaveFocus()
    })

    it('blocks requestSubmit with a partial value', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const { user } = await render(
        <form data-testid="form" onSubmit={onSubmit}>
          <Dates rootProps={{ name: 'birthday' }} />
        </form>,
      )
      await focus('month')
      await user.keyboard('11')
      const form = screen.getByTestId('form') as HTMLFormElement
      expect(form.checkValidity()).toBe(false)
      await act(() => form.requestSubmit())
      expect(onSubmit).not.toHaveBeenCalled()
      await user.keyboard('072026')
      expect(form.checkValidity()).toBe(true)
    })
  })

  describe('Field integration', () => {
    it('takes the Field name and submits under it', async () => {
      await render(
        <form data-testid="form">
          <Field.Root name="birthday">
            <Field.Label>Birthday</Field.Label>
            <DateField.Root locale="en-US" defaultValue="2026-11-07">
              <DateField.Input />
            </DateField.Root>
          </Field.Root>
        </form>,
      )
      expect(submitted(screen.getByTestId('form') as HTMLFormElement)).toEqual([
        ['birthday', '2026-11-07'],
      ])
    })

    it('sets data-touched when focus leaves the group, not between segments', async () => {
      const { user } = await render(
        <Field.Root data-testid="field">
          <Field.Label>Birthday</Field.Label>
          <DateField.Root locale="en-US">
            <DateField.Input />
          </DateField.Root>
          <button type="button">after</button>
        </Field.Root>,
      )
      const field = screen.getByTestId('field')
      await focus('month')
      expect(field).toHaveAttribute('data-focused')
      await user.keyboard('{Tab}')
      expect(seg('day')).toHaveFocus()
      expect(field).not.toHaveAttribute('data-touched')
      await user.click(screen.getByRole('button', { name: 'after' }))
      expect(field).toHaveAttribute('data-touched')
      expect(field).not.toHaveAttribute('data-focused')
    })

    it('sets data-dirty and data-filled once a value is typed', async () => {
      const { user } = await render(
        <Field.Root data-testid="field">
          <Field.Label>Birthday</Field.Label>
          <DateField.Root locale="en-US">
            <DateField.Input />
          </DateField.Root>
        </Field.Root>,
      )
      const field = screen.getByTestId('field')
      expect(field).not.toHaveAttribute('data-dirty')
      expect(field).not.toHaveAttribute('data-filled')
      await focus('month')
      await user.keyboard('1107')
      expect(field).not.toHaveAttribute('data-filled')
      await user.keyboard('2026')
      expect(field).toHaveAttribute('data-dirty')
      expect(field).toHaveAttribute('data-filled')
    })

    it('validates on blur with a custom validate', async () => {
      const validate = vi.fn((value: unknown) => (value === '2026-11-07' ? 'Taken' : null))
      const { user } = await render(
        <Field.Root data-testid="field" validate={validate} validationMode="onBlur">
          <Field.Label>Birthday</Field.Label>
          <DateField.Root locale="en-US">
            <DateField.Input />
          </DateField.Root>
          <Field.Error data-testid="error" />
          <button type="button">after</button>
        </Field.Root>,
      )
      await focus('month')
      await user.keyboard('11072026')
      expect(screen.getByTestId('field')).not.toHaveAttribute('data-invalid')
      await user.click(screen.getByRole('button', { name: 'after' }))
      expect(validate).toHaveBeenCalled()
      expect(validate.mock.calls.at(-1)![0]).toBe('2026-11-07')
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Taken')
      expect(seg('day')).toHaveAttribute('aria-invalid', 'true')
      expect(seg('day').getAttribute('aria-errormessage')).toBe(screen.getByTestId('error').id)
      expect(seg('day').getAttribute('aria-describedby')).toContain(screen.getByTestId('error').id)
      expect(group()).not.toHaveAttribute('aria-invalid')
    })

    it('shows Field.Error match="rangeUnderflow" for a date before min', async () => {
      const { user } = await render(
        <Form>
          <Field.Root data-testid="field" name="birthday">
            <Field.Label>Birthday</Field.Label>
            <DateField.Root locale="en-US" min="2026-11-05" defaultValue="2026-11-06">
              <DateField.Input />
            </DateField.Root>
            <Field.Error match="rangeUnderflow" data-testid="error">
              Too early
            </Field.Error>
          </Field.Root>
          <button type="submit">submit</button>
        </Form>,
      )
      await focus('day')
      await user.keyboard('{ArrowDown}{ArrowDown}')
      await user.click(screen.getByText('submit'))
      expect(screen.getByTestId('field')).toHaveAttribute('data-invalid')
      expect(screen.getByTestId('error').textContent).toBe('Too early')
    })

    it('puts the description on the first segment only while valid', async () => {
      await render(
        <Field.Root>
          <Field.Label>Birthday</Field.Label>
          <DateField.Root locale="en-US">
            <DateField.Input />
          </DateField.Root>
          <Field.Description data-testid="description">mm/dd/yyyy</Field.Description>
        </Field.Root>,
      )
      const id = screen.getByTestId('description').id
      expect(seg('month').getAttribute('aria-describedby')).toContain(id)
      expect(seg('day')).not.toHaveAttribute('aria-describedby')
    })

    it('is disabled by a disabled Field', async () => {
      await render(
        <Field.Root disabled>
          <Field.Label>Birthday</Field.Label>
          <DateField.Root locale="en-US">
            <DateField.Input />
          </DateField.Root>
        </Field.Root>,
      )
      expect(seg('month')).toBeDisabled()
      expect(group()).toHaveAttribute('aria-disabled', 'true')
    })
  })

  describe('readOnly, disabled, required', () => {
    it('blocks typing and stepping when readOnly, but navigation works', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ readOnly: true, defaultValue: '2026-11-07', onValueChange }} />,
      )
      expect(seg('day')).toHaveAttribute('readonly')
      expect(seg('day')).toHaveAttribute('aria-readonly', 'true')
      expect(group()).toHaveAttribute('data-readonly')
      await focus('day')
      await user.keyboard('3{ArrowUp}{Delete}{Backspace}')
      await pasteText(seg('day'), '2020-01-01')
      expect(seg('day')).toHaveValue('7')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowRight}')
      expect(seg('year')).toHaveFocus()
    })

    it('edits when not readOnly (the sibling)', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Dates rootProps={{ defaultValue: '2026-11-07', onValueChange }} />,
      )
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(seg('day')).toHaveValue('8')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('disables every segment and the Clear button', async () => {
      await render(<Dates clear rootProps={{ disabled: true }} />)
      for (const type of ['month', 'day', 'year']) {
        expect(seg(type)).toBeDisabled()
        expect(seg(type)).toHaveAttribute('data-disabled')
      }
      expect(screen.getByTestId('clear')).toBeDisabled()
      expect(group()).toHaveAttribute('data-disabled')
      expect(hidden()).toBeDisabled()
    })

    it('marks the segments aria-required when required', async () => {
      await render(<Dates rootProps={{ required: true }} />)
      expect(seg('month')).toHaveAttribute('aria-required', 'true')
      expect(group()).toHaveAttribute('data-required')
    })
  })

  describe('Input children', () => {
    it('renders every segment without children', async () => {
      await render(<Dates />)
      expect(screen.getByTestId('input').children).toHaveLength(5)
    })

    it('renders the markup a children function returns, in its order', async () => {
      await render(
        <DateField.Root aria-label="Birthday" locale="en-US" defaultValue="2026-11-07">
          <DateField.Input>
            {({ segments }: { segments: any[] }) =>
              segments
                .filter((segment) => segment.editable)
                .toReversed()
                .map((segment) => (
                  <DateField.Segment
                    key={segment.index}
                    segment={segment}
                    className={`custom-${segment.type}`}
                  />
                ))
            }
          </DateField.Input>
        </DateField.Root>,
      )
      expect(editable()).toEqual(['year', 'day', 'month'])
      expect(seg('year')).toHaveClass('custom-year')
      expect(document.querySelector('[data-type="literal"]')).toBe(null)
    })
  })

  describe('server rendering', () => {
    it('renders the placeholders and the value on the server', async () => {
      await renderToString(<Dates rootProps={{ name: 'birthday' }} />)
      expect(seg('month')).toHaveAttribute('placeholder', 'mm')
      expect(seg('month')).toHaveValue('')
      expect(hidden()).toHaveAttribute('name', 'birthday')
      expect(hidden()).toHaveValue('')
    })
  })
})
