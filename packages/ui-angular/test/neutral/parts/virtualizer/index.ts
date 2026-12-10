import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  TemplateRef,
  computed,
  createComponent,
  effect,
  inject,
  input,
  signal,
  untracked,
  viewChild,
} from '@angular/core'
import type { ComponentRef } from '@angular/core'
import {
  Virtualizer as VirtualizerDirective,
  VirtualizerGroupHeader,
  VirtualizerItem,
} from '../../../../src/virtualizer'
import { converter, toNodes } from '../../adapter'
import { PartInst, reconcile } from '../../renderer'
import type { ANode, Env, Inst, PartDef } from '../../renderer'

type Template = ((...args: any[]) => unknown) | undefined

@Directive({ selector: '[testVirtualizerNodes]' })
class TestVirtualizerNodes {
  readonly fn = input<Template>(undefined, { alias: 'testVirtualizerNodes' })
  readonly args = input<unknown[]>([])

  constructor() {
    const bridge = inject(VirtualizerTemplates)
    const anchor = inject<ElementRef<Comment>>(ElementRef).nativeElement
    const injector = inject(Injector)
    let insts: Inst[] = []
    effect(() => {
      const fn = this.fn()
      const args = this.args()
      untracked(() => {
        const parent = anchor.parentNode
        if (!parent || !bridge.env) {
          return
        }
        insts = reconcile(
          parent,
          insts,
          toNodes([converter.node(fn?.(...args))]),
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

@Component({
  selector: 'base-ui-test-virtualizer-templates',
  imports: [VirtualizerItem, VirtualizerGroupHeader, TestVirtualizerNodes],
  template: `<ng-template hamurVirtualizerItem let-item let-index="index" let-props="props"
      ><ng-container [testVirtualizerNodes]="row()" [args]="[item, index, props]"
    /></ng-template>
    <ng-template #tail
      ><ng-container [testVirtualizerNodes]="trailing()" [args]="[]"
    /></ng-template>
    @if (hasHeader()) {
      <ng-template
        hamurVirtualizerGroupHeader
        let-group
        let-groupIndex="groupIndex"
        let-props="props"
        ><ng-container [testVirtualizerNodes]="header()" [args]="[group, groupIndex, props]"
      /></ng-template>
    }`,
})
class VirtualizerTemplates {
  env: Env | undefined
  readonly row = signal<Template>(undefined)
  readonly header = signal<Template>(undefined)
  readonly trailing = signal<Template>(undefined)
  readonly tail = viewChild.required('tail', { read: TemplateRef })
  readonly hasHeader = computed(() => this.header() != null)
}

const OWN_PROPS = ['children', 'renderGroupHeader', 'actionsRef', 'trailing']

function withoutOwnProps(
  node: ANode & { t: 'part' },
  tail?: TemplateRef<unknown>,
): ANode & { t: 'part' } {
  const props = { ...node.props }
  for (const name of OWN_PROPS) {
    delete props[name]
  }
  if (node.props.trailing != null && tail) props.trailing = tail
  else delete props.trailing
  return { ...node, props, tag: node.props.layout === 'table' ? 'tbody' : node.tag }
}

function setRef(ref: any, value: unknown) {
  if (typeof ref === 'function') {
    ref(value)
  } else if (ref && typeof ref === 'object') {
    ref.current = value
  }
}

class VirtualizerInst extends PartInst {
  private bridge: ComponentRef<VirtualizerTemplates> | undefined
  private actionsRef: unknown
  private readonly original: ANode & { t: 'part' }

  constructor(node: ANode & { t: 'part' }, env: Env) {
    super(withoutOwnProps(node), env)
    this.original = node
    this.node = node
  }

  override init() {
    this.node = withoutOwnProps(this.original)
    super.init()
    this.node = this.original
    this.bridge = createComponent(VirtualizerTemplates, {
      environmentInjector: this.env.injector,
      elementInjector: this.componentRef!.injector,
    })
    this.bridge.instance.env = this.env
    this.apply(this.original)
    this.env.app.attachView(this.bridge.hostView)
    this.bridge.changeDetectorRef.detectChanges()
    this.node = withoutOwnProps(this.original, this.bridge.instance.tail())
    super.patch(this.node)
    this.node = this.original
  }

  override patch(next: ANode) {
    const node = next as ANode & { t: 'part' }
    super.patch(withoutOwnProps(node, this.bridge?.instance.tail()))
    this.node = node
    this.apply(node)
    this.bridge?.changeDetectorRef.detectChanges()
  }

  private apply(node: ANode & { t: 'part' }) {
    const bridge = this.bridge!.instance
    bridge.row.set(node.props.children)
    bridge.header.set(node.props.renderGroupHeader)
    const trailing = node.props.trailing
    bridge.trailing.set(trailing == null ? undefined : () => trailing)
    const ref = node.props.actionsRef
    if (ref !== this.actionsRef) {
      setRef(this.actionsRef, null)
      this.actionsRef = ref
      setRef(ref, this.componentRef!.injector.get(VirtualizerDirective))
    }
  }

  override destroy() {
    setRef(this.actionsRef, null)
    this.bridge?.destroy()
    super.destroy()
  }
}

export const Virtualizer = {
  kind: 'part',
  directive: VirtualizerDirective,
  tag: 'div',
  inst: VirtualizerInst,
  outputs: {
    onEndReached: ['endReached', () => []],
    onStartReached: ['startReached', () => []],
    onRangeChange: ['rangeChange', (range) => [range]],
  },
} satisfies PartDef
