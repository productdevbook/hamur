import { afterEach, describe } from 'vitest'
import { kbdClassName, kbdGroupClassName } from '../../styles/kbd.ts'
import { Kbd, KbdGroup } from '../../svelte/kbd'
import { unmountAll } from './mount.ts'
import { itRendersParts } from './parts.ts'

afterEach(unmountAll)

describe('Kbd', () => {
  itRendersParts([
    { name: 'Kbd', Component: Kbd, slot: 'kbd', tag: 'kbd', className: kbdClassName },
    // shadcn renders the group as a <kbd> too.
    {
      name: 'KbdGroup',
      Component: KbdGroup,
      slot: 'kbd-group',
      tag: 'kbd',
      className: kbdGroupClassName,
    },
  ])
})
