import { describe, expect, it, vi } from 'vitest'
import { DurationField } from '@base-ui/react/duration-field'
import { Field } from '@base-ui/react/field'
import { DirectionProvider } from '@base-ui/react/direction-provider'
import { createRenderer, pasteText } from '#test-utils'
import { screen } from '@mui/internal-test-utils'
import { settle } from '../neutral/timing'
import {
  blur,
  Duration,
  DurationForm,
  editable,
  focus,
  hidden,
  seg,
  submitted,
  texts,
  unitText,
} from './fixtures'

/**
 * The behavior tests of DurationField. Upstream has no duration field, so this file is the spec.
 * The segment keys shared with DateField are covered in its file; this one covers what a length of
 * time adds. Every test pins `locale`.
 */

const group = () => screen.getByRole('group')
const clear = () => screen.getByRole('button', { name: 'Clear' })
const reported = (spy: ReturnType<typeof vi.fn>) =>
  spy.mock.calls.map(([value, details]) => [value, details.reason])

describe('<DurationField />', () => {
  const { render, renderToString } = createRenderer()

  describe('segments', () => {
    it('renders hours and minutes with their unit words', async () => {
      await render(<Duration rootProps={{ defaultValue: 'PT1H30M' }} />)
      expect(editable()).toEqual(['hour', 'minute'])
      expect(texts()).toEqual(['1', ' hr ', '30', ' min'])
    })

    it('writes the unit word of the current number', async () => {
      const { user } = await render(
        <Duration rootProps={{ largestUnit: 'days', defaultValue: 'P1D' }} />,
      )
      expect(texts()[1]).toContain('day ')
      expect(texts()[1]).not.toContain('days')
      await focus('day')
      await user.keyboard('{ArrowUp}')
      expect(texts()[1]).toContain('days ')
    })

    it.each([
      {
        largestUnit: 'days',
        value: 'PT50H',
        types: ['day', 'hour', 'minute'],
        numbers: ['2', '02', '00'],
      },
      { largestUnit: 'hours', value: 'P2D', types: ['hour', 'minute'], numbers: ['48', '00'] },
      { largestUnit: 'minutes', value: 'PT1H30M', types: ['minute'], numbers: ['90'] },
      { largestUnit: 'seconds', value: 'PT2M', types: ['second'], numbers: ['120'] },
    ])(
      'balances a value to largestUnit="$largestUnit"',
      async ({ largestUnit, value, types, numbers }) => {
        await render(<Duration rootProps={{ largestUnit, defaultValue: value }} />)
        expect(editable()).toEqual(types)
        expect(types.map((type) => seg(type).value)).toEqual(numbers)
      },
    )

    it('shows the seconds with granularity="second"', async () => {
      await render(<Duration rootProps={{ granularity: 'second', defaultValue: 'PT1H2M3S' }} />)
      expect(editable()).toEqual(['hour', 'minute', 'second'])
      expect(seg('second')).toHaveValue('03')
    })

    it('shows the seconds when step needs them and moves them by it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Duration rootProps={{ step: 15, defaultValue: 'PT1M', onValueChange }} />,
      )
      expect(editable()).toEqual(['hour', 'minute', 'second'])
      await focus('second')
      await user.keyboard('{ArrowUp}')
      expect(reported(onValueChange)).toEqual([['PT1M15S', 'step']])
    })

    it('shows milliseconds and reads their fraction', async () => {
      await render(
        <DurationForm
          rootProps={{
            largestUnit: 'seconds',
            granularity: 'millisecond',
            defaultValue: 'PT0.25S',
          }}
        />,
      )
      expect(editable()).toEqual(['second', 'millisecond'])
      expect(seg('millisecond')).toHaveValue('250')
      expect(submitted()).toBe('PT0.25S')
    })

    it('separates the numbers with the time separator with unitDisplay="none"', async () => {
      await render(<Duration rootProps={{ unitDisplay: 'none', defaultValue: 'PT1H5M' }} />)
      expect(texts()).toEqual(['1', ':', '05'])
    })

    it.each(['de-DE', 'ja-JP'])('writes the %s unit words', async (locale) => {
      await render(<Duration rootProps={{ locale, defaultValue: 'PT1H30M' }} />)
      expect(texts().join('')).toBe(
        `${unitText(1, 'hour', locale)} ${unitText(30, 'minute', locale)}`,
      )
    })

    it('writes the digits of ar-EG and no second number where the word holds it', async () => {
      const { setProps } = await render(
        <DurationField.Root aria-label="Length" locale="ar-EG" largestUnit="days" value="P5DT5M">
          <DurationField.Input />
        </DurationField.Root>,
      )
      const afterFive = texts()[1]
      await setProps({ value: 'P2DT5M' })
      expect(seg('day')).toHaveValue('٢')
      expect(seg('minute')).toHaveValue('٠٥')
      expect(texts()).toHaveLength(6)
      expect(texts()[1]).toBe(afterFive)
    })
  })

  describe('typing', () => {
    it('reports one value typed across the segments', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<DurationForm rootProps={{ onValueChange }} />)
      await focus('hour')
      await user.keyboard('1:30')
      expect(seg('minute')).toHaveFocus()
      expect(reported(onValueChange)).toEqual([
        ['PT1H', 'type'],
        ['PT1H30M', 'type'],
      ])
      expect(submitted()).toBe('PT1H30M')
    })

    it.each([':', '.', ' '])('moves on from a filled segment with "%s"', async (separator) => {
      const { user } = await render(<Duration />)
      await focus('hour')
      await user.keyboard(`1${separator}`)
      expect(seg('minute')).toHaveFocus()
    })

    it('moves on from the top segment after three digits without a max', async () => {
      const { user } = await render(<Duration />)
      await focus('hour')
      await user.keyboard('10')
      expect(seg('hour')).toHaveFocus()
      await user.keyboard('0')
      expect(seg('minute')).toHaveFocus()
      expect(seg('hour')).toHaveValue('100')
    })

    it('bounds the digits of the top segment by max', async () => {
      const { user } = await render(<Duration rootProps={{ max: 'PT24H' }} />)
      await focus('hour')
      await user.keyboard('3')
      expect(seg('minute')).toHaveFocus()
    })

    it('replaces a filled duration typed with its separators', async () => {
      const { user } = await render(
        <DurationForm
          rootProps={{ defaultValue: 'PT1H10M20S', max: 'PT24H', granularity: 'second' }}
        />,
      )
      await focus('hour')
      await user.keyboard('12:30:45')
      expect(submitted()).toBe('PT12H30M45S')
    })

    it('keeps focus on a full segment with autoAdvance={false}', async () => {
      const { user } = await render(<Duration rootProps={{ autoAdvance: false }} />)
      await focus('minute')
      await user.keyboard('30')
      expect(seg('minute')).toHaveFocus()
    })

    it('counts an empty segment as 0 and shows it when focus leaves the field', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Duration rootProps={{ onValueChange }} />)
      await focus('minute')
      await user.keyboard('30')
      expect(reported(onValueChange)).toEqual([['PT30M', 'type']])
      await focus('hour')
      expect(seg('hour')).toHaveValue('')
      await blur()
      expect(seg('hour')).toHaveValue('0')
      expect(group()).not.toHaveAttribute('data-incomplete')
      expect(onValueChange).toHaveBeenCalledTimes(1)
    })

    it('reports the digits of an unfinished segment when it loses focus', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Duration rootProps={{ onValueChange }} />)
      await focus('hour')
      await user.keyboard('7')
      expect(onValueChange).not.toHaveBeenCalled()
      await blur()
      expect(reported(onValueChange)).toEqual([['PT7H', 'blur']])
      expect(seg('minute')).toHaveValue('00')
    })

    it('is null once every segment is cleared', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Duration rootProps={{ defaultValue: 'PT10H30M', onValueChange }} />,
      )
      expect(group()).toHaveAttribute('data-filled')
      await focus('hour')
      await user.keyboard('{Delete}{ArrowRight}{Delete}')
      await blur()
      expect(reported(onValueChange)).toEqual([
        ['PT30M', 'clear'],
        [null, 'clear'],
      ])
      expect(seg('hour')).toHaveValue('')
      expect(seg('minute')).toHaveValue('')
      expect(group()).toHaveAttribute('data-empty')
    })
  })

  describe('keys', () => {
    it('wraps a lower segment without carrying', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Duration rootProps={{ defaultValue: 'PT1H59M', onValueChange }} />,
      )
      await focus('minute')
      await user.keyboard('{ArrowUp}')
      expect(reported(onValueChange)).toEqual([['PT1H', 'step']])
      expect(seg('hour')).toHaveValue('1')
    })

    it('stops the top segment at both ends', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Duration rootProps={{ defaultValue: 'PT2H', max: 'PT2H', onValueChange }} />,
      )
      await focus('hour')
      await user.keyboard('{ArrowUp}{Home}{ArrowDown}')
      expect(seg('hour')).toHaveValue('0')
      expect(reported(onValueChange)).toEqual([['PT0S', 'step']])
    })

    it('steps a number past max downwards only', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Duration rootProps={{ defaultValue: 'PT5H', max: 'PT2H', onValueChange }} />,
      )
      await focus('hour')
      await user.keyboard('{ArrowUp}')
      expect(onValueChange).not.toHaveBeenCalled()
      await user.keyboard('{ArrowDown}')
      expect(reported(onValueChange)).toEqual([['PT4H', 'step']])
    })

    it('moves by PageUp, Home and End', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Duration rootProps={{ largestUnit: 'days', defaultValue: 'P1D', onValueChange }} />,
      )
      await focus('day')
      await user.keyboard('{PageUp}')
      await focus('hour')
      await user.keyboard('{End}')
      await focus('minute')
      await user.keyboard('{PageUp}')
      expect(seg('day')).toHaveValue('8')
      expect(seg('hour')).toHaveValue('23')
      expect(seg('minute')).toHaveValue('15')
      expect(onValueChange.mock.calls.at(-1)![0]).toBe('P8DT23H15M')
    })

    it('swaps ArrowLeft and ArrowRight inside a right-to-left DirectionProvider', async () => {
      const { user } = await render(
        <DirectionProvider direction="rtl">
          <Duration />
        </DirectionProvider>,
      )
      await focus('hour')
      await user.keyboard('{ArrowLeft}')
      expect(seg('minute')).toHaveFocus()
      await user.keyboard('{ArrowRight}')
      expect(seg('hour')).toHaveFocus()
    })
  })

  describe('paste', () => {
    it.each([
      { text: 'PT90M', value: 'PT1H30M' },
      { text: '2:15', value: 'PT2H15M' },
    ])('reads $text', async ({ text, value }) => {
      const onValueChange = vi.fn()
      await render(<Duration rootProps={{ onValueChange }} />)
      await focus('hour')
      await pasteText(seg('hour'), text)
      expect(reported(onValueChange)).toEqual([[value, 'paste']])
    })

    it('keeps the seconds of a pasted duration', async () => {
      await render(<DurationForm />)
      await focus('hour')
      await pasteText(seg('hour'), 'PT45S')
      expect(submitted()).toBe('PT45S')
      expect(group()).toHaveAccessibleName('Length 45 seconds')
    })

    it('ignores a number too large for a single segment', async () => {
      const onValueChange = vi.fn()
      await render(<Duration rootProps={{ largestUnit: 'minutes', max: 'PT90M', onValueChange }} />)
      await focus('minute')
      await pasteText(seg('minute'), '120')
      expect(onValueChange).not.toHaveBeenCalled()
      expect(seg('minute')).toHaveValue('')
    })

    it.each(['1h 30m', '-1:30', '1:75', 'P1M'])('ignores %s', async (text) => {
      const onValueChange = vi.fn()
      await render(<Duration rootProps={{ onValueChange }} />)
      await focus('hour')
      await pasteText(seg('hour'), text)
      expect(onValueChange).not.toHaveBeenCalled()
      expect(seg('hour')).toHaveValue('')
      expect(seg('minute')).toHaveValue('')
    })

    it('types digits that are not a whole set into the focused segment', async () => {
      const onValueChange = vi.fn()
      await render(<Duration rootProps={{ onValueChange }} />)
      await focus('minute')
      await pasteText(seg('minute'), '90')
      expect(seg('minute')).toHaveValue('09')
      expect(reported(onValueChange)).toEqual([['PT9M', 'type']])
    })
  })

  describe('value', () => {
    it('does not echo an unbalanced controlled value and balances it on the first edit', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Duration rootProps={{ value: 'PT90M', onValueChange }} />)
      expect(seg('hour')).toHaveValue('1')
      await focus('minute')
      await blur()
      expect(onValueChange).not.toHaveBeenCalled()
      await focus('minute')
      await user.keyboard('{ArrowUp}')
      expect(reported(onValueChange)).toEqual([['PT1H31M', 'step']])
    })

    it('keeps a finer precision until an edit', async () => {
      const { user } = await render(<DurationForm rootProps={{ defaultValue: 'PT1H30M15S' }} />)
      expect(submitted()).toBe('PT1H30M15S')
      await focus('minute')
      await blur()
      expect(submitted()).toBe('PT1H30M15S')
      await focus('minute')
      await user.keyboard('{ArrowUp}')
      expect(submitted()).toBe('PT1H31M')
    })

    it('warns about a value that is not a duration', async () => {
      await expect(async () => {
        await render(<Duration rootProps={{ value: 'P1M' }} />)
      }).toWarnDev('DurationField: `value` must be')
    })

    it('warns about a step no segment can move by', async () => {
      await expect(async () => {
        await render(<Duration rootProps={{ step: 90 }} />)
      }).toWarnDev('DurationField: `step` (90)')
    })

    it('clears from Clear', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Duration rootProps={{ defaultValue: 'PT1H', onValueChange }} />,
      )
      await user.click(clear())
      expect(reported(onValueChange)).toEqual([[null, 'clear']])
      expect(seg('hour')).toHaveValue('')
    })

    it.each(['readOnly', 'disabled'])('takes no edit while %s', async (option) => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <Duration rootProps={{ defaultValue: 'PT1H', [option]: true, onValueChange }} />,
      )
      await user.click(seg('hour'))
      await user.keyboard('{ArrowUp}5')
      await pasteText(seg('hour'), 'PT5H')
      await user.click(clear())
      expect(onValueChange).not.toHaveBeenCalled()
      expect(seg('hour')).toHaveValue('1')
    })
  })

  describe('accessibility', () => {
    it('names the group with the label and the long text', async () => {
      await render(<Duration rootProps={{ defaultValue: 'PT1H30M' }} />)
      expect(group()).toHaveAccessibleName('Length 1 hour, 30 minutes')
    })

    it('names each segment and says its unit', async () => {
      await render(<Duration rootProps={{ defaultValue: 'PT1H30M' }} />)
      expect(seg('hour')).toHaveAttribute('role', 'spinbutton')
      expect(seg('hour')).toHaveAttribute('aria-label', 'hour')
      expect(seg('minute')).toHaveAttribute('aria-label', 'minute')
      expect(seg('hour')).toHaveAttribute('aria-valuetext', '1 hour')
      expect(seg('minute')).toHaveAttribute('aria-valuetext', '30 minutes')
    })

    it.each([
      { max: undefined, end: '999' },
      { max: 'PT24H', end: '24' },
    ])('ends the top segment at $end', async ({ max, end }) => {
      await render(<Duration rootProps={{ max }} />)
      expect(seg('hour')).toHaveAttribute('aria-valuemax', end)
      expect(seg('minute')).toHaveAttribute('aria-valuemax', '59')
    })

    it.each([{ invalid: true }, { invalid: false }])(
      'links the error message only while invalid=$invalid',
      async ({ invalid }) => {
        await render(
          <Field.Root invalid={invalid}>
            <Field.Label>Length</Field.Label>
            <DurationField.Root locale="en-US">
              <DurationField.Input />
            </DurationField.Root>
            <Field.Error match data-testid="error">
              Too long
            </Field.Error>
          </Field.Root>,
        )
        const id = screen.getByTestId('error').id
        expect(seg('hour').getAttribute('aria-errormessage')).toBe(invalid ? id : null)
        expect(seg('hour').getAttribute('aria-invalid')).toBe(invalid ? 'true' : null)
      },
    )
  })

  describe('min and max', () => {
    it.each([
      { value: 'PT30M', invalid: true },
      { value: 'PT1H', invalid: false },
      { value: 'PT2H', invalid: false },
      { value: 'PT2H1M', invalid: true },
    ])('$value between PT1H and PT2H is invalid: $invalid', async ({ value, invalid }) => {
      await render(<Duration rootProps={{ min: 'PT1H', max: 'PT2H', defaultValue: value }} />)
      expect(group().hasAttribute('data-invalid')).toBe(invalid)
    })

    it('accepts a typed number above max and marks it', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Duration rootProps={{ max: 'PT2H', onValueChange }} />)
      await focus('hour')
      await user.keyboard('3')
      expect(reported(onValueChange)).toEqual([['PT3H', 'type']])
      expect(group()).toHaveAttribute('data-invalid')
    })

    it.each([
      { max: 'PT24H', largestUnit: 'hours', text: '25:30', value: 'PT25H30M' },
      { max: 'PT5M', largestUnit: 'minutes', text: '12', value: 'PT12M' },
    ])('keeps every digit of $text above $max', async ({ max, largestUnit, text, value }) => {
      const { user } = await render(<DurationForm rootProps={{ max, largestUnit }} />)
      await focus(largestUnit.slice(0, -1))
      await user.keyboard(text)
      await blur()
      expect(submitted()).toBe(value)
      expect(group()).toHaveAttribute('data-invalid')
    })
  })

  describe('form', () => {
    it('renders a hidden text input without native bounds', async () => {
      await render(
        <Duration rootProps={{ name: 'length', min: 'PT1H', max: 'PT2H', required: true }} />,
      )
      expect(hidden()).toHaveAttribute('type', 'text')
      expect(hidden()).toHaveAttribute('name', 'length')
      expect(hidden()).toBeRequired()
      expect(hidden()).not.toHaveAttribute('min')
      expect(hidden()).not.toHaveAttribute('max')
    })

    it.each([
      { value: 'PT30M', invalid: true },
      { value: 'PT1H', invalid: false },
      { value: 'PT2H', invalid: false },
      { value: 'PT2H1M', invalid: true },
    ])('has a validity message for $value: $invalid', async ({ value, invalid }) => {
      await render(
        <Duration rootProps={{ min: 'PT1H', max: 'PT2H', defaultValue: value, name: 'length' }} />,
      )
      expect(hidden().validity.customError).toBe(invalid)
    })

    it('is missing while required and empty', async () => {
      const { user } = await render(<Duration rootProps={{ name: 'length', required: true }} />)
      expect(hidden().validity.valueMissing).toBe(true)
      await focus('minute')
      await user.keyboard('05')
      expect(hidden().validity.valueMissing).toBe(false)
    })

    it('submits the string and returns to defaultValue on a form reset', async () => {
      const { user } = await render(
        <form data-testid="form">
          <Duration rootProps={{ name: 'length', defaultValue: 'PT1H' }} />
          <button type="reset">reset</button>
        </form>,
      )
      const form = screen.getByTestId('form') as HTMLFormElement
      await focus('minute')
      await user.keyboard('45')
      expect(new FormData(form).get('length')).toBe('PT1H45M')
      await user.click(screen.getByRole('button', { name: 'reset' }))
      await settle()
      expect(new FormData(form).get('length')).toBe('PT1H')
      expect(seg('minute')).toHaveValue('00')
    })
  })

  describe('server rendering', () => {
    it('renders the value on the server and hydrates to the same segments', async () => {
      const { hydrate } = await renderToString(
        <Duration rootProps={{ name: 'length', defaultValue: 'PT1H30M' }} />,
      )
      expect(seg('hour')).toHaveValue('1')
      expect(hidden()).toHaveValue('PT1H30M')
      const server = texts()
      await hydrate()
      expect(texts()).toEqual(server)
      expect(group()).toHaveAccessibleName('Length 1 hour, 30 minutes')
    })
  })
})
