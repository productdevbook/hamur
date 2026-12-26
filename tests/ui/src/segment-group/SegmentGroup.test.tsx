import * as React from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createFormDataSpy, createRenderer, isJSDOM, resetBrowserPointer } from '#test-utils'
import { act, screen } from '@mui/internal-test-utils'
import { runScripts } from '../overflow-list/fixtures'
import {
  Basic,
  Controlled,
  DisabledChecked,
  FONT_URL,
  Fluid,
  Growing,
  ITEMS,
  ITEM_HEIGHT,
  IconOnly,
  InForm,
  LateIndicator,
  None,
  PADDING,
  ReadOnly,
  Replaced,
  Required,
  RoleWrapped,
  Rtl,
  Scaled,
  Sticky,
  TRANSITION_CSS,
  Two,
  Unnamed,
  Vertical,
  WithDisabled,
  Wrapped,
  Zoomed,
  addStyle,
  afterTasks,
  allItems,
  boxDelta,
  byTestId,
  checkedInputs,
  checkedLabels,
  cssVariable,
  form,
  formValue,
  frames,
  indicator,
  inputOf,
  isMeasured,
  item,
  nextFrame,
  ported,
  px,
  queryIndicator,
  reasons,
  recordIndicator,
  resetForm,
  root,
  settle,
  tick,
  until,
  untilMeasured,
  untilOver,
  useWarningClock,
  values,
} from './fixtures'

const ROOT_NAME = /^(?=[^]*SegmentGroup\.Root)(?=[^]*accessible name)/
const itemName = (value: string) =>
  new RegExp(`^(?=[^]*SegmentGroup\\.Item)(?=[^]*accessible name)(?=[^]*\\b${value}\\b)`)
const WRAPPER = /^(?=[^]*SegmentGroup\.Item)(?=[^]*SegmentGroup\.Root)(?=[^]*\brole\b)/
const TWO_INDICATORS = /^(?=[^]*SegmentGroup\.Indicator)(?=[^]*more than one)/i
const SHARED_VALUE = /^(?=[^]*SegmentGroup\.Item)(?=[^]*\bshare)(?=[^]*\bweek\b)/
const UNHANDLED_VALUE = /^(?=[^]*SegmentGroup\.Root)(?=[^]*onValueChange)(?=[^]*readOnly)/

const SEGMENT_VARIABLES = [
  '--active-segment-left',
  '--active-segment-right',
  '--active-segment-top',
  '--active-segment-bottom',
  '--active-segment-width',
  '--active-segment-height',
]

const day = () => item('day')
const week = () => item('week')
const month = () => item('month')

async function focus(element: HTMLElement) {
  await act(async () => {
    element.focus()
  })
}

function expectWeek() {
  expect(checkedLabels()).toEqual(['Week'])
  expect(week()).toHaveAttribute('data-checked')
  expect(month()).toHaveAttribute('data-unchecked')
  expect(checkedInputs()).toEqual(['week'])
  expect(formValue()).toBe('week')
}

const indicatorLeft = () => Number.parseFloat(cssVariable(indicator(), '--active-segment-left'))

async function flushWarnings() {
  await tick(50)
}

describe.skipIf(!ported)('<SegmentGroup />', () => {
  const { render, renderToString } = createRenderer()
  const cleanups: Array<() => void> = []

  beforeEach(async () => {
    await resetBrowserPointer()
  })

  afterEach(() => {
    while (cleanups.length > 0) {
      cleanups.pop()!()
    }
    vi.unstubAllGlobals()
  })

  const withStyle = (css: string) => {
    cleanups.push(addStyle(css))
  }

  describe('markup', () => {
    it('renders the Root as role="radiogroup", horizontal, named "View" by the Field label', async () => {
      await render(<Basic />)

      expect(root().tagName).toBe('DIV')
      expect(root()).toHaveAttribute('role', 'radiogroup')
      expect(root()).toHaveAttribute('aria-orientation', 'horizontal')
      expect(root()).toHaveAttribute('aria-labelledby', byTestId('label').id)
      expect(screen.getByRole('radiogroup', { name: 'View' })).toBe(root())
    })

    it('renders three radios named by their text, with aria-checked true on Week only', async () => {
      await render(<Basic />)

      expect(screen.getAllByRole('radio')).toEqual(allItems())
      expect(screen.getByRole('radio', { name: 'Day' })).toBe(day())
      expect(screen.getByRole('radio', { name: 'Week' })).toBe(week())
      expect(screen.getByRole('radio', { name: 'Month' })).toBe(month())
      expect(day()).toHaveAttribute('aria-checked', 'false')
      expect(week()).toHaveAttribute('aria-checked', 'true')
      expect(month()).toHaveAttribute('aria-checked', 'false')
      expect(week()).toHaveAttribute('data-checked')
      expect(day()).toHaveAttribute('data-unchecked')
      expect(month()).toHaveAttribute('data-unchecked')
    })

    it('renders each Item as a span followed by its hidden radio input', async () => {
      await render(<Basic />)

      ITEMS.forEach((spec, index) => {
        const element = allItems()[index]
        const input = inputOf(element)
        expect(element.tagName).toBe('SPAN')
        expect(input.tagName).toBe('INPUT')
        expect(input).toHaveAttribute('type', 'radio')
        expect(input).toHaveAttribute('name', 'view')
        expect(input).toHaveAttribute('value', spec.value as string)
        expect(input).toHaveAttribute('tabindex', '-1')
        expect(input).toHaveAttribute('aria-hidden', 'true')
        expect(input.checked).toBe(spec.value === 'week')
        expect(element).toHaveTextContent(spec.label)
      })
    })

    it('gives tabindex 0 to Week only', async () => {
      await render(<Basic />)

      expect(day()).toHaveAttribute('tabindex', '-1')
      expect(week()).toHaveAttribute('tabindex', '0')
      expect(month()).toHaveAttribute('tabindex', '-1')
    })

    it('renders the Indicator as a span with role="presentation" and no text', async () => {
      await render(<Basic />)

      expect(indicator().tagName).toBe('SPAN')
      expect(indicator()).toHaveAttribute('role', 'presentation')
      expect(indicator()).toHaveTextContent('')
      expect(root().contains(indicator())).toBe(true)
    })

    it.skipIf(!isJSDOM)('keeps the Indicator hidden without layout', async () => {
      await render(<Basic />)

      expect(indicator()).toHaveAttribute('hidden')
      for (const name of SEGMENT_VARIABLES) {
        expect(cssVariable(indicator(), name)).toBe('')
      }
    })

    it('renders no Indicator while nothing is checked', async () => {
      await render(<None />)

      expect(queryIndicator()).toBe(null)
      expect(allItems().map((element) => element.getAttribute('aria-checked'))).toEqual([
        'false',
        'false',
        'false',
      ])
      expect(day()).toHaveAttribute('tabindex', '0')
    })

    it('sets aria-orientation="vertical" on the Root and data-orientation="vertical" on every part with orientation vertical', async () => {
      await render(<Vertical />)

      expect(root()).toHaveAttribute('aria-orientation', 'vertical')
      for (const part of [root(), indicator(), ...allItems()]) {
        expect(part).toHaveAttribute('data-orientation', 'vertical')
      }
    })

    it('sets data-orientation="horizontal" on every part by default', async () => {
      await render(<Basic />)

      for (const part of [root(), indicator(), ...allItems()]) {
        expect(part).toHaveAttribute('data-orientation', 'horizontal')
      }
    })
  })

  describe('keyboard', () => {
    it('enters on the checked Item with Tab', async () => {
      const { user } = await render(<Basic />)
      await focus(byTestId('before'))

      await user.tab()

      expect(week()).toHaveFocus()
    })

    it('checks the next Item with ArrowRight and calls onValueChange("month") with reason none', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await focus(week())

      await user.keyboard('{ArrowRight}')

      expect(month()).toHaveFocus()
      expect(month()).toHaveAttribute('aria-checked', 'true')
      expect(week()).toHaveAttribute('aria-checked', 'false')
      expect(values(onValueChange)).toEqual(['month'])
      expect(reasons(onValueChange)).toEqual(['none'])
    })

    it('wraps from the last Item to the first with ArrowRight and back with ArrowLeft', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic defaultValue="month" rootProps={{ onValueChange }} />)
      await focus(month())

      await user.keyboard('{ArrowRight}')
      expect(day()).toHaveFocus()
      expect(checkedLabels()).toEqual(['Day'])

      await user.keyboard('{ArrowLeft}')
      expect(month()).toHaveFocus()
      expect(checkedLabels()).toEqual(['Month'])
      expect(values(onValueChange)).toEqual(['day', 'month'])
    })

    it.each([
      {
        name: 'ArrowDown and ArrowUp in a horizontal group',
        Fixture: Basic,
        next: 'ArrowDown',
        previous: 'ArrowUp',
      },
      {
        name: 'ArrowRight and ArrowLeft in a vertical group',
        Fixture: Vertical,
        next: 'ArrowRight',
        previous: 'ArrowLeft',
      },
    ])('moves and checks with $name', async ({ Fixture, next, previous }) => {
      const { user } = await render(<Fixture />)
      await focus(week())

      await user.keyboard(`{${next}}`)
      expect(month()).toHaveFocus()
      expect(checkedLabels()).toEqual(['Month'])

      await user.keyboard(`{${previous}}`)
      await user.keyboard(`{${previous}}`)
      expect(day()).toHaveFocus()
      expect(checkedLabels()).toEqual(['Day'])
    })

    it('still moves focus with Shift held', async () => {
      const { user } = await render(<Basic />)
      await focus(week())

      await user.keyboard('{Shift>}{ArrowRight}{/Shift}')

      expect(month()).toHaveFocus()
    })

    it('checks a focused unchecked Item with Space', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await focus(month())
      expect(month()).toHaveAttribute('aria-checked', 'false')

      await user.keyboard('[Space]')

      expect(month()).toHaveAttribute('aria-checked', 'true')
      expect(values(onValueChange)).toEqual(['month'])
    })

    it('changes nothing and submits nothing with Enter', async () => {
      const onSubmit = createFormDataSpy('view')
      const onValueChange = vi.fn()
      const { user } = await render(<InForm onSubmit={onSubmit} rootProps={{ onValueChange }} />)
      await focus(month())
      expect(month()).toHaveAttribute('aria-checked', 'false')

      await user.keyboard('{Enter}')

      expect(month()).toHaveAttribute('aria-checked', 'false')
      expect(checkedLabels()).toEqual(['Week'])
      expect(onValueChange).not.toHaveBeenCalled()
      expect(onSubmit).not.toHaveBeenCalled()
    })

    it.each([{ key: 'Home' }, { key: 'End' }])('changes nothing with $key', async ({ key }) => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      await focus(week())

      await user.keyboard(`{${key}}`)

      expect(week()).toHaveFocus()
      expect(checkedLabels()).toEqual(['Week'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('skips a disabled Item', async () => {
      const { user } = await render(<WithDisabled />)
      await focus(day())

      await user.keyboard('{ArrowRight}')

      expect(month()).toHaveFocus()
      expect(checkedLabels()).toEqual(['Month'])
    })

    it('keeps the tab stop on the checked Item when it is disabled', async () => {
      const { user } = await render(<DisabledChecked />)
      await focus(byTestId('before'))

      await user.tab()

      expect(week()).toHaveFocus()
      expect(week()).toHaveAttribute('aria-disabled', 'true')
      expect(week()).toHaveAttribute('tabindex', '0')
      expect(day()).toHaveAttribute('tabindex', '-1')
    })

    it('moves focus and checks nothing when read-only', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<ReadOnly rootProps={{ onValueChange }} />)
      await focus(week())

      await user.keyboard('{ArrowRight}')

      expect(month()).toHaveFocus()
      expect(checkedLabels()).toEqual(['Week'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('checks the next Item with ArrowLeft in rtl', async () => {
      const { user } = await render(<Rtl />)
      await focus(week())

      await user.keyboard('{ArrowLeft}')

      expect(month()).toHaveFocus()
      expect(checkedLabels()).toEqual(['Month'])
    })
  })

  describe('pointer', () => {
    it('checks and focuses Day on a click', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)
      expect(day()).not.toHaveFocus()

      await user.click(day())

      expect(day()).toHaveAttribute('aria-checked', 'true')
      expect(day()).toHaveFocus()
      expect(values(onValueChange)).toEqual(['day'])
      expect(reasons(onValueChange)).toEqual(['none'])
    })

    it('calls nothing on a click on the checked Item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.click(week())

      expect(week()).toHaveAttribute('aria-checked', 'true')
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('calls nothing on a click on a disabled Item', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<WithDisabled rootProps={{ onValueChange }} />)

      await user.click(week())

      expect(week()).toHaveAttribute('aria-checked', 'false')
      expect(checkedLabels()).toEqual(['Day'])
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('never unchecks the checked Item by click, Space or Ctrl+Space', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.click(week())
      expect(week()).toHaveFocus()
      await user.keyboard('[Space]')
      await user.keyboard('{Control>}[Space]{/Control}')

      expect(week()).toHaveAttribute('aria-checked', 'true')
      expect(checkedInputs()).toEqual(['week'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('controlled', () => {
    it('keeps Week checked after a click when the setter is never called', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled frozen onValueChange={onValueChange} />)

      await user.click(month())

      expect(values(onValueChange)).toEqual(['month'])
      expect(checkedLabels()).toEqual(['Week'])
      expect(checkedInputs()).toEqual(['week'])
    })

    it('keeps the value when onValueChange cancels', async () => {
      const onValueChange = vi.fn((_value: unknown, details: any) => details.cancel())
      const { user } = await render(<Basic rootProps={{ onValueChange }} />)

      await user.click(month())

      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(checkedLabels()).toEqual(['Week'])
    })

    it('moves the check on an outside change without calling onValueChange', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled onValueChange={onValueChange} />)
      expect(checkedLabels()).toEqual(['Week'])

      await user.click(byTestId('set-month'))

      expect(checkedLabels()).toEqual(['Month'])
      expect(checkedInputs()).toEqual(['month'])
      expect(onValueChange).not.toHaveBeenCalled()
    })
  })

  describe('forms', () => {
    it('submits view=week', async () => {
      const onSubmit = createFormDataSpy('view')
      const { user } = await render(<InForm onSubmit={onSubmit} />)

      await user.click(byTestId('submit'))

      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit.mock.results.at(-1)?.value).toBe('week')
    })

    it('submits view=month after Month is checked', async () => {
      const onSubmit = createFormDataSpy('view')
      const { user } = await render(<InForm onSubmit={onSubmit} />)

      await user.click(month())
      await user.click(byTestId('submit'))

      expect(onSubmit.mock.results.at(-1)?.value).toBe('month')
    })

    it('submits no view while nothing is checked', async () => {
      const onSubmit = createFormDataSpy('view')
      const { user } = await render(<InForm defaultValue={undefined} onSubmit={onSubmit} />)

      await user.click(byTestId('submit'))

      expect(onSubmit).toHaveBeenCalledTimes(1)
      expect(onSubmit.mock.results.at(-1)?.value).toBe(null)
    })

    it('blocks the submit and sets data-invalid after the Field validates a required Root with nothing checked', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(<Required onFormSubmit={onFormSubmit} />)
      expect(root()).not.toHaveAttribute('data-invalid')

      await user.click(byTestId('base-submit'))

      expect(onFormSubmit).not.toHaveBeenCalled()
      expect(root()).toHaveAttribute('data-invalid')
    })

    it('submits a required Root with an Item checked', async () => {
      const onFormSubmit = vi.fn()
      const { user } = await render(<Required onFormSubmit={onFormSubmit} />)

      await user.click(month())
      await user.click(byTestId('base-submit'))

      expect(onFormSubmit).toHaveBeenCalledTimes(1)
      expect(root()).not.toHaveAttribute('data-invalid')
    })
  })

  describe('form reset', () => {
    it('resets through the replacement owner in the same task', async () => {
      const original = document.body.appendChild(document.createElement('form'))
      original.id = 'owner'
      cleanups.push(() => original.remove())
      const { user } = await render(<Basic rootProps={{ form: 'owner' }} />)
      await user.click(month())
      expect(checkedLabels()).toEqual(['Month'])
      const replacement = document.createElement('form')
      replacement.id = 'owner'
      cleanups.push(() => replacement.remove())
      original.replaceWith(replacement)
      await resetForm(replacement)
      expect(checkedLabels()).toEqual(['Week'])
    })

    it('brings back Week on form.reset() after Month was checked', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<InForm rootProps={{ onValueChange }} />)
      await user.click(month())
      expect(formValue()).toBe('month')

      await resetForm(form())

      expectWeek()
      expect(values(onValueChange)).toEqual(['month', 'week'])
      expect(reasons(onValueChange)).toEqual(['none', 'none'])
    })

    it('brings back Week on a click on the reset button', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<InForm rootProps={{ onValueChange }} />)
      await user.click(month())
      expect(checkedLabels()).toEqual(['Month'])

      await user.click(byTestId('reset'))
      await afterTasks()

      expectWeek()
      expect(values(onValueChange)).toEqual(['month', 'week'])
    })

    it('keeps Month when a reset listener calls preventDefault()', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<InForm rootProps={{ onValueChange }} />)
      await user.click(month())
      form().addEventListener('reset', (event) => event.preventDefault())

      await resetForm(form())

      expect(checkedLabels()).toEqual(['Month'])
      expect(checkedInputs()).toEqual(['month'])
      expect(formValue()).toBe('month')
      expect(values(onValueChange)).toEqual(['month'])
    })

    it('calls nothing on a reset while the value is already Week', async () => {
      const onValueChange = vi.fn()
      await render(<InForm rootProps={{ onValueChange }} />)

      await resetForm(form())

      expectWeek()
      expect(onValueChange).not.toHaveBeenCalled()
    })

    it('calls a controlled Root with "week", which follows its state', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled form onValueChange={onValueChange} />)
      await user.click(month())
      expect(checkedLabels()).toEqual(['Month'])

      await resetForm(form())

      expect(values(onValueChange)).toEqual(['month', 'week'])
      expect(reasons(onValueChange)).toEqual(['none', 'none'])
      expectWeek()
    })

    it('keeps a controlled Root whose state stays Month on Month, inputs included', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(<Controlled form frozen onValueChange={onValueChange} />)
      await user.click(byTestId('set-month'))
      expect(checkedLabels()).toEqual(['Month'])

      await resetForm(form())

      expect(values(onValueChange)).toEqual(['week'])
      expect(checkedLabels()).toEqual(['Month'])
      expect(checkedInputs()).toEqual(['month'])
      expect(formValue()).toBe('month')
    })

    it('resets a Root tied to an outside form by the form prop', async () => {
      const outside = document.createElement('form')
      outside.id = 'outside-form'
      document.body.appendChild(outside)
      cleanups.push(() => outside.remove())
      const onValueChange = vi.fn()
      const { user } = await render(<Basic rootProps={{ form: 'outside-form', onValueChange }} />)
      await user.click(month())
      expect(new FormData(outside).get('view')).toBe('month')

      await resetForm(outside)

      expect(checkedLabels()).toEqual(['Week'])
      expect(new FormData(outside).get('view')).toBe('week')
      expect(values(onValueChange)).toEqual(['month', 'week'])
    })
  })

  describe('warnings', () => {
    useWarningClock()

    it.skipIf(!isJSDOM)('warns once one tick after mount when the Root has no name', async () => {
      await expect(async () => {
        await render(<Unnamed />)
        await flushWarnings()
      }).toWarnDev(ROOT_NAME)

      await expect(async () => {
        await tick(1000)
      }).not.toWarnDev()
    })

    it.skipIf(!isJSDOM)('does not warn for a Root named by aria-label', async () => {
      await expect(async () => {
        await render(<Unnamed rootProps={{ 'aria-label': 'View' }} />)
        await flushWarnings()
      }).not.toWarnDev()
    })

    it.skipIf(!isJSDOM)('warns once per Item that has no text and no aria-label', async () => {
      await expect(async () => {
        await render(<IconOnly icons="bare" />)
        await flushWarnings()
      }).toWarnDev([itemName('day'), itemName('week'), itemName('month')])
    })

    it.skipIf(!isJSDOM)('does not warn for icon-only Items with aria-label', async () => {
      await expect(async () => {
        await render(<IconOnly />)
        await flushWarnings()
      }).not.toWarnDev()
    })

    it.skipIf(!isJSDOM)(
      'warns once when an element with a role stands between the Items and the Root',
      async () => {
        await expect(async () => {
          await render(<RoleWrapped />)
          await flushWarnings()
        }).toWarnDev(WRAPPER)
      },
    )

    it.skipIf(!isJSDOM)('does not warn for Items inside role-less wrappers', async () => {
      await expect(async () => {
        await render(<Wrapped />)
        await flushWarnings()
      }).not.toWarnDev()
    })

    it.skipIf(!isJSDOM)('warns when a second Indicator mounts', async () => {
      await expect(async () => {
        await render(<Basic indicators={2} />)
        await flushWarnings()
      }).toWarnDev(TWO_INDICATORS)
    })

    it.skipIf(!isJSDOM)('warns when two Items share a value', async () => {
      await expect(async () => {
        await render(
          <Basic
            items={[
              { value: 'day', label: 'Day', width: 56 },
              { value: 'week', label: 'Week', width: 64 },
              { value: 'week', label: 'Week again', width: 72 },
            ]}
          />,
        )
        await flushWarnings()
      }).toWarnDev(SHARED_VALUE)
    })

    it.skipIf(!isJSDOM)('warns when value is set without onValueChange', async () => {
      await expect(async () => {
        await render(<Basic defaultValue={undefined} rootProps={{ value: 'week' }} />)
        await flushWarnings()
      }).toWarnDev(UNHANDLED_VALUE)
    })

    it.skipIf(!isJSDOM)(
      'does not warn for value without onValueChange when read-only',
      async () => {
        await expect(async () => {
          await render(
            <Basic defaultValue={undefined} rootProps={{ value: 'week', readOnly: true }} />,
          )
          await flushWarnings()
        }).not.toWarnDev()
      },
    )

    it.skipIf(!isJSDOM)('does not warn for Basic', async () => {
      await expect(async () => {
        await render(<Basic />)
        await flushWarnings()
      }).not.toWarnDev()
    })
  })

  describe('server rendering and hydration', () => {
    it('renders the Root, the Items with Week checked, the hidden inputs and a hidden Indicator without variables', async () => {
      const { container } = await renderToString(<Basic />)
      const server = (testId: string) =>
        container.querySelector(`[data-testid="${testId}"]`) as HTMLElement

      expect(server('root')).toHaveAttribute('role', 'radiogroup')
      expect(server('root')).toHaveAttribute('aria-orientation', 'horizontal')
      expect(
        ['day', 'week', 'month'].map((value) =>
          server(`item-${value}`).getAttribute('aria-checked'),
        ),
      ).toEqual(['false', 'true', 'false'])
      expect(
        ['day', 'week', 'month'].map((value) => server(`item-${value}`).getAttribute('tabindex')),
      ).toEqual(['-1', '-1', '-1'])
      const inputs = Array.from(
        server('root').querySelectorAll<HTMLInputElement>('input[type="radio"]'),
      )
      expect(inputs.map((input) => input.value)).toEqual(['day', 'week', 'month'])
      expect(inputs.map((input) => input.hasAttribute('checked'))).toEqual([false, true, false])
      expect(server('indicator')).toHaveAttribute('role', 'presentation')
      expect(server('indicator')).toHaveAttribute('hidden')
      for (const name of SEGMENT_VARIABLES) {
        expect(cssVariable(server('indicator'), name)).toBe('')
      }
      expect(container.querySelector('script')).toBe(null)
    })

    it('renders no Indicator for None', async () => {
      const { container } = await renderToString(<None />)

      expect(container.querySelector('[data-testid="root"]')).not.toBe(null)
      expect(container.querySelector('[data-testid="indicator"]')).toBe(null)
    })

    it('hydrates without a mismatch and gives the checked Item the tab stop', async () => {
      const { hydrate } = await renderToString(<Basic />)

      await expect(async () => {
        await expect(async () => {
          await hydrate()
        }).not.toErrorDev()
      }).not.toWarnDev()
      await settle()

      expect(checkedLabels()).toEqual(['Week'])
      expect(screen.getByRole('radiogroup', { name: 'View' })).toBe(root())
      expect(allItems().map((element) => element.getAttribute('tabindex'))).toEqual([
        '-1',
        '0',
        '-1',
      ])
    })
  })

  describe('unmount', () => {
    describe('with fake timers', () => {
      useWarningClock()

      it('fires no warning after unmount', async () => {
        const { unmount } = await render(<Unnamed />)
        unmount()

        await expect(async () => {
          await tick(1000)
        }).not.toWarnDev()
      })
    })

    it('handles no reset of an outside form after unmount', async () => {
      const outside = document.createElement('form')
      outside.id = 'outside-form'
      document.body.appendChild(outside)
      cleanups.push(() => outside.remove())
      const onValueChange = vi.fn()
      const { user, unmount } = await render(
        <Basic rootProps={{ form: 'outside-form', onValueChange }} />,
      )
      await user.click(month())
      expect(values(onValueChange)).toEqual(['month'])
      unmount()

      await expect(async () => {
        await expect(async () => {
          await resetForm(outside)
        }).not.toErrorDev()
      }).not.toWarnDev()

      expect(values(onValueChange)).toEqual(['month'])
    })

    it('works in Strict Mode', async () => {
      const onValueChange = vi.fn()
      const { user } = await render(
        <React.StrictMode>
          <InForm rootProps={{ onValueChange }} />
        </React.StrictMode>,
      )

      await user.click(month())
      expect(checkedLabels()).toEqual(['Month'])
      expect(values(onValueChange)).toEqual(['month'])

      await resetForm(form())
      expect(checkedLabels()).toEqual(['Week'])
      expect(values(onValueChange)).toEqual(['month', 'week'])
    })

    it('resets only the Root of the form that was reset', async () => {
      const { user } = await render(<Two />)
      await user.click(month())
      await user.click(item('month', '-2'))

      await resetForm(form())

      expect(checkedLabels()).toEqual(['Week'])
      expect(checkedLabels('-2')).toEqual(['Month'])
      expect(formValue('view', '-2')).toBe('month')
    })

    it.skipIf(isJSDOM)('measures in Strict Mode', async () => {
      await render(
        <React.StrictMode>
          <Basic />
        </React.StrictMode>,
      )

      await untilMeasured()
      expect(boxDelta(indicator(), week())).toBeLessThanOrEqual(1)
    })

    it.skipIf(isJSDOM)('logs nothing when it unmounts during a resize', async () => {
      const { unmount } = await render(<Fluid />)
      await untilMeasured()

      await expect(async () => {
        await expect(async () => {
          byTestId('container').style.width = '600px'
          await nextFrame()
          unmount()
          await frames(3)
        }).not.toErrorDev()
      }).not.toWarnDev()
    })
  })

  describe.skipIf(isJSDOM)('indicator geometry', () => {
    it('sets the six variables from Week’s box against the Root’s padding edge', async () => {
      await render(<Basic />)
      await untilMeasured()

      const left = PADDING + 56
      expect(cssVariable(indicator(), '--active-segment-left')).toBe(px(left))
      expect(cssVariable(indicator(), '--active-segment-top')).toBe(px(PADDING))
      expect(cssVariable(indicator(), '--active-segment-width')).toBe(px(64))
      expect(cssVariable(indicator(), '--active-segment-height')).toBe(px(ITEM_HEIGHT))
      expect(cssVariable(indicator(), '--active-segment-right')).toBe(
        px(root().clientWidth - left - 64),
      )
      expect(cssVariable(indicator(), '--active-segment-bottom')).toBe(
        px(root().clientHeight - PADDING - ITEM_HEIGHT),
      )
      expect(boxDelta(indicator(), week())).toBeLessThanOrEqual(1)
    })

    it('sets the variables on the Indicator only', async () => {
      await render(<Basic />)
      await untilMeasured()

      for (const part of [root(), ...allItems()]) {
        expect(cssVariable(part, '--active-segment-width')).toBe('')
      }
    })

    it('follows Month after ArrowRight with data-activation-direction right, then Week after ArrowLeft with left', async () => {
      const { user } = await render(<Basic />)
      await untilMeasured()
      expect(indicator()).toHaveAttribute('data-activation-direction', 'none')
      await focus(week())

      await user.keyboard('{ArrowRight}')
      await untilOver(month)
      expect(indicator()).toHaveAttribute('data-activation-direction', 'right')

      await user.keyboard('{ArrowLeft}')
      await untilOver(week)
      expect(indicator()).toHaveAttribute('data-activation-direction', 'left')
    })

    it('sets data-activation-direction down, then up, in a vertical group', async () => {
      const { user } = await render(<Vertical />)
      await untilMeasured()
      expect(boxDelta(indicator(), week())).toBeLessThanOrEqual(1)
      await focus(week())

      await user.keyboard('{ArrowDown}')
      await untilOver(month)
      expect(indicator()).toHaveAttribute('data-activation-direction', 'down')

      await user.keyboard('{ArrowUp}')
      await untilOver(week)
      expect(indicator()).toHaveAttribute('data-activation-direction', 'up')
    })

    it.each([
      { name: 'Scaled', Fixture: Scaled },
      { name: 'Zoomed', Fixture: Zoomed },
    ])('overlays the checked Item in $name', async ({ Fixture }) => {
      const { user } = await render(<Fixture />)
      await untilMeasured()
      expect(boxDelta(indicator(), week())).toBeLessThanOrEqual(1)

      await user.click(month())

      await untilOver(month)
    })
  })

  describe.skipIf(isJSDOM)('indicator geometry in a Root that overflows', () => {
    const OVERFLOWING = [
      { side: 'left', direction: 'ltr' },
      { side: 'left', direction: 'rtl' },
      { side: 'right', direction: 'ltr' },
      { side: 'right', direction: 'rtl' },
    ] as const

    const propsOf = (row: (typeof OVERFLOWING)[number]) => ({
      label: false,
      defaultValue: 'month',
      rootProps: {
        'aria-label': 'View',
        style: { width: '100px', overflowX: 'auto', direction: row.direction },
      },
      indicatorProps: {
        style: {
          left: 'auto',
          [row.side]: `var(--active-segment-${row.side})`,
          top: 'auto',
          bottom: 'var(--active-segment-bottom)',
          translate: 'none',
        },
      },
    })

    it.each(OVERFLOWING)('overlays Month placed by its $side side, $direction', async (row) => {
      await render(<Basic {...propsOf(row)} />)
      await untilMeasured()

      expect(root().scrollWidth).toBeGreaterThan(root().clientWidth)
      expect(boxDelta(indicator(), month())).toBeLessThanOrEqual(1)
    })

    describe('before hydration', () => {
      it.each(OVERFLOWING)('overlays Month placed by its $side side, $direction', async (row) => {
        const props = propsOf(row)
        const { container, hydrate } = await renderToString(
          <Basic
            {...props}
            indicatorProps={{ ...props.indicatorProps, renderBeforeHydration: true }}
          />,
        )
        const find = (id: string) => container.querySelector(`[data-testid="${id}"]`) as HTMLElement

        runScripts(container)

        expect(find('root').scrollWidth).toBeGreaterThan(find('root').clientWidth)
        expect(find('indicator')).not.toHaveAttribute('hidden')
        expect(boxDelta(find('indicator'), find('item-month'))).toBeLessThanOrEqual(1)

        await hydrate()
        await settle()
        await frames(2)

        expect(boxDelta(indicator(), month())).toBeLessThanOrEqual(1)
      })
    })
  })

  describe.skipIf(isJSDOM)('first paint', () => {
    it('shows the Indicator first with Week’s geometry and runs no transition on mount', async () => {
      withStyle(TRANSITION_CSS)
      const container = document.body.appendChild(document.createElement('div'))
      cleanups.push(() => container.remove())
      const recorder = recordIndicator(container)
      cleanups.push(recorder.stop)

      await render(<Basic />, { container })
      await untilMeasured()
      await frames(2)

      const shown = recorder.snapshots.filter((snapshot) => !snapshot.hidden)
      expect(shown.length).toBeGreaterThan(0)
      expect(shown[0].left).toBe(px(PADDING + 56))
      expect(shown[0].width).toBe(px(64))
      expect(recorder.snapshots.every((snapshot) => snapshot.animations === 0)).toBe(true)
      expect(indicator().getAnimations()).toHaveLength(0)
    })
  })

  describe.skipIf(isJSDOM)('resize', () => {
    it('updates the variables with data-resizing on that render, gone after the next frame, and no transition', async () => {
      withStyle(TRANSITION_CSS)
      const { container } = await render(<Fluid />)
      await untilMeasured()
      const before = cssVariable(indicator(), '--active-segment-width')
      expect(indicator()).not.toHaveAttribute('data-resizing')
      const recorder = recordIndicator(container)
      cleanups.push(recorder.stop)

      byTestId('container').style.width = '600px'
      await until(() => cssVariable(indicator(), '--active-segment-width') !== before, 10)

      const changed = recorder.snapshots.find((snapshot) => snapshot.width !== before)
      expect(changed?.resizing).toBe(true)
      await frames(2)
      expect(indicator()).not.toHaveAttribute('data-resizing')
      expect(boxDelta(indicator(), week())).toBeLessThanOrEqual(1)
      expect(recorder.snapshots.every((snapshot) => snapshot.animations === 0)).toBe(true)
      expect(indicator().getAnimations()).toHaveLength(0)
    })

    it('re-measures Week’s left edge when Day’s text grows', async () => {
      const { setProps } = await render(<Growing />)
      await untilMeasured()
      const before = week().offsetLeft
      expect(Math.abs(indicatorLeft() - before)).toBeLessThanOrEqual(1)

      await setProps({ dayLabel: 'Day of the week' })

      expect(week().offsetLeft).toBeGreaterThan(before + 1)
      await until(() => Math.abs(indicatorLeft() - week().offsetLeft) <= 1)
      expect(Math.abs(indicatorLeft() - week().offsetLeft)).toBeLessThanOrEqual(1)
      expect(boxDelta(indicator(), week())).toBeLessThanOrEqual(1)
    })
  })

  describe.skipIf(isJSDOM)('fonts', () => {
    it('follows the checked Item once a web font with other metrics loads', async () => {
      const font = new FontFace('SegmentGroupTestFont', `url(${FONT_URL()})`)
      cleanups.push(() => {
        document.fonts.delete(font)
      })
      await render(
        <Basic
          sizing="text"
          rootProps={{ style: { fontFamily: 'SegmentGroupTestFont, serif' } }}
        />,
      )
      await untilMeasured()
      const widths = allItems().map((element) => element.offsetWidth)

      await act(async () => {
        document.fonts.add(font)
        await font.load()
        await document.fonts.ready
      })
      await nextFrame()

      expect(allItems().map((element) => element.offsetWidth)).not.toEqual(widths)
      await untilOver(week, '', 10)
    })
  })

  describe.skipIf(isJSDOM)('zoom', () => {
    it('follows the checked Item when the text is zoomed to 200 %', async () => {
      await render(<Zoomed />)
      await untilMeasured()
      const width = week().offsetWidth

      byTestId('zoom').style.fontSize = '200%'

      expect(week().offsetWidth).toBeGreaterThan(width)
      await untilOver(week, '', 10)
    })
  })

  describe.skipIf(isJSDOM)('items replaced', () => {
    it('stays on the Item with the checked value when the Items are replaced', async () => {
      const { setProps } = await render(<Replaced />)
      await untilMeasured()
      const replaced = week()

      await setProps({ generation: 1 })

      expect(replaced.isConnected).toBe(false)
      expect(week().offsetLeft).toBe(PADDING + 90)
      await untilOver(week, '', 10)
    })

    it('moves to an Item added and checked in the same update', async () => {
      const { setProps } = await render(<Replaced />)
      await untilMeasured()

      await setProps({ withYear: true, value: 'year' })

      await untilOver(() => item('year'), '', 10)
      expect(cssVariable(indicator(), '--active-segment-width')).toBe(px(48))
    })
  })

  describe.skipIf(isJSDOM)('late indicator', () => {
    it('measures an Indicator mounted after the Root, with data-activation-direction none', async () => {
      const { user } = await render(<LateIndicator />)
      expect(queryIndicator()).toBe(null)

      await user.click(byTestId('toggle-indicator'))
      await untilMeasured()

      expect(isMeasured(indicator())).toBe(true)
      expect(boxDelta(indicator(), week())).toBeLessThanOrEqual(1)
      expect(indicator()).toHaveAttribute('data-activation-direction', 'none')
    })

    it('starts again with data-activation-direction none when mounted after a move', async () => {
      const { user } = await render(<LateIndicator />)
      await user.click(byTestId('toggle-indicator'))
      await untilMeasured()
      await focus(week())
      await user.keyboard('{ArrowRight}')
      await untilOver(month)
      expect(indicator()).toHaveAttribute('data-activation-direction', 'right')

      await user.click(byTestId('toggle-indicator'))
      expect(queryIndicator()).toBe(null)
      await user.click(byTestId('toggle-indicator'))
      await untilMeasured()

      expect(boxDelta(indicator(), month())).toBeLessThanOrEqual(1)
      expect(indicator()).toHaveAttribute('data-activation-direction', 'none')
    })
  })

  describe.skipIf(isJSDOM)('rtl layout', () => {
    it('draws Day rightmost, overlays Week, and moves left to Month with ArrowLeft', async () => {
      const { user } = await render(<Rtl />)
      await untilMeasured()
      expect(day().getBoundingClientRect().left).toBeGreaterThan(
        month().getBoundingClientRect().left,
      )
      expect(boxDelta(indicator(), week())).toBeLessThanOrEqual(1)
      const left = Number.parseFloat(cssVariable(indicator(), '--active-segment-left'))
      await focus(week())

      await user.keyboard('{ArrowLeft}')

      await untilOver(month)
      expect(indicator()).toHaveAttribute('data-activation-direction', 'left')
      expect(Number.parseFloat(cssVariable(indicator(), '--active-segment-left'))).toBeLessThan(
        left,
      )
    })
  })

  describe.skipIf(isJSDOM)('move animates', () => {
    it('starts one transition on ArrowRight, without data-resizing', async () => {
      withStyle(TRANSITION_CSS)
      const { user } = await render(<Basic />)
      await untilMeasured()
      await frames(2)
      expect(indicator().getAnimations()).toHaveLength(0)
      await focus(week())

      await user.keyboard('{ArrowRight}')
      await nextFrame()

      expect(indicator().getAnimations()).toHaveLength(1)
      expect(indicator()).not.toHaveAttribute('data-resizing')
    })
  })

  describe.skipIf(isJSDOM)('focus does not scroll', () => {
    it('leaves scrollY unchanged on a click on an Item in a sticky container', async () => {
      cleanups.push(() => window.scrollTo(0, 0))
      const { user } = await render(<Sticky />)
      await act(async () => {
        window.scrollTo(0, 1000)
      })
      await nextFrame()
      expect(window.scrollY).toBe(1000)

      await user.click(day())
      await nextFrame()

      expect(day()).toHaveFocus()
      expect(window.scrollY).toBe(1000)
    })
  })

  describe.skipIf(isJSDOM)('prehydration', () => {
    it('positions the server Indicator before hydration, and hydration keeps it without a transition', async () => {
      withStyle(TRANSITION_CSS)
      const { container, hydrate } = await renderToString(
        <Basic indicatorProps={{ renderBeforeHydration: true }} />,
      )
      const serverIndicator = container.querySelector('[data-testid="indicator"]') as HTMLElement
      const serverWeek = container.querySelector('[data-testid="item-week"]') as HTMLElement
      const script = container.querySelector('script') as HTMLScriptElement
      expect(script).not.toBe(null)
      expect(script.textContent).not.toBe('')
      expect(serverIndicator).toHaveAttribute('hidden')

      const executed = document.createElement('script')
      for (const { name, value } of Array.from(script.attributes)) {
        executed.setAttribute(name, value)
      }
      executed.textContent = script.textContent
      script.replaceWith(executed)
      await until(() => isMeasured(serverIndicator))

      expect(serverIndicator).not.toHaveAttribute('hidden')
      expect(cssVariable(serverIndicator, '--active-segment-width')).toBe(px(64))
      expect(cssVariable(serverIndicator, '--active-segment-left')).toBe(px(serverWeek.offsetLeft))

      await hydrate()
      await settle()
      await frames(2)

      expect(indicator()).not.toHaveAttribute('hidden')
      expect(cssVariable(indicator(), '--active-segment-width')).toBe(px(64))
      expect(cssVariable(indicator(), '--active-segment-left')).toBe(px(week().offsetLeft))
      expect(indicator().getAnimations()).toHaveLength(0)
    })
  })
})
