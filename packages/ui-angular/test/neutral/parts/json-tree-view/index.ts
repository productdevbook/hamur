import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  TemplateRef,
  createComponent,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import type { ComponentRef, WritableSignal } from '@angular/core'
import {
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewRoot,
  JsonTreeViewValue,
  formatJsonTreeViewPath,
  getJsonTreeViewContainerIds,
  getJsonTreeViewCopyText,
} from '../../../../src/json-tree-view'
import { toNodes } from '../../adapter'
import { PartInst, reconcile } from '../../renderer'
import type { ANode, Env, Inst, PartDef } from '../../renderer'

type PartNode = ANode & { t: 'part' }
type RowTemplate = (node: any) => unknown

/** The Root's children function, read by the Groups under it. */
const templates = new WeakMap<object, WritableSignal<RowTemplate | undefined>>()

function templateOf(node: PartNode): RowTemplate | undefined {
  const children = node.props.children
  return typeof children === 'function' ? children : undefined
}

function rowsOf(template: RowTemplate, nodes: readonly { id: string }[]) {
  return nodes.map((node) => ({
    t: 'frag',
    children: toNodes([template(node)]),
    key: node.id,
  })) as ANode[]
}

@Directive({ selector: '[testJsonTreeViewNodes]' })
class TestJsonTreeViewNodes {
  readonly fn = input<RowTemplate | undefined>(undefined, { alias: 'testJsonTreeViewNodes' })
  readonly node = input<unknown>(undefined)

  constructor() {
    const bridge = inject(RowBridge)
    const anchor = inject<ElementRef<Comment>>(ElementRef).nativeElement
    const injector = inject(Injector)
    let insts: Inst[] = []
    effect(() => {
      const fn = this.fn()
      const node = this.node()
      untracked(() => {
        const parent = anchor.parentNode
        if (!parent || !bridge.env) {
          return
        }
        insts = reconcile(
          parent,
          insts,
          toNodes([fn?.(node)]),
          { ...bridge.env, parentInjector: injector },
          anchor,
        )
        queueMicrotask(() => bridge.env?.flush())
      })
    })
    inject(DestroyRef).onDestroy(() => {
      for (const inst of insts) {
        inst.destroy()
      }
      insts = []
    })
  }
}

/** The row template of a virtualized Root: the Root's window renders it for each visible row. */
@Component({
  selector: 'base-ui-test-json-tree-view-rows',
  imports: [TestJsonTreeViewNodes],
  template: `<ng-template let-node
    ><ng-container [testJsonTreeViewNodes]="row()" [node]="node"
  /></ng-template>`,
})
class RowBridge {
  env: Env | undefined
  readonly row = signal<RowTemplate | undefined>(undefined)
  readonly template = viewChild.required(TemplateRef)
}

/** `JsonTreeView.Root` with a function child: the child renders each top-level node. */
class JsonTreeViewRootInst extends PartInst {
  private template: WritableSignal<RowTemplate | undefined>
  private rendering = false
  private bridge: ComponentRef<RowBridge> | undefined

  constructor(node: PartNode, env: Env) {
    super(node, env)
    this.template = signal(templateOf(node))
  }

  protected override renderChildren(next: ANode[], injector = this.env.parentInjector) {
    if (this.rendering || this.template()) {
      return
    }
    super.renderChildren(next, injector)
  }

  override init() {
    super.init()
    const injector = this.componentRef!.injector
    const root = injector.get(JsonTreeViewRoot)
    templates.set(root, this.template)
    if (this.template()) {
      root.customRows.set(true)
    }
    this.bridge = createComponent(RowBridge, {
      environmentInjector: this.env.injector,
      elementInjector: injector,
    })
    this.bridge.instance.env = this.env
    this.env.app.attachView(this.bridge.hostView)
    this.bridge.changeDetectorRef.detectChanges()
    const bridge = this.bridge
    effect(
      () => {
        const template = this.template()
        const virtualized = root.virtualized()
        untracked(() => {
          bridge.instance.row.set(template)
          bridge.changeDetectorRef.detectChanges()
          root.template.set(template && virtualized ? (bridge.instance.template() as any) : null)
        })
      },
      { injector },
    )
    effect(
      () => {
        const template = this.template()
        const nodes = root.virtualized() ? [] : root.shownRoots()
        untracked(() => {
          if (!template) {
            return
          }
          this.rendering = true
          try {
            super.renderChildren(rowsOf(template, nodes), injector)
          } finally {
            this.rendering = false
          }
        })
      },
      { injector },
    )
  }

  override patch(next: ANode) {
    this.template.set(templateOf(next as PartNode))
    super.patch(next)
  }

  override destroy() {
    this.bridge?.destroy()
    super.destroy()
  }
}

/** `JsonTreeView.Group`: renders the members of its item with the Root's children function. */
class JsonTreeViewGroupInst extends PartInst {
  private rendering = false

  protected override renderChildren(next: ANode[], injector = this.env.parentInjector) {
    if (!this.rendering) {
      return
    }
    super.renderChildren(next, injector)
  }

  override init() {
    super.init()
    const injector = this.componentRef!.injector
    const group = injector.get(JsonTreeViewGroup)
    const root = injector.get(JsonTreeViewRoot)
    effect(
      () => {
        const template = templates.get(root)?.()
        const members = group.members()
        untracked(() => {
          if (template) {
            this.rendering = true
            try {
              super.renderChildren(rowsOf(template, members), injector)
            } finally {
              this.rendering = false
            }
          }
        })
      },
      { injector },
    )
  }
}

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const JsonTreeView = {
  Root: {
    ...part(JsonTreeViewRoot, 'div', {
      onExpandedChange: ['expandedChange', (event) => [event.value, event.details]],
      onItemCopy: ['itemCopy', (details) => [details]],
      onHighlightChange: ['highlightChange', (node) => [node]],
      onMatchCountChange: ['matchCountChange', (count) => [count]],
      onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
    }),
    inst: JsonTreeViewRootInst,
  } satisfies PartDef,
  Item: part(JsonTreeViewItem, 'div'),
  ItemContent: part(JsonTreeViewItemContent, 'div'),
  ItemToggle: part(JsonTreeViewItemToggle, 'span'),
  Key: part(JsonTreeViewKey, 'bdi'),
  Value: part(JsonTreeViewValue, 'bdi'),
  Count: part(JsonTreeViewCount, 'span'),
  Group: { ...part(JsonTreeViewGroup, 'div'), inst: JsonTreeViewGroupInst } satisfies PartDef,
}

export { formatJsonTreeViewPath, getJsonTreeViewContainerIds, getJsonTreeViewCopyText }
