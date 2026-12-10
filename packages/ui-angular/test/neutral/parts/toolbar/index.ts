import {
  ToolbarButton,
  ToolbarGroup,
  ToolbarInput,
  ToolbarLink,
  ToolbarRoot,
  ToolbarSeparator,
} from '../../../../src/toolbar'
import type { PartDef } from '../../renderer'

export const Toolbar = {
  Root: { kind: 'part', directive: ToolbarRoot, tag: 'div', outputs: {} } satisfies PartDef,
  Group: { kind: 'part', directive: ToolbarGroup, tag: 'div', outputs: {} } satisfies PartDef,
  Button: { kind: 'part', directive: ToolbarButton, tag: 'button', outputs: {} } satisfies PartDef,
  Link: { kind: 'part', directive: ToolbarLink, tag: 'a', outputs: {} } satisfies PartDef,
  Input: { kind: 'part', directive: ToolbarInput, tag: 'input', outputs: {} } satisfies PartDef,
  Separator: {
    kind: 'part',
    directive: ToolbarSeparator,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
