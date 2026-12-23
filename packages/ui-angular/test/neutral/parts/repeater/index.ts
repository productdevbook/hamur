import { effect, untracked } from '@angular/core'
import {
  RepeaterAdd,
  RepeaterHandle,
  RepeaterItem,
  RepeaterList,
  RepeaterMoveButton,
  RepeaterRemove,
  RepeaterRoot,
  RepeaterUndo,
} from '../../../../src/repeater'
import { toNodes } from '../../adapter'
import { PartInst } from '../../renderer'
import type { ANode, Env, PartDef } from '../../renderer'

type PartNode = ANode & { t: 'part' }
type RowTemplate = (item: unknown, row: unknown) => unknown

/** `Repeater.List` with a function child: the child renders each of the List's `rows()`. */
class RepeaterListInst extends PartInst {
  private template: RowTemplate | undefined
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

  private renderRows(rows: readonly { item: unknown }[]) {
    this.fromTemplate = true
    try {
      super.renderChildren(
        toNodes([rows.map((row) => this.template!(row.item, row))]),
        this.componentRef!.injector,
      )
    } finally {
      this.fromTemplate = false
    }
  }

  private list() {
    return this.componentRef!.injector.get(RepeaterList)
  }

  override init() {
    super.init()
    if (this.template) {
      effect(
        () => {
          const rows = this.list().rows()
          untracked(() => this.renderRows(rows))
        },
        { injector: this.componentRef!.injector },
      )
    }
  }

  override patch(next: ANode) {
    this.template = templateOf(next as PartNode)
    super.patch(next)
    if (this.template) {
      this.renderRows(untracked(this.list().rows))
    }
  }
}

function templateOf(node: PartNode): RowTemplate | undefined {
  const children = node.props.children
  return typeof children === 'function' ? children : undefined
}

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Repeater = {
  Root: part(RepeaterRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  }),
  List: { ...part(RepeaterList, 'ul'), inst: RepeaterListInst } satisfies PartDef,
  Item: part(RepeaterItem, 'li'),
  Add: part(RepeaterAdd, 'button'),
  Remove: part(RepeaterRemove, 'button'),
  Handle: part(RepeaterHandle, 'button'),
  MoveButton: part(RepeaterMoveButton, 'button'),
  Undo: part(RepeaterUndo, 'button'),
}
