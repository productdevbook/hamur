import { afterEach, expect, it } from 'vitest'
import {
  DurationField,
  DurationFieldClear,
  DurationFieldInput,
} from '../../react/duration-field.tsx'
import { durationFieldSegmentClassName } from '../../styles/duration-field.ts'
import { slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

it('styles each duration segment and clears the duration', async () => {
  await render(
    <DurationField aria-label="Travel time" defaultValue="PT1H30M" granularity="minute">
      <DurationFieldInput />
      <DurationFieldClear />
    </DurationField>,
  )
  const inputs = slot('duration-field-input')!.querySelectorAll('input')
  expect(inputs).toHaveLength(2)
  for (const input of inputs) {
    expect(input.className).toBe(durationFieldSegmentClassName)
    expect(input.dataset.slot).toBe('duration-field-segment')
  }
  await interact(() => slot('duration-field-clear')!.click())
  expect(slot('duration-field')!.hasAttribute('data-empty')).toBe(true)
})
