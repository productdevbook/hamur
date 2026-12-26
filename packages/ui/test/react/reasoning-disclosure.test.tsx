import { afterEach, expect, it } from 'vitest'
import {
  ReasoningDisclosure,
  ReasoningDisclosureTrigger,
  ReasoningDisclosurePanel,
  ReasoningDisclosureViewport,
} from '../../react/reasoning-disclosure.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

it('reveals the scrolling viewport from the trigger', async () => {
  const root = await render(
    <ReasoningDisclosure status="done" defaultOpen={false}>
      <ReasoningDisclosureTrigger>Details</ReasoningDisclosureTrigger>
      <ReasoningDisclosurePanel>
        <ReasoningDisclosureViewport>Steps</ReasoningDisclosureViewport>
      </ReasoningDisclosurePanel>
    </ReasoningDisclosure>,
  )
  const button = root.querySelector('button')!
  expect(button.getAttribute('aria-expanded')).toBe('false')
  await interact(() => button.click())
  expect(button.getAttribute('aria-expanded')).toBe('true')
  expect(
    root
      .querySelector('[data-slot="reasoning-disclosure-viewport"]')
      ?.classList.contains('overflow-y-auto'),
  ).toBe(true)
})
