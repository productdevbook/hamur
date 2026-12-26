import { afterEach, expect, it } from 'vitest'
import { TruncatedText, TruncatedTextText } from '../../react/truncated-text.tsx'
import { slot } from './parts.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('constrains the text to the width supplied by the app', async () => {
  await render(
    <TruncatedText>
      <TruncatedTextText className="w-52">Quarterly report</TruncatedTextText>
    </TruncatedText>,
  )
  const text = slot('truncated-text-text')!
  expect(text.classList.contains('truncate')).toBe(true)
  expect(text.classList.contains('w-52')).toBe(true)
  expect(text.textContent).toContain('Quarterly report')
})
