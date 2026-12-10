import { Errored, createSignal, flush, For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { render } from '@solidjs/testing-library'
import { reset } from '@hamur/ui-utils/warn'
import { DateField } from '../src/date-field'
import { DateTimeField } from '../src/date-time-field'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { Form } from '../src/form'
import { MonthField } from '../src/month-field'
import { TimeField } from '../src/time-field'
import { YearField } from '../src/year-field'

beforeEach(() => {
  reset()
  ;(globalThis as { BASE_UI_ANIMATIONS_DISABLED?: boolean }).BASE_UI_ANIMATIONS_DISABLED = true
})

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
  await new Promise((resolve) => setTimeout(resolve, 10))
  flush()
}

const q = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const segment = (type: string) =>
  document.querySelector<HTMLInputElement>(`input[data-type="${type}"]`)!
const types = () =>
  Array.from(document.querySelectorAll<HTMLElement>('input[data-type]')).map(
    (element) => element.dataset.type,
  )
const hidden = () => document.querySelector<HTMLInputElement>('input[aria-hidden="true"]')!
const key = async (element: HTMLElement, name: string) => {
  element.focus()
  flush()
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  await settle()
}
const click = async (element: HTMLElement) => {
  element.click()
  await settle()
}
const message = (node: () => JSX.Element) => {
  const { container, unmount } = render(() => (
    <Errored fallback={(error) => String((error() as Error).message)}>{node()}</Errored>
  ))
  flush()
  const text = container.textContent
  unmount()
  return text
}

interface Kind {
  name: string
  Parts: any
  value: string
  edited: string
  step: string
  incomplete: string
  invalidProp: Record<string, string>
  firstTypes: string[]
  predicate?: [string, (value: string) => boolean]
  unit?: boolean
}

const KINDS: Kind[] = [
  {
    name: 'DateField',
    Parts: DateField,
    value: '2026-11-07',
    edited: '2026-11-08',
    step: 'day',
    incomplete: 'day',
    invalidProp: { min: '2027-01-01' },
    firstTypes: ['month', 'day', 'year'],
    predicate: ['isDateUnavailable', (date) => date === '2026-11-07'],
  },
  {
    name: 'TimeField',
    Parts: TimeField,
    value: '14:30',
    edited: '14:31',
    step: 'minute',
    incomplete: 'minute',
    invalidProp: { max: '10:00' },
    firstTypes: ['hour', 'minute', 'dayPeriod'],
  },
  {
    name: 'DateTimeField',
    Parts: DateTimeField,
    value: '2026-11-07T14:30',
    edited: '2026-11-07T14:31',
    step: 'minute',
    incomplete: 'minute',
    invalidProp: { min: '2027-01-01T00:00' },
    firstTypes: ['month', 'day', 'year', 'hour', 'minute', 'dayPeriod'],
    predicate: ['isDateUnavailable', (date) => date === '2026-11-07'],
  },
  {
    name: 'MonthField',
    Parts: MonthField,
    value: '2026-11',
    edited: '2026-12',
    step: 'month',
    incomplete: 'month',
    invalidProp: { min: '2027-01' },
    firstTypes: ['month', 'year'],
    predicate: ['isMonthUnavailable', (month) => month === '2026-11'],
    unit: true,
  },
  {
    name: 'YearField',
    Parts: YearField,
    value: '2026',
    edited: '2027',
    step: 'year',
    incomplete: 'year',
    invalidProp: { min: '2027' },
    firstTypes: ['year'],
    predicate: ['isYearUnavailable', (year) => year === '2026'],
    unit: true,
  },
]

type Props = Record<string, unknown> | (() => Record<string, unknown>)
const resolve = (props: Props) =>
  typeof props === 'function' ? (props as () => Record<string, unknown>)() : props

const field = (kind: Kind, rootProps: Props = {}, inputProps = {}) => {
  const { Parts } = kind
  return (
    <Parts.Root data-testid="root" aria-label="Value" {...resolve(rootProps)}>
      <Parts.Input data-testid="input" {...inputProps} />
      <Parts.Clear data-testid="clear" />
    </Parts.Root>
  )
}

describe.each(KINDS)('$name idioms', (kind) => {
  const { Parts } = kind

  it('renders the group, the input of segments, the value text and the hidden input', async () => {
    render(() => field(kind, { defaultValue: kind.value, name: 'when' }))
    await settle()
    const root = q('root')
    expect(root.tagName).toBe('DIV')
    expect(root.getAttribute('role')).toBe('group')
    expect(root.getAttribute('aria-label')).toBe('Value')
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-empty')).toBe(false)
    expect(root.hasAttribute('data-incomplete')).toBe(false)
    expect(types().slice(0, kind.firstTypes.length)).toEqual(
      kind.firstTypes.slice(0, types().length),
    )
    const input = q('input')
    expect(input.tagName).toBe('DIV')
    expect(input.querySelectorAll('input[data-type]').length).toBeGreaterThan(0)
    const first = segment(types()[0]!)
    expect(first.getAttribute('role')).toBe('spinbutton')
    expect(first.id).toBe(`${root.id}-${types()[0]}`)
    expect(first.getAttribute('aria-valuenow')).not.toBe(null)
    const valueText = root.nextElementSibling as HTMLElement
    expect(valueText.tagName).toBe('SPAN')
    expect(valueText.id).not.toBe('')
    expect(valueText.textContent).not.toBe('')
    expect(root.getAttribute('aria-labelledby')).toBe(`${root.id} ${valueText.id}`)
    const native = valueText.nextElementSibling as HTMLInputElement
    expect(native).toBe(hidden())
    expect(native.name).toBe('when')
    expect(native.value).toBe(kind.value)
    expect(native.tabIndex).toBe(-1)
    expect(native.hasAttribute('id')).toBe(false)
    expect(root.contains(native)).toBe(false)
  })

  it('gives the hidden input an id while it has no name', async () => {
    render(() => field(kind, { defaultValue: kind.value }))
    await settle()
    expect(hidden().id).toBe(`${q('root').id}-hidden-input`)
    expect(hidden().hasAttribute('name')).toBe(false)
  })

  it('renders literals as hidden spans and editable segments as inputs', async () => {
    render(() => field(kind, { defaultValue: kind.value }))
    await settle()
    const literals = Array.from(q('input').querySelectorAll<HTMLElement>('[data-type="literal"]'))
    for (const literal of literals) {
      expect(literal.tagName).toBe('SPAN')
      expect(literal.getAttribute('aria-hidden')).toBe('true')
      expect(literal.textContent).not.toBe('')
    }
    for (const input of Array.from(q('input').querySelectorAll('input'))) {
      expect(input.getAttribute('data-type')).not.toBe('literal')
    }
  })

  it('reports a step of an uncontrolled value with the reason and the event, and shows it', async () => {
    const onValueChange = vi.fn()
    render(() => field(kind, { defaultValue: kind.value, onValueChange }))
    await settle()
    await key(segment(kind.step), 'ArrowUp')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]![0]).toBe(kind.edited)
    expect(onValueChange.mock.calls[0]![1].reason).toBe('step')
    expect(onValueChange.mock.calls[0]![1].event).toBeInstanceOf(Event)
    expect(hidden().value).toBe(kind.edited)
    expect(q('root').hasAttribute('data-dirty')).toBe(false)
  })

  it('follows a controlled value and puts the segments back when it is kept', async () => {
    const [value, setValue] = createSignal<string | null>(kind.value)
    const onValueChange = vi.fn()
    render(() => field(kind, () => ({ value: value(), onValueChange })))
    await settle()
    expect(hidden().value).toBe(kind.value)
    const text = segment(kind.step).value
    await key(segment(kind.step), 'ArrowUp')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]![0]).toBe(kind.edited)
    expect(hidden().value).toBe(kind.value)
    expect(segment(kind.step).value).toBe(text)
    setValue(null)
    await settle()
    expect(hidden().value).toBe('')
    expect(q('root').hasAttribute('data-empty')).toBe(true)
    setValue(kind.edited)
    await settle()
    expect(hidden().value).toBe(kind.edited)
    expect(q('root').hasAttribute('data-empty')).toBe(false)
  })

  it('keeps the value when the change is canceled', async () => {
    render(() =>
      field(kind, {
        defaultValue: kind.value,
        onValueChange: (_: unknown, details: { cancel(): void }) => details.cancel(),
      }),
    )
    await settle()
    const text = segment(kind.step).value
    await key(segment(kind.step), 'ArrowUp')
    expect(hidden().value).toBe(kind.value)
    expect(segment(kind.step).value).toBe(text)
  })

  it('reports the numbers while the value is incomplete, and no value', async () => {
    const onValueChange = vi.fn()
    const onIncompleteChange = vi.fn()
    render(() => field(kind, { onValueChange, onIncompleteChange }))
    await settle()
    expect(q('root').hasAttribute('data-empty')).toBe(true)
    if (kind.firstTypes.length < 2) {
      await key(segment(kind.incomplete), 'ArrowUp')
      expect(onIncompleteChange).not.toHaveBeenCalled()
      expect(onValueChange).toHaveBeenCalledTimes(1)
      return
    }
    await key(segment(kind.incomplete), 'ArrowUp')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(onIncompleteChange).toHaveBeenCalled()
    expect(onIncompleteChange.mock.lastCall![0]).toBeTypeOf('object')
    expect(onIncompleteChange.mock.lastCall![1].reason).toBe('step')
    expect(q('root').hasAttribute('data-incomplete')).toBe(true)
    expect(hidden().value).toBe('')
  })

  it('clears the value with Clear, unless the field is read-only', async () => {
    const onValueChange = vi.fn()
    render(() =>
      field(kind, { defaultValue: kind.value, onValueChange, readOnly: false, name: 'when' }),
    )
    await settle()
    const clear = q('clear')
    expect(clear.tagName).toBe('BUTTON')
    expect(clear.getAttribute('type')).toBe('button')
    expect(clear.tabIndex).toBe(-1)
    expect(clear.getAttribute('aria-label')).toBe('Clear')
    expect(clear.hasAttribute('data-empty')).toBe(false)
    await click(clear)
    expect(onValueChange).toHaveBeenCalledTimes(1)
    expect(onValueChange.mock.calls[0]![0]).toBe(null)
    expect(onValueChange.mock.calls[0]![1].reason).toBe('clear')
    expect(hidden().value).toBe('')
    expect(clear.hasAttribute('data-empty')).toBe(true)
  })

  it('does not clear or step while read-only', async () => {
    const onValueChange = vi.fn()
    render(() => field(kind, { defaultValue: kind.value, onValueChange, readOnly: true }))
    await settle()
    expect(q('root').hasAttribute('data-readonly')).toBe(true)
    expect(segment(kind.step).hasAttribute('readonly')).toBe(true)
    expect(segment(kind.step).getAttribute('aria-readonly')).toBe('true')
    await click(q('clear'))
    await key(segment(kind.step), 'ArrowUp')
    expect(onValueChange).not.toHaveBeenCalled()
    expect(hidden().value).toBe(kind.value)
  })

  it('ignores interaction while disabled and marks every part', async () => {
    const onValueChange = vi.fn()
    const [disabled, setDisabled] = createSignal(true)
    render(() =>
      field(kind, () => ({
        defaultValue: kind.value,
        onValueChange,
        disabled: disabled(),
        name: 'when',
      })),
    )
    await settle()
    expect(q('root').hasAttribute('data-disabled')).toBe(true)
    expect(q('root').getAttribute('aria-disabled')).toBe('true')
    expect(segment(kind.step).disabled).toBe(true)
    expect(segment(kind.step).hasAttribute('data-disabled')).toBe(true)
    expect((q('clear') as HTMLButtonElement).disabled).toBe(true)
    expect(hidden().disabled).toBe(true)
    setDisabled(false)
    await settle()
    expect(q('root').hasAttribute('data-disabled')).toBe(false)
    expect(segment(kind.step).disabled).toBe(false)
    expect(hidden().disabled).toBe(false)
  })

  it('marks the field required and invalid through the props', async () => {
    render(() => field(kind, { defaultValue: kind.value, required: true, invalid: true }))
    await settle()
    expect(q('root').hasAttribute('data-required')).toBe(true)
    expect(q('root').hasAttribute('data-invalid')).toBe(true)
    expect(q('root').hasAttribute('aria-invalid')).toBe(false)
    expect(segment(kind.step).getAttribute('aria-required')).toBe('true')
    expect(segment(kind.step).getAttribute('aria-invalid')).toBe('true')
    expect(segment(kind.step).hasAttribute('data-invalid')).toBe(true)
    expect(hidden().required).toBe(true)
  })

  it('is invalid out of the range, and while the unavailable predicate says so', async () => {
    const { unmount } = render(() => field(kind, { defaultValue: kind.value, ...kind.invalidProp }))
    await settle()
    expect(q('root').hasAttribute('data-invalid')).toBe(true)
    expect(segment(kind.step).getAttribute('aria-invalid')).toBe('true')
    unmount()
    if (kind.predicate) {
      const [prop, check] = kind.predicate
      render(() => field(kind, { defaultValue: kind.value, [prop]: check }))
      await settle()
      expect(q('root').hasAttribute('data-invalid')).toBe(true)
    }
  })

  it('follows the locale and the segment role', async () => {
    const [locale, setLocale] = createSignal('en-US')
    render(() =>
      field(kind, () => ({ defaultValue: kind.value, locale: locale(), segmentRole: 'textbox' })),
    )
    await settle()
    expect(segment(kind.step).getAttribute('role')).toBe('textbox')
    expect(segment(kind.step).hasAttribute('aria-valuenow')).toBe(false)
    setLocale('ja-JP')
    await settle()
    expect(hidden().value).toBe(kind.value)
    expect(types()).not.toEqual([])
    if (kind.name === 'DateField') {
      expect(types()).toEqual(['year', 'month', 'day'])
    }
  })

  it('takes the texts from labels', async () => {
    render(() =>
      field(kind, {
        defaultValue: kind.value,
        labels: { clear: 'Effacer' },
      }),
    )
    await settle()
    expect(q('clear').getAttribute('aria-label')).toBe('Effacer')
  })

  it('renders what a children function of the Input returns and keeps its inputs across edits', async () => {
    render(() => (
      <Parts.Root aria-label="Value" defaultValue={kind.value}>
        <Parts.Input>
          {({ segments }: { segments: { editable: boolean; type: string }[] }) => (
            <For each={segments.filter((item) => item.editable)}>
              {(item) => <Parts.Segment segment={item} class={`custom-${item.type}`} />}
            </For>
          )}
        </Parts.Input>
      </Parts.Root>
    ))
    await settle()
    const input = segment(kind.step)
    expect(input).toHaveClass(`custom-${kind.step}`)
    expect(document.querySelector('[data-type="literal"]')).toBe(null)
    await key(input, 'ArrowUp')
    expect(segment(kind.step)).toBe(input)
    expect(document.activeElement).toBe(input)
    expect(hidden().value).toBe(kind.edited)
  })

  it('gives className, style, children and render the part state', async () => {
    const { container } = render(() => (
      <Parts.Root
        data-testid="root"
        aria-label="Value"
        defaultValue={kind.value}
        className={(state: { empty: boolean }) => (state.empty ? 'empty' : 'filled')}
        style={(state: { empty: boolean }) => ({ 'z-index': state.empty ? '1' : '2' })}
      >
        <Parts.Input
          data-testid="input"
          className={(state: { focused: boolean }) => (state.focused ? 'focused' : 'idle')}
        />
        <Parts.Clear
          data-testid="clear"
          render={(props: object, state: { empty: boolean }) => (
            <a {...props} data-state-empty={String(state.empty)} />
          )}
        />
      </Parts.Root>
    ))
    await settle()
    expect(q('root').className).toBe('filled')
    expect(q('root').style.zIndex).toBe('2')
    expect(q('input').className).toBe('idle')
    expect(q('clear').tagName).toBe('A')
    expect(q('clear').getAttribute('data-state-empty')).toBe('false')
    const target = segment(kind.step)
    target.focus()
    await settle()
    expect(q('input').className).toBe('focused')
    expect(q('root').hasAttribute('data-focused')).toBe(true)
    expect(container.querySelector('[data-type="' + kind.step + '"]')).toBe(target)
  })

  it('gives a segment the state in className and a render function', async () => {
    render(() => (
      <Parts.Root aria-label="Value" defaultValue={kind.value}>
        <Parts.Input>
          {({ segments }: { segments: any[] }) => (
            <For each={segments}>
              {(item) => (
                <Parts.Segment
                  segment={item}
                  data-testid={item.editable ? `segment-${item.type}` : undefined}
                  className={(state: { type: string; placeholder: boolean }) =>
                    `${state.type}-${state.placeholder ? 'empty' : 'set'}`
                  }
                ></Parts.Segment>
              )}
            </For>
          )}
        </Parts.Input>
      </Parts.Root>
    ))
    await settle()
    expect(q(`segment-${kind.step}`).className).toBe(`${kind.step}-set`)
  })

  it('keeps the author attributes, handlers and refs, and gives inputRef the hidden input', async () => {
    const onClick = vi.fn()
    const onFocus = vi.fn()
    let root: HTMLElement | undefined
    let inputRef: HTMLInputElement | null = null
    const objectRef = { current: null as HTMLInputElement | null }
    let segmentRef: HTMLElement | undefined
    render(() => (
      <>
        <Parts.Root
          data-testid="root"
          aria-label="Value"
          defaultValue={kind.value}
          data-extra="x"
          title="field"
          onClick={onClick}
          ref={(element: HTMLElement) => (root = element)}
          inputRef={(element: HTMLInputElement | null) => (inputRef = element)}
        >
          <Parts.Input>
            {({ segments }: { segments: any[] }) => (
              <For each={segments}>
                {(item) => (
                  <Parts.Segment
                    segment={item}
                    onFocus={onFocus}
                    ref={(element: HTMLElement) => {
                      if (item.type === kind.step) segmentRef = element
                    }}
                  />
                )}
              </For>
            )}
          </Parts.Input>
        </Parts.Root>
        <Parts.Root aria-label="Other" inputRef={objectRef} defaultValue={kind.value}>
          <Parts.Input />
        </Parts.Root>
      </>
    ))
    await settle()
    expect(root).toBe(q('root'))
    expect(root!.getAttribute('data-extra')).toBe('x')
    expect(root!.getAttribute('title')).toBe('field')
    root!.click()
    expect(onClick).toHaveBeenCalledTimes(1)
    expect(inputRef).toBe(hidden())
    expect(objectRef.current).toBe(document.querySelectorAll('input[aria-hidden="true"]')[1])
    expect(segmentRef).toBe(segment(kind.step))
    segment(kind.step).focus()
    await settle()
    expect(onFocus).toHaveBeenCalled()
  })

  it('names the group and the segments with the Field label and description', async () => {
    render(() => (
      <Field.Root name="when">
        <Field.Label data-testid="label">When</Field.Label>
        <Parts.Root data-testid="root" defaultValue={kind.value}>
          <Parts.Input />
        </Parts.Root>
        <Field.Description data-testid="description">A date</Field.Description>
      </Field.Root>
    ))
    await settle()
    const label = q('label')
    const root = q('root')
    expect(root.getAttribute('aria-labelledby')!.split(' ')[0]).toBe(label.id)
    expect(root.hasAttribute('aria-describedby')).toBe(false)
    const first = segment(types()[0]!)
    expect(first.getAttribute('aria-labelledby')).toContain(label.id)
    expect(first.getAttribute('aria-describedby')).toContain(q('description').id)
    expect(hidden().name).toBe('when')
    expect(root.hasAttribute('data-dirty')).toBe(false)
    expect(root.hasAttribute('data-filled')).toBe(true)
  })

  it('is the Field control: touched on blur, dirty and focused after an edit', async () => {
    render(() => (
      <Field.Root name="when">
        <Field.Label>When</Field.Label>
        <Parts.Root data-testid="root" defaultValue={kind.value}>
          <Parts.Input />
        </Parts.Root>
      </Field.Root>
    ))
    await settle()
    const root = q('root')
    segment(kind.step).focus()
    await settle()
    expect(root.hasAttribute('data-focused')).toBe(true)
    await key(segment(kind.step), 'ArrowUp')
    expect(root.hasAttribute('data-dirty')).toBe(true)
    segment(kind.step).blur()
    await settle()
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-focused')).toBe(false)
  })

  it('takes disabled from its Field', async () => {
    render(() => (
      <Field.Root disabled>
        <Parts.Root data-testid="root" aria-label="Value" defaultValue={kind.value}>
          <Parts.Input />
        </Parts.Root>
      </Field.Root>
    ))
    await settle()
    expect(q('root').hasAttribute('data-disabled')).toBe(true)
    expect(segment(kind.step).disabled).toBe(true)
    expect(hidden().disabled).toBe(true)
  })

  it('validates inside a Form, shows the Field error and focuses the first segment', async () => {
    render(() => (
      <Form>
        <Field.Root
          name="when"
          validate={(value) => (value === kind.value ? null : 'Pick the day')}
        >
          <Parts.Root data-testid="root" aria-label="Value">
            <Parts.Input />
          </Parts.Root>
          <Field.Error data-testid="error" match />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    await click(q('submit'))
    expect(q('error')?.textContent).toBe('Pick the day')
    expect(q('root').hasAttribute('data-invalid')).toBe(true)
    const first = segment(types()[0]!)
    expect(first.getAttribute('aria-invalid')).toBe('true')
    expect(first.getAttribute('aria-errormessage')).toBe(q('error').id)
  })

  it('puts a required empty field in the form as a value missing', async () => {
    render(() => (
      <Form>
        <Field.Root name="when">
          <Parts.Root data-testid="root" aria-label="Value" required>
            <Parts.Input />
          </Parts.Root>
          <Field.Error data-testid="error" match="valueMissing" />
        </Field.Root>
        <button type="submit" data-testid="submit" />
      </Form>
    ))
    await settle()
    await click(q('submit'))
    expect(q('root').hasAttribute('data-invalid')).toBe(true)
    expect(q('error')).not.toBe(null)
  })

  it('submits the value under its name and goes back on a form reset only when it is a unit', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <form>{field(kind, { defaultValue: kind.value, name: 'when', onValueChange })}</form>
    ))
    await settle()
    expect(new FormData(container.querySelector('form')!).get('when')).toBe(kind.value)
    await key(segment(kind.step), 'ArrowUp')
    expect(hidden().value).toBe(kind.edited)
    onValueChange.mockClear()
    container.querySelector('form')!.reset()
    await settle()
    if (kind.unit) {
      expect(hidden().value).toBe(kind.value)
      expect(onValueChange).toHaveBeenCalledTimes(1)
      expect(onValueChange.mock.calls[0]![0]).toBe(kind.value)
      expect(onValueChange.mock.calls[0]![1].reason).toBe('none')
    } else {
      expect(onValueChange).not.toHaveBeenCalled()
    }
  })

  it('swaps the arrow keys of the segments in a right to left direction', async () => {
    if (kind.firstTypes.length < 2) {
      return
    }
    render(() => (
      <DirectionProvider direction="rtl">
        {field(kind, { defaultValue: kind.value })}
      </DirectionProvider>
    ))
    await settle()
    const [first, second] = types()
    segment(first!).focus()
    await settle()
    await key(segment(first!), 'ArrowLeft')
    expect(document.activeElement).toBe(segment(second!))
    await key(segment(second!), 'ArrowRight')
    expect(document.activeElement).toBe(segment(first!))
  })

  it('moves focus between the segments with the arrow keys in a left to right direction', async () => {
    if (kind.firstTypes.length < 2) {
      return
    }
    render(() => field(kind, { defaultValue: kind.value }))
    await settle()
    const [first, second] = types()
    await key(segment(first!), 'ArrowRight')
    expect(document.activeElement).toBe(segment(second!))
  })

  it('warns once when the field has no accessible name, and not when it has one', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const { unmount } = render(() => (
      <Parts.Root defaultValue={kind.value}>
        <Parts.Input />
      </Parts.Root>
    ))
    await settle()
    const warnings = warn.mock.calls.map((call) => String(call[0]))
    unmount()
    warn.mockClear()
    render(() => field(kind, { defaultValue: kind.value }))
    await settle()
    const named = warn.mock.calls.map((call) => String(call[0]))
    warn.mockRestore()
    expect(warnings.filter((text) => text.includes('accessible name'))).toHaveLength(1)
    expect(named.filter((text) => text.includes('accessible name'))).toHaveLength(0)
  })

  it(
    kind.unit
      ? 'warns when a value has no onValueChange'
      : 'does not warn when a value has no onValueChange',
    async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
      render(() => field(kind, { value: kind.value }))
      await settle()
      const warnings = warn.mock.calls.map((call) => String(call[0]))
      warn.mockRestore()
      expect(warnings.filter((text) => text.includes('without `onValueChange`'))).toHaveLength(
        kind.unit ? 1 : 0,
      )
    },
  )

  it('warns when the value switches from uncontrolled to controlled', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const [value, setValue] = createSignal<string | undefined>(undefined)
    render(() => field(kind, () => ({ value: value(), onValueChange: () => {} })))
    await settle()
    setValue(kind.value)
    await settle()
    const errors = error.mock.calls.map((call) => String(call[0]))
    error.mockRestore()
    expect(
      errors.filter((text) =>
        text.includes(`changing the uncontrolled value state of ${kind.name}`),
      ),
    ).toHaveLength(1)
  })

  it('does not warn about the value of a read-only field', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => field(kind, { value: kind.value, readOnly: true }))
    await settle()
    const warnings = warn.mock.calls.map((call) => String(call[0]))
    warn.mockRestore()
    expect(warnings.filter((text) => text.includes('without `onValueChange`'))).toHaveLength(0)
  })

  it('throws outside a Root, naming the missing context', () => {
    for (const part of [
      () => <Parts.Input />,
      () => <Parts.Clear />,
      () => <Parts.Segment segment={{ index: 0, type: 'day', text: '1' } as never} />,
    ]) {
      expect(message(part)).toMatch(/^Base UI: DateFieldRootContext is missing\./)
    }
  })

  it('removes its listeners with the Root', async () => {
    const onValueChange = vi.fn()
    const { unmount } = render(() => field(kind, { defaultValue: kind.value, onValueChange }))
    await settle()
    const target = segment(kind.step)
    unmount()
    await settle()
    target.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
    )
    await settle()
    expect(onValueChange).not.toHaveBeenCalled()
    expect(document.querySelector('[role="group"]')).toBe(null)
  })
})
