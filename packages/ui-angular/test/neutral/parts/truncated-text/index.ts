import {
  TruncatedTextArrow,
  TruncatedTextPopup,
  TruncatedTextPortal,
  TruncatedTextPositioner,
  TruncatedTextRoot,
  TruncatedTextText,
} from '../../../../src/truncated-text'
import { PartInst } from '../../renderer'
import type { ANode, Env, PartDef } from '../../renderer'
import { popoverBasedPortal } from '../popover/based'

const openChange: PartDef['outputs'] = {
  onOpenChange: ['openChange', (event) => [event.open, event.details]],
  onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
  onTruncatedChange: ['truncatedChange', (event) => [event.value, event.details]],
}

type PartNode = ANode & { t: 'part' }

const withoutString = (node: PartNode): PartNode =>
  typeof node.props.text === 'string' && node.children.every((child) => child.t === 'text')
    ? { ...node, children: [] }
    : node

/** A Text given `text` is an empty element in a template, where the other adapters take the string child too. */
class TextInst extends PartInst {
  constructor(node: PartNode, env: Env) {
    super(withoutString(node), env)
  }

  override patch(next: ANode) {
    super.patch(withoutString(next as PartNode))
  }
}

export const TruncatedText = {
  Root: {
    kind: 'part',
    directive: TruncatedTextRoot,
    tag: 'div',
    outputs: openChange,
    noElement: true,
  } satisfies PartDef,
  Text: {
    kind: 'part',
    directive: TruncatedTextText,
    tag: 'span',
    outputs: {},
    inst: TextInst,
  } satisfies PartDef,
  Portal: popoverBasedPortal(TruncatedTextPortal, 'hamurTruncatedTextPortal', 'TruncatedText'),
  Positioner: {
    kind: 'part',
    directive: TruncatedTextPositioner,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Popup: {
    kind: 'part',
    directive: TruncatedTextPopup,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Arrow: {
    kind: 'part',
    directive: TruncatedTextArrow,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
