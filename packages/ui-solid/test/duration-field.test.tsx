import { flush } from 'solid-js'
import { render } from '@solidjs/testing-library'
import { DurationField } from '../src/duration-field'
import type { DurationFieldRootChangeEventDetails } from '../src/duration-field'

describe('DurationField', () => {
  it('reports the duration and keeps the unit word with its number', () => {
    const onValueChange = vi.fn()
    render(() => (
      <DurationField.Root
        aria-label="Length"
        name="length"
        largestUnit="days"
        defaultValue="P1D"
        onValueChange={onValueChange}
      >
        <DurationField.Input />
      </DurationField.Root>
    ))
    flush()
    const word = () => document.querySelector('span[data-type="literal"]')!.textContent!.trim()
    const hidden = document.querySelector<HTMLInputElement>('input[name="length"]')!
    const day = document.querySelector<HTMLInputElement>('input[data-type="day"]')!
    expect(word()).toBe('day')
    expect(hidden.value).toBe('P1D')

    day.focus()
    flush()
    day.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
    )
    flush()

    expect(onValueChange.mock.calls[0][0]).toBe('P2D')
    expect(hidden.value).toBe('P2D')
    expect(word()).toBe('days')
  })

  it('reports a form reset with the reason none', async () => {
    const reasons: DurationFieldRootChangeEventDetails['reason'][] = []
    const { container } = render(() => (
      <form>
        <DurationField.Root
          aria-label="Length"
          defaultValue="PT1H"
          onValueChange={(_, details) => reasons.push(details.reason)}
        >
          <DurationField.Input />
        </DurationField.Root>
      </form>
    ))
    flush()
    const hour = container.querySelector<HTMLInputElement>('input[data-type="hour"]')!
    hour.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
    )
    flush()
    container.querySelector('form')!.reset()
    await vi.waitFor(() => expect(reasons).toHaveLength(2))
    const reset: DurationFieldRootChangeEventDetails['reason'] = 'none'
    expect(reasons).toEqual(['step', reset])
  })
})
