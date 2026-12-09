import { afterEach, describe, it } from 'vitest'
import { FocusTrap } from '../../solid/focus-trap.tsx'
import { focusTrapClassName } from '../../styles/focus-trap.ts'
import { expectActive, expectInactive, pressEscape } from '../focus-trap-fixture.ts'
import { itRendersParts, slot } from './parts.tsx'
import { cleanup, interact, render } from './render.tsx'

afterEach(cleanup)

describe('FocusTrap', () => {
  itRendersParts([
    {
      name: 'FocusTrap',
      Component: FocusTrap,
      props: { modal: false },
      slot: 'focus-trap',
      tag: 'div',
      className: focusTrapClassName,
    },
  ])

  it('renders the Base UI focus trap, which Escape deactivates', async () => {
    await render(() => (
      <FocusTrap modal={false}>
        <button type="button">Save</button>
      </FocusTrap>
    ))
    const region = slot('focus-trap')!
    expectActive(region)
    await interact(() => pressEscape(region.querySelector('button')!))
    expectInactive(region)
  })
})
