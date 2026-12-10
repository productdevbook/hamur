import { Errored, createSignal, flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { vi } from 'vitest'
import { reset } from '@hamur/ui-utils/warn'
import { DirectionProvider } from '../src/direction-provider'
import { Field } from '../src/field'
import { SegmentGroup } from '../src/segment-group'
import { takeDiagnostics } from './diagnostics'

beforeEach(() => {
  reset()
})

const isBrowser = !/jsdom/.test(window.navigator.userAgent)

const settle = async () => {
  flush()
  await Promise.resolve()
  await Promise.resolve()
  flush()
}
const key = async (element: Element, name: string) => {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }),
  )
  element.dispatchEvent(new KeyboardEvent('keyup', { key: name, bubbles: true, cancelable: true }))
  await settle()
}
const press = async (element: Element) => {
  ;(element as HTMLElement).click()
  await settle()
}

const group = (
  rootProps: Record<string, unknown> = {},
  itemProps: Record<string, unknown> = {},
) => (
  <SegmentGroup.Root aria-label="Period" data-testid="root" {...rootProps}>
    <SegmentGroup.Item value="day" data-testid="day" {...itemProps}>
      Day
    </SegmentGroup.Item>
    <SegmentGroup.Item value="week" data-testid="week">
      Week
    </SegmentGroup.Item>
    <SegmentGroup.Item value="month" data-testid="month">
      Month
    </SegmentGroup.Item>
    <SegmentGroup.Indicator data-testid="indicator" />
  </SegmentGroup.Root>
)

const at = (container: Element, id: string) =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`)!
const inputs = (container: Element) => [...container.querySelectorAll<HTMLInputElement>('input')]
const stops = (container: Element) =>
  ['day', 'week', 'month'].map((id) => at(container, id).getAttribute('tabindex'))

describe('SegmentGroup idioms', () => {
  it('renders the group, its segments, their hidden inputs and the checked state', async () => {
    const { container } = render(() => group({ defaultValue: 'week', orientation: 'vertical' }))
    await settle()
    const root = at(container, 'root')
    expect(root.getAttribute('role')).toBe('radiogroup')
    expect(root.getAttribute('aria-label')).toBe('Period')
    expect(root.getAttribute('aria-orientation')).toBe('vertical')
    expect(root.getAttribute('data-orientation')).toBe('vertical')
    const week = at(container, 'week')
    expect(week.getAttribute('role')).toBe('radio')
    expect(week.getAttribute('aria-checked')).toBe('true')
    expect(week.hasAttribute('data-checked')).toBe(true)
    expect(week.getAttribute('data-orientation')).toBe('vertical')
    expect(at(container, 'day').getAttribute('aria-checked')).toBe('false')
    expect(at(container, 'day').hasAttribute('data-unchecked')).toBe(true)
    expect(inputs(container).map((input) => input.checked)).toEqual([false, true, false])
  })

  it('has a horizontal orientation by default', async () => {
    const { container } = render(() => group())
    await settle()
    expect(at(container, 'root').getAttribute('data-orientation')).toBe('horizontal')
    expect(at(container, 'root').getAttribute('aria-orientation')).toBe('horizontal')
    expect(at(container, 'day').getAttribute('data-orientation')).toBe('horizontal')
  })

  it('checks the pressed segment uncontrolled and reports the change with its details', async () => {
    const onValueChange = vi.fn()
    const { container } = render(() => group({ defaultValue: 'day', onValueChange }))
    await settle()
    await press(at(container, 'month'))
    expect(at(container, 'month').getAttribute('aria-checked')).toBe('true')
    expect(at(container, 'day').getAttribute('aria-checked')).toBe('false')
    expect(onValueChange).toHaveBeenCalledTimes(1)
    const [value, details] = onValueChange.mock.lastCall!
    expect(value).toBe('month')
    expect(details.reason).toBe('none')
    expect(details.event).toBeInstanceOf(Event)
  })

  it('keeps the value when the change is canceled, and follows a controlled value signal', async () => {
    const [value, setValue] = createSignal<string | null>('day')
    const onValueChange = vi.fn()
    const { container } = render(() => (
      <>
        {group({
          get value() {
            return value()
          },
          onValueChange,
        })}
        <SegmentGroup.Root
          aria-label="Other"
          defaultValue="a"
          onValueChange={(_, details) => details.cancel()}
        >
          <SegmentGroup.Item value="a" data-testid="a">
            A
          </SegmentGroup.Item>
          <SegmentGroup.Item value="b" data-testid="b">
            B
          </SegmentGroup.Item>
        </SegmentGroup.Root>
      </>
    ))
    await settle()
    await press(at(container, 'week'))
    expect(onValueChange.mock.lastCall![0]).toBe('week')
    expect(at(container, 'day').getAttribute('aria-checked')).toBe('true')
    setValue('month')
    await settle()
    expect(at(container, 'month').getAttribute('aria-checked')).toBe('true')
    expect(at(container, 'day').getAttribute('aria-checked')).toBe('false')
    await press(at(container, 'b'))
    expect(at(container, 'a').getAttribute('aria-checked')).toBe('true')
    expect(at(container, 'b').getAttribute('aria-checked')).toBe('false')
    setValue(null)
    await settle()
    expect(at(container, 'month').getAttribute('aria-checked')).toBe('false')
    expect(at(container, 'root').getAttribute('data-orientation')).toBe('horizontal')
  })

  it('follows the orientation and the disabled flag as signals', async () => {
    const [orientation, setOrientation] = createSignal<'horizontal' | 'vertical'>('horizontal')
    const [disabled, setDisabled] = createSignal(false)
    const onValueChange = vi.fn()
    const { container } = render(() =>
      group({
        get orientation() {
          return orientation()
        },
        get disabled() {
          return disabled()
        },
        onValueChange,
      }),
    )
    await settle()
    setOrientation('vertical')
    await settle()
    expect(at(container, 'root').getAttribute('aria-orientation')).toBe('vertical')
    expect(at(container, 'week').getAttribute('data-orientation')).toBe('vertical')
    setDisabled(true)
    await settle()
    expect(at(container, 'root').hasAttribute('data-disabled')).toBe(true)
    expect(at(container, 'week').hasAttribute('data-disabled')).toBe(true)
    await press(at(container, 'week'))
    expect(onValueChange).not.toHaveBeenCalled()
  })

  it('ignores a press on a disabled segment and in a read-only group', async () => {
    const onValueChange = vi.fn()
    const disabledItem = render(() => group({ onValueChange }, { disabled: true }))
    await settle()
    await press(at(disabledItem.container, 'day'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(at(disabledItem.container, 'day').hasAttribute('data-disabled')).toBe(true)
    const readOnly = render(() => group({ onValueChange, readOnly: true, defaultValue: 'day' }))
    await settle()
    await press(at(readOnly.container, 'week'))
    expect(onValueChange).not.toHaveBeenCalled()
    expect(at(readOnly.container, 'week').hasAttribute('data-readonly')).toBe(true)
  })

  it('keeps one tab stop, moves the checked segment with the arrows, and reverses in rtl', async () => {
    const { container } = render(() => group({ defaultValue: 'day' }))
    await settle()
    expect(stops(container)).toEqual(['0', '-1', '-1'])
    at(container, 'day').focus()
    await key(at(container, 'day'), 'ArrowRight')
    expect(document.activeElement).toBe(at(container, 'week'))
    expect(at(container, 'week').getAttribute('aria-checked')).toBe('true')
    expect(stops(container)).toEqual(['-1', '0', '-1'])

    const rtl = render(() => (
      <DirectionProvider direction="rtl">{group({ defaultValue: 'day' })}</DirectionProvider>
    ))
    await settle()
    at(rtl.container, 'day').focus()
    await key(at(rtl.container, 'day'), 'ArrowLeft')
    expect(document.activeElement).toBe(at(rtl.container, 'week'))
  })

  it('renders the Indicator while a segment is checked, hidden until it is measured', async () => {
    const [value, setValue] = createSignal<string | null>(null)
    const { container } = render(() =>
      group({
        get value() {
          return value()
        },
        onValueChange: () => {},
      }),
    )
    await settle()
    expect(container.querySelector('[data-testid="indicator"]')).toBeNull()
    setValue('week')
    await settle()
    const indicator = at(container, 'indicator')
    expect(indicator.getAttribute('role')).toBe('presentation')
    expect(indicator.getAttribute('data-orientation')).toBe('horizontal')
    expect(indicator.getAttribute('data-activation-direction')).not.toBe(null)
    if (isBrowser) {
      await new Promise((resolve) => setTimeout(resolve, 100))
      await settle()
      expect(indicator.hasAttribute('hidden')).toBe(false)
      expect(indicator.style.getPropertyValue('--active-segment-width')).not.toBe('')
    } else {
      expect(indicator.hasAttribute('hidden')).toBe(true)
    }
    setValue(null)
    await settle()
    // A real browser lets the part's exit run for a few frames first.
    for (
      let frame = 0;
      frame < 40 && container.querySelector('[data-testid="indicator"]');
      frame++
    ) {
      await new Promise((resolve) => setTimeout(resolve, 25))
      await settle()
    }
    expect(container.querySelector('[data-testid="indicator"]')).toBeNull()
  })

  it('gives each part its state to class, style and render, and hands out the refs', async () => {
    let root: HTMLElement | null = null
    let item: HTMLElement | null = null
    let input: HTMLInputElement | null = null
    const { container } = render(() => (
      <SegmentGroup.Root
        aria-label="Period"
        defaultValue="a"
        ref={(element) => (root = element)}
        className={(state) => `g-${String(state.value)}-${state.orientation}`}
        style={(state) => ({ '--value': String(state.value) })}
        render={(props, state) => <section {...props} data-state-value={String(state.value)} />}
      >
        <SegmentGroup.Item
          value="a"
          ref={(element) => (item = element)}
          inputRef={(element) => (input = element)}
          className={(state) => `i-${state.orientation}-${state.checked ? 'on' : 'off'}`}
          data-testid="a"
        >
          A
        </SegmentGroup.Item>
        <SegmentGroup.Item
          value="b"
          render={(props, state) => <b {...props} data-state-orientation={state.orientation} />}
          data-testid="b"
        >
          B
        </SegmentGroup.Item>
        <SegmentGroup.Indicator
          className={(state) => `x-${String(state.value)}-${state.activationDirection}`}
          render={(props, state) => <i {...props} data-resizing={String(state.resizing)} />}
          data-testid="indicator"
        />
      </SegmentGroup.Root>
    ))
    await settle()
    const section = container.firstElementChild as HTMLElement
    expect(section.tagName).toBe('SECTION')
    expect(root).toBe(section)
    expect(section.className).toBe('g-a-horizontal')
    expect(section.style.getPropertyValue('--value')).toBe('a')
    expect(section.getAttribute('data-state-value')).toBe('a')
    expect(item).toBe(at(container, 'a'))
    expect(input).toBe(inputs(container)[0])
    expect(at(container, 'a').className).toBe('i-horizontal-on')
    expect(at(container, 'b').tagName).toBe('B')
    expect(at(container, 'b').getAttribute('data-state-orientation')).toBe('horizontal')
    expect(at(container, 'indicator').tagName).toBe('I')
    expect(at(container, 'indicator').className).toMatch(/^x-a-/)
    expect(at(container, 'indicator').getAttribute('data-resizing')).toMatch(/^(true|false)$/)
    await press(at(container, 'b'))
    expect(section.className).toBe('g-b-horizontal')
    expect(at(container, 'a').className).toBe('i-horizontal-off')
  })

  it('submits the name and the value of the checked segment with a native form', async () => {
    const submitted: Array<[string, string]> = []
    const { container } = render(() => (
      <form
        onSubmit={(event) => {
          event.preventDefault()
          for (const [name, value] of new FormData(event.currentTarget)) {
            submitted.push([name, String(value)])
          }
        }}
      >
        {group({ name: 'period', defaultValue: 'week' })}
        <button type="submit" data-testid="submit" />
      </form>
    ))
    await settle()
    await press(at(container, 'month'))
    ;(at(container, 'submit') as HTMLButtonElement).click()
    await settle()
    expect(submitted).toEqual([['period', 'month']])
  })

  it('works with a Field: its label names the group and no segment, and it touches and fills the Field', async () => {
    const { container } = render(() => (
      <Field.Root name="period">
        <Field.Label data-testid="label">Period</Field.Label>
        <SegmentGroup.Root data-testid="root">
          <SegmentGroup.Item value="a" data-testid="a">
            A
          </SegmentGroup.Item>
          <SegmentGroup.Item value="b" data-testid="b">
            B
          </SegmentGroup.Item>
        </SegmentGroup.Root>
        <Field.Description data-testid="description">Choose</Field.Description>
      </Field.Root>
    ))
    await settle()
    const label = at(container, 'label')
    const root = at(container, 'root')
    expect(root.getAttribute('aria-labelledby')).toBe(label.id)
    expect(at(container, 'a').getAttribute('aria-labelledby')).not.toBe(label.id)
    expect(root.getAttribute('aria-describedby')).toContain(at(container, 'description').id)
    expect(root.hasAttribute('data-touched')).toBe(false)
    await press(at(container, 'a'))
    expect(root.hasAttribute('data-touched')).toBe(true)
    expect(root.hasAttribute('data-filled')).toBe(true)
    expect(root.hasAttribute('data-dirty')).toBe(true)
  })

  it('takes segments in and out as they mount, keeping the checked state', async () => {
    const [show, setShow] = createSignal(true)
    const { container } = render(() => (
      <SegmentGroup.Root aria-label="Period" defaultValue="b">
        {show() ? (
          <SegmentGroup.Item value="a" data-testid="a">
            A
          </SegmentGroup.Item>
        ) : null}
        <SegmentGroup.Item value="b" data-testid="b">
          B
        </SegmentGroup.Item>
      </SegmentGroup.Root>
    ))
    await settle()
    expect(container.querySelectorAll('[role="radio"]').length).toBe(2)
    setShow(false)
    await settle()
    expect(container.querySelectorAll('[role="radio"]').length).toBe(1)
    expect(at(container, 'b').getAttribute('aria-checked')).toBe('true')
    expect(at(container, 'b').getAttribute('tabindex')).toBe('0')
  })

  it('follows the value of an Item as a signal', async () => {
    const [value, setValue] = createSignal('a')
    const { container } = render(() => (
      <SegmentGroup.Root aria-label="Period" value="b" onValueChange={() => {}}>
        <SegmentGroup.Item value={value()} data-testid="a">
          A
        </SegmentGroup.Item>
        <SegmentGroup.Item value="z" data-testid="z">
          Z
        </SegmentGroup.Item>
      </SegmentGroup.Root>
    ))
    await settle()
    expect(at(container, 'a').getAttribute('aria-checked')).toBe('false')
    setValue('b')
    await settle()
    expect(at(container, 'a').getAttribute('aria-checked')).toBe('true')
    expect(inputs(container)[0].value).toBe('b')
  })

  it('warns once when the value is controlled without onValueChange', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => group({ value: 'day' }))
    await settle()
    await settle()
    expect(warn).toHaveBeenCalledTimes(1)
    expect(String(warn.mock.calls[0][0])).toMatch(
      /^(?=[^]*onValueChange)(?=[^]*SegmentGroup\.Root)(?=[^]*readOnly)/,
    )
    warn.mockRestore()
  })

  it('does not warn for a controlled value with onValueChange', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    render(() => group({ value: 'day', onValueChange: () => {} }))
    await settle()
    await settle()
    expect(warn).not.toHaveBeenCalled()
    warn.mockRestore()
  })

  it('throws for an Item or an Indicator outside a Root', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    const { container } = render(() => (
      <>
        <Errored fallback={(failure) => <i>{String((failure() as Error).message)}</i>}>
          <SegmentGroup.Item value="a">A</SegmentGroup.Item>
        </Errored>
        <Errored fallback={(failure) => <i>{String((failure() as Error).message)}</i>}>
          <SegmentGroup.Indicator />
        </Errored>
      </>
    ))
    await settle()
    const messages = [...container.querySelectorAll('i')].map((node) => node.textContent)
    expect(messages.length).toBe(2)
    for (const message of messages) expect(message).toMatch(/SegmentGroupRootContext is missing/)
    takeDiagnostics()
    error.mockRestore()
  })
})
