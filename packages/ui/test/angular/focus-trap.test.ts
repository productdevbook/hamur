import { afterEach, describe, it } from 'vitest'
import { FocusTrap } from '../../angular/focus-trap/focus-trap.ts'
import { focusTrapClassName } from '../../styles/focus-trap.ts'
import { expectActive, expectInactive, pressEscape } from '../focus-trap-fixture.ts'
import { itRendersParts, renderTemplate, slot } from './parts.ts'
import { flush, unmountAll } from './render.ts'

afterEach(unmountAll)

describe('FocusTrap', () => {
  itRendersParts([
    {
      name: 'FocusTrap',
      imports: [FocusTrap],
      template: `<div uiFocusTrap [modal]="false" class="mt-7"></div>`,
      slot: 'focus-trap',
      tag: 'div',
      className: focusTrapClassName,
    },
  ])

  it('renders the Base UI focus trap, which Escape deactivates', async () => {
    await renderTemplate(
      [FocusTrap],
      `<div uiFocusTrap [modal]="false"><button type="button">Save</button></div>`,
    )
    const region = slot('focus-trap')!
    expectActive(region)
    pressEscape(region.querySelector('button')!)
    await flush()
    expectInactive(region)
  })
})
