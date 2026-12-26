import { afterEach, expect, it } from 'vitest'
import {
  PhoneInput,
  PhoneInputCallingCode,
  PhoneInputFlag,
  PhoneInputIcon,
  PhoneInputInput,
  PhoneInputTrigger,
} from '../../react/phone-input.tsx'
import { metadata } from '../phone-input-fixture.ts'
import { cleanup, render } from '../react/render.tsx'

afterEach(cleanup)

it('fits the number and country selector in a narrow grid column', async () => {
  const container = await render(
    <div style={{ display: 'grid', width: 260 }}>
      <PhoneInput metadata={metadata} defaultCountry="US">
        <PhoneInputTrigger aria-label="Country">
          <PhoneInputFlag />
          <PhoneInputCallingCode />
          <PhoneInputIcon />
        </PhoneInputTrigger>
        <PhoneInputInput aria-label="Phone number" />
      </PhoneInput>
    </div>,
  )
  const grid = container.firstElementChild!
  expect(grid.scrollWidth).toBeLessThanOrEqual(grid.clientWidth)
})
