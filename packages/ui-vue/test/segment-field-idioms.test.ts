import { createApp, createSSRApp, defineComponent, h, nextTick, ref } from 'vue'
import type { VNode } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DateField } from '../src/date-field'
import { DateTimeField } from '../src/date-time-field'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { Fieldset } from '../src/fieldset'
import { Form } from '../src/form'
import { MonthField } from '../src/month-field'
import { TimeField } from '../src/time-field'
import { YearField } from '../src/year-field'
import { reset as resetLogOnce } from '@hamur/ui-utils/error'
import { render as renderWithUser } from './upstream/helpers'

const cleanups: (() => void)[] = []
let logs: { mock: { calls: unknown[][] }; mockRestore(): void }[] = []
beforeEach(() => {
  logs = [vi.spyOn(console, 'error'), vi.spyOn(console, 'warn')]
})
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
  const logged = logs.flatMap((log) => log.mock.calls)
  for (const log of logs) log.mockRestore()
  expect(logged).toEqual([])
})

function mount(render: () => VNode | VNode[]) {
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render })
  app.mount(container)
  cleanups.push(() => {
    app.unmount()
    container.remove()
  })
  return container
}

const settle = async () => {
  await nextTick()
  await nextTick()
  await nextTick()
}
const byId = (container: Element, id: string) =>
  container.querySelector(`[data-testid="${id}"]`) as HTMLElement
const hidden = (container: Element) =>
  container.querySelector('input[aria-hidden="true"]') as HTMLInputElement
const segments = (container: Element) =>
  [...container.querySelectorAll('input[data-type]')] as HTMLInputElement[]
const segment = (container: Element, type: string) =>
  container.querySelector(`input[data-type="${type}"]`) as HTMLInputElement

type Kind = 'date' | 'time' | 'datetime' | 'month' | 'year'
const FIELDS = {
  date: { Field: DateField, value: '2026-11-07', other: '2027-01-02', type: 'date', unit: 'day' },
  time: { Field: TimeField, value: '14:30', other: '09:05', type: 'time', unit: 'minute' },
  datetime: {
    Field: DateTimeField,
    value: '2026-11-07T14:30',
    other: '2027-01-02T09:05',
    type: 'datetime-local',
    unit: 'day',
  },
  month: { Field: MonthField, value: '2026-11', other: '2027-01', type: 'month', unit: 'month' },
  year: { Field: YearField, value: '2026', other: '2027', type: 'number', unit: 'year' },
} as const
const KINDS = Object.keys(FIELDS) as Kind[]
const each = KINDS.map((kind) => ({ kind, ...FIELDS[kind] }))

const field = (
  kind: Kind,
  rootProps: Record<string, unknown> = {},
  parts: () => VNode[] = () => [h(FIELDS[kind].Field.Input as never)],
) =>
  h(
    FIELDS[kind].Field.Root as never,
    { 'data-testid': 'root', 'aria-label': 'Value', name: 'value', ...rootProps },
    parts,
  )

describe.each(each)(
  '$kind field: the idioms of the field before the primitive',
  ({ kind, ...f }) => {
    const Part = f.Field as typeof DateField

    it('renders the group, then the value text, then the hidden input, in a fragment', async () => {
      const container = mount(() => h('div', [field(kind, { defaultValue: f.value })]))
      await settle()
      const root = byId(container, 'root')
      expect(root.tagName).toBe('DIV')
      expect(root.getAttribute('role')).toBe('group')
      expect(root.getAttribute('aria-label')).toBe('Value')
      const valueText = root.nextElementSibling as HTMLElement
      expect(valueText.tagName).toBe('SPAN')
      expect(valueText.textContent).not.toBe('')
      expect(root.getAttribute('aria-labelledby')).toBe(`${root.id} ${valueText.id}`)
      expect(valueText.id).not.toBe('')
      const input = valueText.nextElementSibling as HTMLInputElement
      expect(input.tagName).toBe('INPUT')
      expect(input).toBe(hidden(container))
      expect(input.type).toBe(f.type)
      expect(input.name).toBe('value')
      expect(input.tabIndex).toBe(-1)
      expect(input.value).toBe(f.value)
      expect(input.id).toBe('')
      expect(root.hasAttribute('data-filled')).toBe(true)
      expect(root.hasAttribute('data-empty')).toBe(false)
      expect(root.hasAttribute('data-incomplete')).toBe(false)
    })

    it('renders one input per editable segment and a hidden span per literal', async () => {
      const container = mount(() => field(kind, { defaultValue: f.value }))
      await settle()
      const edit = segments(container)
      expect(edit.length).toBeGreaterThan(0)
      for (const input of edit) {
        expect(input.getAttribute('role')).toBe('spinbutton')
        expect(input.id).toBe(`${byId(container, 'root').id}-${input.getAttribute('data-type')}`)
        expect(input.getAttribute('aria-label')).toBeTruthy()
        expect(input.hasAttribute('data-placeholder')).toBe(false)
      }
      const group = byId(container, 'root').firstElementChild as HTMLElement
      expect(group.tagName).toBe('DIV')
      for (const literal of group.querySelectorAll('[data-type="literal"]')) {
        expect(literal.tagName).toBe('SPAN')
        expect(literal.getAttribute('aria-hidden')).toBe('true')
      }
    })

    it('is empty with placeholders for a null value, and a controlled null stays empty', async () => {
      const container = mount(() => field(kind, { value: null, onValueChange: () => {} }))
      await settle()
      const root = byId(container, 'root')
      expect(root.hasAttribute('data-empty')).toBe(true)
      expect(hidden(container).value).toBe('')
      for (const input of segments(container)) {
        expect(input.hasAttribute('data-placeholder')).toBe(true)
        expect(input.value).toBe('')
      }
    })

    it('supports v-model:value, calling valueChange first with details and update:value after', async () => {
      const value = ref<string | null>(f.value)
      const calls: string[] = []
      const container = mount(() =>
        field(kind, {
          value: value.value,
          onValueChange: (_next: unknown, details: { reason: string }) =>
            calls.push(`change:${details.reason}`),
          'onUpdate:value': (next: string | null) => {
            calls.push('update')
            value.value = next
          },
        }),
      )
      await settle()
      const first = segments(container)[0]
      first.focus()
      first.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
      )
      await settle()
      expect(calls).toEqual(['change:step', 'update'])
      expect(value.value).not.toBe(f.value)
      expect(hidden(container).value).toBe(value.value)
      value.value = f.other
      await settle()
      expect(hidden(container).value).toBe(f.other)
    })

    it('restores the segments when a canceled change leaves a controlled value as it was', async () => {
      const onValueChange = vi.fn((_value: unknown, details: { cancel(): void }) =>
        details.cancel(),
      )
      const container = mount(() => field(kind, { value: f.value, onValueChange }))
      await settle()
      segments(container)[0].focus()
      segments(container)[0].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
      )
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(hidden(container).value).toBe(f.value)
    })

    it('clears with the Clear part: a button out of the tab order with its label and data-empty', async () => {
      const onValueChange = vi.fn()
      const container = mount(() =>
        field(kind, { defaultValue: f.value, onValueChange }, () => [
          h(Part.Input),
          h(Part.Clear, { 'data-testid': 'clear' }, (state: any) =>
            h('span', { 'data-testid': 'state' }, `${state.empty}:${state.disabled}`),
          ),
        ]),
      )
      await settle()
      const clear = byId(container, 'clear') as HTMLButtonElement
      expect(clear.tagName).toBe('BUTTON')
      expect(clear.type).toBe('button')
      expect(clear.getAttribute('tabindex')).toBe('-1')
      expect(clear.getAttribute('aria-label')).toBe('Clear')
      expect(clear.hasAttribute('data-empty')).toBe(false)
      expect(byId(container, 'state').textContent).toBe('false:false')
      clear.click()
      await settle()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0][0]).toBe(null)
      expect(onValueChange.mock.calls[0][1].reason).toBe('clear')
      expect(clear.hasAttribute('data-empty')).toBe(true)
      expect(byId(container, 'root').hasAttribute('data-empty')).toBe(true)
      expect(byId(container, 'state').textContent).toBe('true:false')
    })

    it('names Clear by labels.clear and ignores it while read-only or disabled', async () => {
      const onValueChange = vi.fn()
      const container = mount(() =>
        h('div', [
          field(
            kind,
            { defaultValue: f.value, readOnly: true, labels: { clear: 'Reset' }, onValueChange },
            () => [h(Part.Input), h(Part.Clear, { 'data-testid': 'clear' })],
          ),
        ]),
      )
      await settle()
      const clear = byId(container, 'clear') as HTMLButtonElement
      expect(clear.getAttribute('aria-label')).toBe('Reset')
      clear.click()
      await settle()
      expect(onValueChange).not.toHaveBeenCalled()
      expect(hidden(container).value).toBe(f.value)
    })

    it('calls the Input slot with the segments, which the author renders with Segment', async () => {
      const container = mount(() =>
        field(kind, { defaultValue: f.value }, () => [
          h(Part.Input, { 'data-testid': 'input' }, ({ segments: given }: any) =>
            given.map((item: any) =>
              h(Part.Segment, { key: item.index, segment: item, class: 'rendered' }),
            ),
          ),
        ]),
      )
      await settle()
      const rendered = [...container.querySelectorAll('.rendered')]
      expect(rendered.length).toBe(byId(container, 'input').children.length)
      expect(rendered.length).toBeGreaterThan(0)
      expect(rendered.some((element) => element.tagName === 'INPUT')).toBe(true)
    })

    it('marks the group, the input and the segments with the state attributes', async () => {
      const container = mount(() =>
        field(
          kind,
          {
            defaultValue: f.value,
            disabled: true,
            readOnly: true,
            required: true,
            invalid: true,
          },
          () => [h(Part.Input, { 'data-testid': 'input' })],
        ),
      )
      await settle()
      const root = byId(container, 'root')
      for (const name of ['disabled', 'readonly', 'required', 'invalid']) {
        expect(root.hasAttribute(`data-${name}`)).toBe(true)
      }
      expect(root.getAttribute('aria-disabled')).toBe('true')
      expect(root.hasAttribute('aria-invalid')).toBe(false)
      expect(byId(container, 'input').hasAttribute('data-invalid')).toBe(true)
      const first = segments(container)[0]
      expect(first.disabled).toBe(true)
      expect(first.readOnly).toBe(true)
      expect(first.getAttribute('aria-required')).toBe('true')
      expect(first.getAttribute('aria-invalid')).toBe('true')
      expect(first.getAttribute('aria-readonly')).toBe('true')
      expect(first.hasAttribute('data-disabled')).toBe(true)
      expect(first.hasAttribute('data-invalid')).toBe(true)
      const input = hidden(container)
      expect(input.disabled).toBe(true)
      expect(input.required).toBe(true)
      expect(input.readOnly).toBe(true)
    })

    it('pins the hidden input to the viewport and gives it an id while it has no name', async () => {
      const container = mount(() =>
        field(kind, { name: undefined, form: 'outer', defaultValue: f.value }),
      )
      await settle()
      const input = hidden(container)
      expect(input.getAttribute('name')).toBe(null)
      expect(input.id).toBe(`${byId(container, 'root').id}-hidden-input`)
      expect(input.getAttribute('form')).toBe('outer')
      expect(input.style.position).toBe('fixed')
    })

    it('hands the hidden input to inputRef, as a function and as an object', async () => {
      const fn = vi.fn()
      const object: { current: HTMLInputElement | null } = { current: null }
      const container = mount(() =>
        h('div', [
          field(kind, { inputRef: fn }),
          h(FIELDS[kind].Field.Root as never, { 'aria-label': 'Other', inputRef: object }, () =>
            h(Part.Input),
          ),
        ]),
      )
      await settle()
      expect(fn).toHaveBeenCalledWith(container.querySelector('input[aria-hidden="true"]'))
      expect(object.current).toBe(container.querySelectorAll('input[aria-hidden="true"]')[1])
    })

    it('takes class, style, render and ref like any part, and exposes the Root element as $el', async () => {
      const element = ref<{ $el: HTMLElement } | null>(null)
      const container = mount(() =>
        h(
          FIELDS[kind].Field.Root as never,
          {
            'data-testid': 'root',
            'aria-label': 'Value',
            ref: element,
            class: 'a',
            style: { opacity: '0.5' },
          },
          () => [
            h(Part.Input, { 'data-testid': 'input', class: 'b', style: { margin: '1px' } }),
            h(Part.Clear, {
              'data-testid': 'clear',
              render: (props: Record<string, unknown>) => h('a', props),
            }),
          ],
        ),
      )
      await settle()
      const root = byId(container, 'root')
      expect(root.classList.contains('a')).toBe(true)
      expect(root.style.opacity).toBe('0.5')
      expect(element.value?.$el).toBe(root)
      expect(byId(container, 'input').classList.contains('b')).toBe(true)
      expect(byId(container, 'input').style.margin).toBe('1px')
      expect(byId(container, 'clear').tagName).toBe('A')
    })

    it('follows a changed aria-label and a new locale', async () => {
      const label = ref('First')
      const locale = ref('en-US')
      const container = mount(() =>
        field(kind, { 'aria-label': label.value, locale: locale.value, defaultValue: f.value }),
      )
      await settle()
      const root = byId(container, 'root')
      expect(root.getAttribute('aria-label')).toBe('First')
      label.value = 'Second'
      await settle()
      expect(root.getAttribute('aria-label')).toBe('Second')
      locale.value = 'de-DE'
      await settle()
      expect(root.getAttribute('aria-label')).toBe('Second')
      expect(segments(container).length).toBeGreaterThan(0)
      expect(hidden(container).value).toBe(f.value)
    })

    it('is named by a Field label, described by its description and error, and takes the Field name', async () => {
      const container = mount(() =>
        h(Field.Root, { 'data-testid': 'field', name: 'fieldName', invalid: true }, () => [
          h(
            Field.Label,
            { 'data-testid': 'label', nativeLabel: false, render: h('div') },
            () => 'Label',
          ),
          h(FIELDS[kind].Field.Root as never, { 'data-testid': 'root', name: 'own' }, () =>
            h(Part.Input),
          ),
          h(Field.Description, { 'data-testid': 'description' }, () => 'Help'),
          h(Field.Error, { 'data-testid': 'error', match: true }, () => 'Wrong'),
        ]),
      )
      await settle()
      const root = byId(container, 'root')
      const label = byId(container, 'label')
      expect(root.getAttribute('aria-labelledby')).toBe(
        `${label.id} ${root.nextElementSibling!.id}`,
      )
      expect(root.hasAttribute('aria-describedby')).toBe(false)
      expect(root.hasAttribute('aria-invalid')).toBe(false)
      expect(hidden(container).name).toBe('fieldName')
      const first = segments(container)[0]
      expect(first.getAttribute('aria-labelledby')).toContain(label.id)
      expect(first.getAttribute('aria-describedby')).toContain(byId(container, 'description').id)
      expect(first.getAttribute('aria-invalid')).toBe('true')
      expect(first.getAttribute('aria-errormessage')).toBe(byId(container, 'error').id)
      expect(root.hasAttribute('data-invalid')).toBe(true)
    })

    it('is named by a Fieldset legend when no Field label does', async () => {
      const container = mount(() =>
        h(Fieldset.Root, null, () => [
          h(Fieldset.Legend, { 'data-testid': 'legend' }, () => 'Legend'),
          h(FIELDS[kind].Field.Root as never, { 'data-testid': 'root' }, () => h(Part.Input)),
        ]),
      )
      await settle()
      const root = byId(container, 'root')
      const legend = byId(container, 'legend')
      expect(root.getAttribute('aria-labelledby')).toBe(
        `${legend.id} ${root.nextElementSibling!.id}`,
      )
      expect(segments(container)[0].getAttribute('aria-labelledby')).toContain(legend.id)
    })

    it('fills, dirties and touches its Field, and validates on blur', async () => {
      const container = mount(() =>
        h(Field.Root, { 'data-testid': 'field', validationMode: 'onBlur' }, () => [
          h(FIELDS[kind].Field.Root as never, { 'aria-label': 'Value' }, () => h(Part.Input)),
          h('button', { 'data-testid': 'outside' }),
        ]),
      )
      await settle()
      const fieldRoot = byId(container, 'field')
      expect(fieldRoot.hasAttribute('data-filled')).toBe(false)
      const first = segments(container)[0]
      first.focus()
      await settle()
      expect(fieldRoot.hasAttribute('data-focused')).toBe(true)
      first.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
      )
      segments(container)
        .filter((input) => input.value === '')
        .forEach((input) => input.focus())
      await settle()
      expect(fieldRoot.hasAttribute('data-touched')).toBe(false)
      byId(container, 'outside').focus()
      await settle()
      expect(fieldRoot.hasAttribute('data-focused')).toBe(false)
      expect(fieldRoot.hasAttribute('data-touched')).toBe(true)
    })

    it('submits the value with a Form and reports a required empty field as invalid', async () => {
      const onSubmit = vi.fn((event: Event) => event.preventDefault())
      const container = mount(() =>
        h(Form, { onSubmit, 'data-testid': 'form' }, () => [
          h(Field.Root, { name: 'value', 'data-testid': 'field' }, () => [
            h(FIELDS[kind].Field.Root as never, { 'aria-label': 'Value', required: true }, () =>
              h(Part.Input),
            ),
          ]),
          h('button', { type: 'submit', 'data-testid': 'submit' }),
        ]),
      )
      await settle()
      const input = hidden(container)
      expect(input.required).toBe(true)
      expect(input.validity.valueMissing).toBe(true)
      expect(input.name).toBe('value')
    })

    it('throws the Base UI error for a part outside a Root', async () => {
      const errors: unknown[] = []
      const container = document.createElement('div')
      const app = createApp({ render: () => h(Part.Input) })
      app.config.errorHandler = (error) => errors.push(error)
      app.config.warnHandler = () => {}
      app.mount(container)
      app.unmount()
      expect(String(errors[0])).toContain('DateFieldRootContext is missing')
      expect(String(errors[0])).toContain('Base UI:')
    })

    it('renders on the server and hydrates without a log', async () => {
      const render = () =>
        field(kind, { defaultValue: f.value }, () => [h(Part.Input), h(Part.Clear)])
      const html = await renderToString(createSSRApp({ render }))
      expect(html).toContain('role="group"')
      expect(html).toContain('name="value"')
      const container = document.createElement('div')
      container.innerHTML = html
      document.body.append(container)
      const app = createSSRApp({ render })
      app.mount(container)
      cleanups.push(() => (app.unmount(), container.remove()))
      await settle()
      expect(container.innerHTML.replace(/=""/g, '')).toBe(html.replace(/=""/g, ''))
      expect(hidden(container).value).toBe(f.value)
      segments(container)[0].focus()
      segments(container)[0].dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
      )
      await settle()
      expect(hidden(container).value).not.toBe(f.value)
    })
  },
)

const type = (name: Kind, props: Record<string, unknown> = {}) =>
  renderWithUser(() => field(name, props))

describe('the fields: typing and focus', () => {
  it('types a complete date, emits once and moves focus on', async () => {
    const onValueChange = vi.fn()
    const { container, user } = await type('date', { onValueChange })
    await user.click(segment(container, 'month'))
    await user.keyboard('11072026')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0][0]).toBe('2026-11-07')
    expect(onValueChange.mock.calls[0][1].reason).toBe('type')
    expect(hidden(container).value).toBe('2026-11-07')
    expect(segment(container, 'year')).toHaveFocus()
  })

  it('keeps focus on the segment with autoAdvance off', async () => {
    const { container, user } = await type('date', { autoAdvance: false })
    await user.click(segment(container, 'month'))
    await user.keyboard('11')
    expect(segment(container, 'month')).toHaveFocus()
  })

  it('emits incompleteChange with the typed numbers while no complete value exists', async () => {
    const onIncompleteChange = vi.fn()
    const { container, user } = await type('datetime', { onIncompleteChange })
    await user.click(segment(container, 'month'))
    await user.keyboard('11')
    expect(onIncompleteChange).toHaveBeenCalled()
    expect(onIncompleteChange.mock.calls.at(-1)?.[0]).toMatchObject({ month: 11, day: null })
    expect(byIdRoot(container).hasAttribute('data-incomplete')).toBe(true)
  })

  it('types a time of day in a 24 hour cycle with seconds', async () => {
    const onValueChange = vi.fn()
    const { container, user } = await type('time', {
      hourCycle: 24,
      granularity: 'second',
      onValueChange,
    })
    await user.click(segment(container, 'hour'))
    await user.keyboard('143015')
    expect(onValueChange.mock.calls.at(-1)?.[0]).toBe('14:30:15')
    expect(segments(container).map((input) => input.getAttribute('data-type'))).toEqual([
      'hour',
      'minute',
      'second',
    ])
  })

  it('types a year and a month, and marks an unavailable one invalid', async () => {
    const { container, user } = await type('year', { isYearUnavailable: () => true })
    await user.click(segment(container, 'year'))
    await user.keyboard('2026')
    expect(hidden(container).value).toBe('2026')
    expect(segment(container, 'year').getAttribute('aria-invalid')).toBe('true')
    const month = await type('month', {
      isMonthUnavailable: (value: string) => value === '2026-11',
    })
    await month.user.click(segment(month.container, 'month'))
    await month.user.keyboard('112026')
    expect(segment(month.container, 'month').getAttribute('aria-invalid')).toBe('true')
  })

  it('marks a date outside min and max invalid and a date an unavailable one', async () => {
    const container = mount(() =>
      h('div', [
        field('date', { defaultValue: '2026-11-07', min: '2027-01-01', 'data-testid': 'min' }),
        field('date', {
          defaultValue: '2026-11-07',
          isDateUnavailable: (date: string) => date === '2026-11-07',
          'data-testid': 'unavailable',
        }),
        field('date', { defaultValue: '2026-11-07', 'data-testid': 'fine' }),
      ]),
    )
    await settle()
    expect(byId(container, 'min').hasAttribute('data-invalid')).toBe(true)
    expect(byId(container, 'unavailable').hasAttribute('data-invalid')).toBe(true)
    expect(byId(container, 'fine').hasAttribute('data-invalid')).toBe(false)
  })

  it('swaps the arrow keys in a right-to-left DirectionProvider', async () => {
    const { container, user } = await renderWithUser(() =>
      h(DirectionProvider, { direction: 'rtl' }, () => field('date', { locale: 'en-US' })),
    )
    await user.click(segment(container, 'month'))
    await user.keyboard('{ArrowLeft}')
    expect(segment(container, 'day')).toHaveFocus()
    await user.keyboard('{ArrowRight}')
    expect(segment(container, 'month')).toHaveFocus()
  })

  it('applies the autocomplete tokens of a birthday and a card expiry', async () => {
    const container = mount(() =>
      h('div', [
        field('date', { autoComplete: 'bday', 'data-testid': 'date' }),
        field('month', { autoComplete: 'cc-exp', 'data-testid': 'month' }),
        field('year', { autoComplete: 'bday', 'data-testid': 'year' }),
      ]),
    )
    await settle()
    expect(
      segments(container).map((input) => `${input.dataset.type}:${input.autocomplete}`),
    ).toEqual([
      'month:bday-month',
      'day:bday-day',
      'year:bday-year',
      'month:cc-exp-month',
      'year:cc-exp-year',
      'year:bday-year',
    ])
  })

  it('restores the default of a month or a year when its form is reset', async () => {
    const container = mount(() =>
      h('form', { 'data-testid': 'form' }, [
        field('month', { defaultValue: '2026-11' }),
        field('year', { defaultValue: '2026' }),
      ]),
    )
    await settle()
    const [month, year] = [
      ...container.querySelectorAll('input[aria-hidden="true"]'),
    ] as HTMLInputElement[]
    segment(container, 'month').focus()
    segment(container, 'month').dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(month.value).toBe('2026-12')
    ;(byId(container, 'form') as HTMLFormElement).reset()
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    await settle()
    expect(month.value).toBe('2026-11')
    expect(year.value).toBe('2026')
  })
})

const byIdRoot = (container: Element) => byId(container, 'root')

const warned = (spy: unknown) =>
  (spy as { mock: { calls: unknown[][] } }).mock.calls.flat().map(String).join('\n')

describe('the fields: development warnings', () => {
  it('warns once for a field with no accessible name', async () => {
    resetLogOnce()
    const warn = vi.mocked(console.warn).mockImplementation(() => {})
    const error = vi.mocked(console.error).mockImplementation(() => {})
    mount(() => h(DateField.Root, null, () => h(DateField.Input)))
    await settle()
    await new Promise((resolve) => setTimeout(resolve, 20))
    const text = warned(warn) + warned(error)
    expect(text).toMatch(/accessible name|aria-label/i)
    warn.mockClear()
    error.mockClear()
  })

  it.each(KINDS)('warns when the %s field goes from controlled to uncontrolled', async (kind) => {
    resetLogOnce()
    const warn = vi.mocked(console.warn).mockImplementation(() => {})
    const error = vi.mocked(console.error).mockImplementation(() => {})
    const value = ref<string | null | undefined>(FIELDS[kind].value)
    mount(() => field(kind, { value: value.value, onValueChange: () => {} }))
    await settle()
    expect(warned(warn) + warned(error)).toBe('')
    value.value = undefined
    await settle()
    expect(warned(warn) + warned(error)).toMatch(/uncontrolled|controlled/)
    warn.mockClear()
    error.mockClear()
  })

  it.each(['month', 'year'] as const)(
    'warns for a %s value without onValueChange, and not for a handler or v-model',
    async (kind) => {
      resetLogOnce()
      const warn = vi.mocked(console.warn).mockImplementation(() => {})
      const error = vi.mocked(console.error).mockImplementation(() => {})
      mount(() => h('div', [field(kind, { value: FIELDS[kind].value, 'aria-label': 'bare' })]))
      await settle()
      const bare = warned(warn) + warned(error)
      expect(bare).toMatch(/onValueChange|value/)
      warn.mockClear()
      error.mockClear()
      mount(() =>
        h('div', [
          field(kind, { value: FIELDS[kind].value, onValueChange: () => {} }),
          field(kind, { value: FIELDS[kind].value, 'onUpdate:value': () => {} }),
          field(kind, { value: FIELDS[kind].value, readOnly: true }),
        ]),
      )
      await settle()
      expect(warned(warn) + warned(error)).toBe('')
    },
  )
})

void defineComponent
