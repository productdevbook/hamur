import { afterEach, expect, it } from 'vitest'
import { TokenField, TokenFieldInput } from '../../react/token-field.tsx'
import { slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('keeps tokens inside the styled editor', async () => {
  await render(
    <TokenField defaultValue={[{ type: 'token', text: '@Ada' }]}>
      <TokenFieldInput aria-label="Message" className="mt-7" />
    </TokenField>,
  )
  const field = slot('token-field-input')!
  expect(field.classList.contains('mt-7')).toBe(true)
  expect(field.querySelector('[data-token]')!.textContent).toBe('@Ada')
})
