import { Menubar as MenubarDirective } from '../../../../src/menubar'
import type { PartDef } from '../../renderer'

export const Menubar = {
  kind: 'part',
  directive: MenubarDirective,
  tag: 'div',
  outputs: {},
} satisfies PartDef
