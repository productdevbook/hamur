import { afterEach, expect, it } from 'vitest'
import {
  InlineCompletion,
  InlineCompletionInput,
  InlineCompletionGhost,
  InlineCompletionAccept,
} from '../../react/inline-completion.tsx'
import { cleanup, render } from './render.tsx'

afterEach(cleanup)

it('keeps the ghost out of the accessibility tree and hides an idle accept action', async () => {
  const root = await render(
    <InlineCompletion>
      <InlineCompletionInput aria-label="Reply" />
      <InlineCompletionGhost />
      <InlineCompletionAccept>Accept</InlineCompletionAccept>
    </InlineCompletion>,
  )
  expect(root.querySelector('textarea')?.dataset.slot).toBe('inline-completion-input')
  expect(
    root.querySelector('[data-slot="inline-completion-ghost"]')?.getAttribute('aria-hidden'),
  ).toBe('true')
  expect(root.querySelector('button')?.hidden).toBe(true)
})
