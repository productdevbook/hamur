import { effect, untracked } from '@angular/core'
import {
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
  SortableListRoot,
} from '../../../../src/sortable-list'
import { toNodes } from '../../adapter'
import { PartInst } from '../../renderer'
import type { ANode, Env, PartDef } from '../../renderer'

type PartNode = ANode & { t: 'part' }
type ItemTemplate = (item: unknown, index: number) => unknown

/** `SortableList.List` with a function child: the child renders each item of the List's `items()`. */
class SortableListListInst extends PartInst {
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
    return this.componentRef!.injector.get(SortableListList)
  }

  override init() {
    super.init()
    if (this.template) {
      effect(
        () => {
          const items = this.list().items()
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
      this.renderItems(untracked(this.list().items))
    }
  }
}

function templateOf(node: PartNode): ItemTemplate | undefined {
  const children = node.props.children
  return typeof children === 'function' ? children : undefined
}

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const SortableList = {
  Root: part(SortableListRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  }),
  List: { ...part(SortableListList, 'ol'), inst: SortableListListInst } satisfies PartDef,
  Item: part(SortableListItem, 'li'),
  Handle: part(SortableListHandle, 'button'),
  MoveButton: part(SortableListMoveButton, 'button'),
}
