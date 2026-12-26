import { afterEach, expect, it } from 'vitest'
import {
  WheelPicker,
  WheelPickerColumn,
  WheelPickerIndicator,
  WheelPickerItem,
} from '../../react/wheel-picker.tsx'
import { slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('centres the indicator and styles the selected wheel item', async () => {
  await render(
    <WheelPicker aria-label="Hour">
      <WheelPickerIndicator />
      <WheelPickerColumn items={['08', '09']} defaultValue="09" aria-label="Hour">
        {(item: string) => (
          <WheelPickerItem key={item} value={item}>
            {item}
          </WheelPickerItem>
        )}
      </WheelPickerColumn>
    </WheelPicker>,
  )
  expect(slot('wheel-picker-indicator')!.classList.contains('top-1/2')).toBe(true)
  const selected = slot('wheel-picker-column')!.querySelector('[data-selected]')!
  expect(selected.textContent).toBe('09')
  expect(selected.classList.contains('data-selected:font-semibold')).toBe(true)
})
