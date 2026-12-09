import { effect, untracked } from '@angular/core'
import {
  TransferListAction,
  TransferListEmpty,
  TransferListFilter,
  TransferListItem,
  TransferListItemIndicator,
  TransferListItemText,
  TransferListLabel,
  TransferListList,
  TransferListRoot,
  TransferListSource,
  TransferListTarget,
} from '../../../../src/transfer-list'
import { toNodes } from '../../adapter'
import { PartInst } from '../../renderer'
import type { ANode, Env, PartDef } from '../../renderer'

type PartNode = ANode & { t: 'part' }
type ItemTemplate = (item: unknown, index: number) => unknown

/** `TransferList.List` with a function child: the child renders each item of the List's `shown()`. */
class TransferListListInst extends PartInst {
  private template: ItemTemplate | undefined
  private fromTemplate = false

  constructor(node: PartNode, env: Env) {
    super(node, env)
    this.template = templateOf(node)
  }

  protected override renderChildren(next: ANode[], injector = this.env.parentInjector) {
    if (this.template && !this.fromTemplate) {
      return
    }
    super.renderChildren(next, injector)
  }

  private renderItems(items: readonly unknown[]) {
    this.fromTemplate = true
    try {
      super.renderChildren(
        toNodes([items.map((item, index) => this.template!(item, index))]),
        this.componentRef!.injector,
      )
    } finally {
      this.fromTemplate = false
    }
  }

  private list() {
    return this.componentRef!.injector.get(TransferListList)
  }

  override init() {
    super.init()
    if (this.template) {
      effect(
        () => {
          const items = this.list().shown()
          untracked(() => this.renderItems(items))
        },
        { injector: this.componentRef!.injector },
      )
    }
  }

  override patch(next: ANode) {
    this.template = templateOf(next as PartNode)
    super.patch(next)
    if (this.template) {
      this.renderItems(untracked(this.list().shown))
    }
  }
}

function templateOf(node: PartNode): ItemTemplate | undefined {
  const children = node.props.children
  return typeof children === 'function' ? children : undefined
}

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

const valueChange: PartDef['outputs'][string] = [
  'valueChange',
  (event) => [event.value, event.details],
]

export const TransferList = {
  Root: part(TransferListRoot, 'div', { onValueChange: valueChange }),
  Source: part(TransferListSource, 'div'),
  Target: part(TransferListTarget, 'div'),
  Label: part(TransferListLabel, 'div'),
  Filter: part(TransferListFilter, 'input', { onValueChange: valueChange }),
  List: {
    ...part(TransferListList, 'div', {
      onSelectionChange: ['selectionChange', (event) => [event.value, event.details]],
      onHighlightChange: ['highlightChange', (value) => [value]],
      onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
    }),
    inst: TransferListListInst,
  } satisfies PartDef,
  Item: part(TransferListItem, 'div'),
  ItemText: part(TransferListItemText, 'div'),
  ItemIndicator: part(TransferListItemIndicator, 'span'),
  Empty: part(TransferListEmpty, 'div'),
  Action: part(TransferListAction, 'button'),
}
