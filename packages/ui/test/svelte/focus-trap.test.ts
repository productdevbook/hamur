import { afterEach, describe, it } from 'vitest'
import { focusTrapClassName } from '../../styles/focus-trap.ts'
import { FocusTrap } from '../../svelte/focus-trap'
import { expectActive, expectInactive, pressEscape } from '../focus-trap-fixture.ts'
import { interact, mount, unmountAll } from './mount.ts'
import { content, itRendersParts, slot } from './parts.ts'

afterEach(unmountAll)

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
    await mount(FocusTrap, {
      modal: false,
      children: content('<button type="button">Save</button>'),
    })
    const region = slot('focus-trap')!
    expectActive(region)
    await interact(() => pressEscape(region.querySelector('button')!))
    expectInactive(region)
  })
})
