import { afterEach, describe } from 'vitest'
import { Kbd, KbdGroup } from '../../solid/kbd.tsx'
import { kbdClassName, kbdGroupClassName } from '../../styles/kbd.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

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
