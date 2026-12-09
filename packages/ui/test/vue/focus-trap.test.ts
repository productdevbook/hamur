import { h, nextTick } from 'vue'
import { afterEach, describe, it } from 'vitest'
import { focusTrapClassName } from '../../styles/focus-trap.ts'
import { FocusTrap } from '../../vue/focus-trap'
import { expectActive, expectInactive, pressEscape } from '../focus-trap-fixture.ts'
import { unmountAll } from './mount.ts'
import { itRendersParts, render, slot } from './parts.ts'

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
    await render(() =>
      h(FocusTrap, { modal: false }, () => h('button', { type: 'button' }, 'Save')),
    )
    const region = slot('focus-trap')!
    expectActive(region)
    pressEscape(region.querySelector('button')!)
    await nextTick()
    expectInactive(region)
  })
})
