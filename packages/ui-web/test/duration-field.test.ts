import { afterEach, describe, expect, it } from 'vitest'
import { userEvent } from 'vitest/browser'
import '../src/duration-field/index'
import { describeSegmentFieldForm } from './segment-field-form'

afterEach(() => {
  document.body.innerHTML = ''
})

describeSegmentFieldForm({
  id: 'duration-field',
  initial: 'PT1H30M',
  typed: '2:45',
  value: 'PT2H45M',
})

describe('duration-field unit words', () => {
  it('follow the number before them', async () => {
    const template = document.createElement('template')
    template.innerHTML =
      '<hamur-duration-field aria-label="Length" largest-unit="days"><hamur-duration-field-input></hamur-duration-field-input></hamur-duration-field>'
    const root = template.content.firstElementChild as HTMLElement & { value: string | null }
    root.value = 'P1D'
    document.body.append(template.content)
    await new Promise((resolve) => setTimeout(resolve))
    const day = document.querySelector<HTMLInputElement>('input[data-type="day"]')!
    const word = () => document.querySelector('span[data-type="literal"]')!.textContent!.trim()
    expect(word()).toBe('day')
    await userEvent.click(day)
    await userEvent.keyboard('{ArrowUp}')
    await expect.poll(word).toBe('days')
  })
})
