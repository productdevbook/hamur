import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DurationField } from '../src/duration-field'

;(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true

const cleanups: (() => void)[] = []
afterEach(() => {
  cleanups.splice(0).forEach((cleanup) => cleanup())
  document.body.innerHTML = ''
})

describe('DurationField', () => {
  it('reports the duration and keeps the unit word with its number', () => {
    const onValueChange = vi.fn()
    const container = document.body.appendChild(document.createElement('div'))
    const root = createRoot(container)
    cleanups.push(() => act(() => root.unmount()))
    act(() =>
      root.render(
        <DurationField.Root
          aria-label="Length"
          name="length"
          largestUnit="days"
          defaultValue="P1D"
          onValueChange={onValueChange}
        >
          <DurationField.Input />
        </DurationField.Root>,
      ),
    )
    const word = () => container.querySelector('span[data-type="literal"]')!.textContent!.trim()
    const hidden = container.querySelector<HTMLInputElement>('input[name="length"]')!
    const day = container.querySelector<HTMLInputElement>('input[data-type="day"]')!
    expect(word()).toBe('day')
    expect(hidden.value).toBe('P1D')

    act(() => day.focus())
    act(() => {
      day.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true, cancelable: true }),
      )
    })

    expect(onValueChange.mock.calls[0][0]).toBe('P2D')
    expect(hidden.value).toBe('P2D')
    expect(word()).toBe('days')
  })
})
