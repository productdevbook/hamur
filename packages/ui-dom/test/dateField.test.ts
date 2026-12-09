// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DateFieldController } from '../src/dateField'
import type { DateFieldControllerParams } from '../src/dateField'

/**
 * The controller without a framework: a params object stands in for the adapter, and real inputs
 * receive the native events. The behavior tests cover the same paths through every adapter; these
 * pin the controller's own contract (what `commit` is called with, and when).
 */

const typeInto = (target: HTMLInputElement, data: string) =>
  target.dispatchEvent(
    new InputEvent('beforeinput', { inputType: 'insertText', data, cancelable: true }),
  )
const press = (target: HTMLInputElement, name: string) =>
  target.dispatchEvent(new KeyboardEvent('keydown', { key: name, cancelable: true }))

function setup(overrides: Partial<DateFieldControllerParams> = {}) {
  const commit = vi.fn((value: string | null, _details: any) => {
    if (accept) {
      params = { ...params, value }
    }
    return accept
  })
  let accept = true
  let params: DateFieldControllerParams = {
    kind: 'date',
    value: null,
    min: undefined,
    max: undefined,
    isDateUnavailable: undefined,
    locale: 'en-US',
    hourCycle: undefined,
    granularity: undefined,
    step: undefined,
    forceLeadingZeros: undefined,
    disabled: false,
    readOnly: false,
    required: false,
    invalid: false,
    labels: undefined,
    segmentRole: 'spinbutton',
    autoComplete: undefined,
    autoAdvance: true,
    placeholderValue: undefined,
    today: '2026-11-07',
    timeZone: undefined,
    rtl: false,
    commit,
    ...overrides,
  }
  const controller = new DateFieldController(() => params)
  const inputs: Record<string, HTMLInputElement> = {}
  for (const type of controller.model().config.types) {
    const input = document.createElement('input')
    document.body.append(input)
    inputs[type] = input
    controller.registerSegment(type, input)
  }
  return {
    controller,
    inputs,
    commit,
    reject() {
      accept = false
    },
  }
}

afterEach(() => {
  document.body.replaceChildren()
})

describe('DateFieldController', () => {
  it('does not commit while a segment is half typed, and commits on blur', () => {
    const { controller, inputs, commit } = setup()
    inputs.day.focus()
    typeInto(inputs.day, '7')
    typeInto(inputs.year, '2026')
    inputs.month.focus()
    typeInto(inputs.month, '1')
    expect(controller.model().parts.month).toBe(1)
    expect(commit).not.toHaveBeenCalled()
    inputs.month.blur()
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit.mock.calls[0][0]).toBe('2026-01-07')
    expect(commit.mock.calls[0][1].reason).toBe('blur')
  })

  it('commits at once when the typed number is complete', () => {
    const { inputs, commit } = setup()
    inputs.month.focus()
    typeInto(inputs.month, '11072026')
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit.mock.calls[0][0]).toBe('2026-11-07')
    expect(commit.mock.calls[0][1].reason).toBe('type')
  })

  it('restores the segments when the commit is canceled', () => {
    const { controller, inputs, commit, reject } = setup({ value: '2026-11-07' })
    reject()
    inputs.day.focus()
    press(inputs.day, 'ArrowUp')
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit.mock.calls[0][0]).toBe('2026-11-08')
    expect(controller.model().parts.day).toBe(7)
    expect(controller.model().value).toBe('2026-11-07')
  })

  it('keeps the new segments when the commit is accepted (the sibling)', () => {
    const { controller, inputs } = setup({ value: '2026-11-07' })
    inputs.day.focus()
    press(inputs.day, 'ArrowUp')
    expect(controller.model().parts.day).toBe(8)
    expect(controller.model().value).toBe('2026-11-08')
  })

  it('reports null with reason clear when a complete value loses a segment', () => {
    const onIncompleteChange = vi.fn()
    const { inputs, commit } = setup({ value: '2026-11-07', onIncompleteChange })
    inputs.year.focus()
    press(inputs.year, 'Delete')
    expect(commit).toHaveBeenCalledTimes(1)
    expect(commit.mock.calls[0][0]).toBe(null)
    expect(commit.mock.calls[0][1].reason).toBe('clear')
    expect(onIncompleteChange.mock.calls[0][0]).toMatchObject({ year: null, month: 11, day: 7 })
  })

  it('sets the incomplete message on the hidden input while partial', () => {
    const { controller, inputs } = setup()
    const hidden = document.createElement('input')
    hidden.type = 'date'
    controller.registerHidden(hidden)
    inputs.month.focus()
    typeInto(inputs.month, '11')
    controller.flush()
    expect(hidden.validity.customError).toBe(true)
    typeInto(inputs.day, '072026')
    controller.flush()
    expect(hidden.validity.customError).toBe(false)
  })
})
