import { afterEach, describe } from 'vitest'
import { Kbd, KbdGroup } from '../../angular/kbd/kbd.ts'
import { kbdClassName, kbdGroupClassName } from '../../styles/kbd.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('Kbd', () => {
  itRendersParts([
    {
      name: 'Kbd',
      imports: [Kbd],
      template: `<kbd uiKbd class="mt-7">K</kbd>`,
      slot: 'kbd',
      tag: 'kbd',
      className: kbdClassName,
    },
    // shadcn renders the group as a <kbd> too.
    {
      name: 'KbdGroup',
      imports: [KbdGroup],
      template: `<kbd uiKbdGroup class="mt-7"></kbd>`,
      slot: 'kbd-group',
      tag: 'kbd',
      className: kbdGroupClassName,
    },
  ])
})
