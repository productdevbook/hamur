import { effect, untracked } from '@angular/core'
import { getVirtualizerValueKey } from '@hamur/ui-dom/virtualizer-host'
import {
  TreegridBody,
  TreegridCaption,
  TreegridCell,
  TreegridCheckboxIndicator,
  TreegridColumnHeader,
  TreegridEmpty,
  TreegridFooter,
  TreegridHeader,
  TreegridRoot,
  TreegridRow,
  TreegridRowCheckbox,
  TreegridRowHeader,
  TreegridRowToggle,
  TreegridSelectAllCheckbox,
  TreegridSortIndicator,
  TreegridSortTrigger,
} from '../../../../src/treegrid'
import { converter, toNodes } from '../../adapter'
import { PartInst } from '../../renderer'
import type { ANode, Env, PartDef } from '../../renderer'

type PartNode = ANode & { t: 'part' }
type RowTemplate = (row: unknown, index: number) => unknown

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

const templateOf = (node: PartNode) => {
  const { children } = node.props
  return typeof children === 'function' ? (children as RowTemplate) : undefined
}

/** `Body` with a function child renders it for each visible row, as a template's `@for` over `rows()` does; its other children follow. */
class TreegridBodyInst extends PartInst {
  private template: RowTemplate | undefined
  private others: ANode[] = []
  private fromRows = false

  constructor(node: PartNode, env: Env) {
    super(node, env)
    this.template = templateOf(node)
  }

  protected override renderChildren(next: ANode[], injector = this.env.parentInjector) {
    if (this.template && !this.fromRows) {
      this.others = next
      return
    }
    super.renderChildren(next, injector)
  }

  private renderRows(rows: readonly { value: unknown }[]) {
    const template = this.template!
    this.fromRows = true
    try {
      super.renderChildren(
        [
          ...rows.map((row, index): ANode => ({
            t: 'frag',
            key: getVirtualizerValueKey(row.value, index),
            children: toNodes([converter.node(template(row, index))]),
          })),
          ...this.others,
        ],
        this.componentRef!.injector,
      )
    } finally {
      this.fromRows = false
    }
  }

  private body() {
    return this.componentRef!.injector.get(TreegridBody)
  }

  override init() {
    super.init()
    if (this.template) {
      effect(
        () => {
          const rows = this.body().rows()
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
      this.renderRows(untracked(() => this.body().rows()))
    }
  }
}

export const Treegrid = {
  Root: part(TreegridRoot, 'table', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onExpandedChange: ['expandedChange', (event) => [event.value, event.details]],
    onSortChange: ['sortChange', (event) => [event.value, event.details]],
    onRowHighlighted: ['rowHighlighted', (event) => [event.value, event.details]],
    onLoadChildrenError: ['loadChildrenError', (event) => [event.item, event.error]],
  }),
  Caption: part(TreegridCaption, 'caption'),
  Header: part(TreegridHeader, 'thead'),
  Body: { ...part(TreegridBody, 'tbody'), inst: TreegridBodyInst } satisfies PartDef,
  Footer: part(TreegridFooter, 'tfoot'),
  Row: part(TreegridRow, 'tr'),
  ColumnHeader: part(TreegridColumnHeader, 'th'),
  RowHeader: part(TreegridRowHeader, 'th'),
  Cell: part(TreegridCell, 'td'),
  RowToggle: part(TreegridRowToggle, 'span'),
  SortTrigger: part(TreegridSortTrigger, 'button'),
  SortIndicator: part(TreegridSortIndicator, 'span'),
  RowCheckbox: part(TreegridRowCheckbox, 'span'),
  SelectAllCheckbox: part(TreegridSelectAllCheckbox, 'span'),
  CheckboxIndicator: part(TreegridCheckboxIndicator, 'span'),
  Empty: part(TreegridEmpty, 'tr'),
}
