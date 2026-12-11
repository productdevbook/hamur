import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  TemplateRef,
  ViewContainerRef,
  computed,
  effect,
  inject,
  untracked,
  viewChild,
} from '@angular/core'
import type { JsonTreeViewNode } from '@hamur/ui-core'
import { treeGroupPrimitive } from '@hamur/ui-dom/tree'
import { useHostPresence } from '../internals/presence'
import { providePrimitive } from '../internals/primitive'
import { TreeGroup } from '../tree/TreeGroup'
import { TREE_GROUP, TREE_ITEM, injectTreeItemContext, provideTreeGroup } from '../tree/treeParts'
import { injectJsonTreeViewRootContext } from './jsonTreeViewParts'
import { NodeViews, sameNodes } from './views'
import type { JsonTreeViewTemplateContext } from './views'

/**
 * The row of a node: place it inside `hamurJsonTreeViewRoot` and write the item in it with
 * `let-node`. The Root renders it for each top-level node, and each `hamurJsonTreeViewGroup` for
 * its members.
 */
@Directive({
  selector: 'ng-template[hamurJsonTreeViewItemTemplate]',
  exportAs: 'hamurJsonTreeViewItemTemplate',
})
export class JsonTreeViewItemTemplate {
  static ngTemplateContextGuard(
    _directive: JsonTreeViewItemTemplate,
    _context: unknown,
  ): _context is JsonTreeViewTemplateContext {
    return true
  }

  constructor() {
    const root = injectJsonTreeViewRootContext()
    const template = inject<TemplateRef<JsonTreeViewTemplateContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    root.template.set(template)
    root.templateAnchor.set(container.element.nativeElement as Node)
    root.templateContainer.set(container)
    inject(DestroyRef).onDestroy(() => {
      if (untracked(root.template) === template) {
        root.template.set(null)
        root.templateAnchor.set(null)
        root.templateContainer.set(null)
      }
    })
  }
}

/**
 * The members of an item's node, each rendered by the row template, shown while it is open.
 * Renders nothing in a `virtualized` tree, whose rows are flat. Apply it to a `div` in the item,
 * after its content.
 */
@Component({
  selector: '[hamurJsonTreeViewGroup]',
  exportAs: 'hamurJsonTreeViewGroup',
  providers: [providePrimitive(treeGroupPrimitive), provideTreeGroup],
  template: '<ng-template #rows />',
})
export class JsonTreeViewGroup extends TreeGroup {
  /** The members the group renders. */
  readonly members: ReturnType<typeof computed<JsonTreeViewNode[]>>
  private readonly rows = viewChild('rows', { read: ViewContainerRef })

  constructor() {
    super()
    const root = injectJsonTreeViewRootContext()
    const item = injectTreeItemContext() as ReturnType<typeof injectTreeItemContext> & {
      node: () => JsonTreeViewNode | undefined
    }
    const group = inject(TREE_GROUP)
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
    const rows = this.rows
    const views = new NodeViews(() => rows() ?? null)
    useHostPresence(host, () => !root.isVirtualized(), 'JsonTreeViewGroup')

    /** The members to render: none while closed (unless kept), flat or filtered out. */
    this.members = computed<JsonTreeViewNode[]>(
      () => {
        root.revision()
        const node = item.node()
        if (!node || root.isVirtualized()) return []
        const state = this.state() as { open: boolean; transitionStatus: string }
        const shown =
          state.open ||
          state.transitionStatus === 'ending' ||
          this.keepMounted() ||
          this.hiddenUntilFound()
        return shown ? untracked(() => root.getMembers(node)) : []
      },
      { equal: sameNodes },
    )

    effect(() => {
      const template = root.template()
      const members = this.members()
      rows()
      untracked(() =>
        views.sync(template, members, [
          { provide: TREE_ITEM, useValue: item },
          { provide: TREE_GROUP, useValue: group },
        ]),
      )
    })
    inject(DestroyRef).onDestroy(() => views.clear())
  }
}
