import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  createComponent,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core'
import type { ComponentRef } from '@angular/core'
import {
  MarqueeContent,
  MarqueeContentElement,
  MarqueePlayControl,
  MarqueeRoot,
  MarqueeViewport,
} from '../../../../src/marquee'
import type { MarqueeContentProps } from '../../../../src/marquee'
import { PartInst, reconcile } from '../../renderer'
import type { ANode, Env, Inst, PartDef } from '../../renderer'

type PartNode = ANode & { t: 'part' }

const ContentElement = {
  kind: 'part',
  directive: MarqueeContentElement,
  tag: 'div',
  outputs: {},
} satisfies PartDef

@Directive({ selector: '[testMarqueeContentNodes]' })
class TestMarqueeContentNodes {
  readonly props = input<MarqueeContentProps | undefined>(undefined, {
    alias: 'testMarqueeContentNodes',
  })

  constructor() {
    const bridge = inject(MarqueeContentBridge)
    const anchor = inject<ElementRef<Comment>>(ElementRef).nativeElement
    const injector = inject(Injector)
    let insts: Inst[] = []
    effect(() => {
      const node = bridge.node()
      const props = this.props()
      untracked(() => {
        const parent = anchor.parentNode
        if (!parent || !bridge.env || !node || !props) {
          return
        }
        const { ref, ...rest } = node.props
        const element: PartNode = {
          t: 'part',
          def: ContentElement,
          tag: node.tag,
          props: {
            ...rest,
            ...(props.index === 0 && ref ? { ref } : {}),
            hamurMarqueeContentElement: props,
          },
          children: node.children,
          key: null,
        }
        insts = reconcile(
          parent,
          insts,
          [element],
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
  selector: 'base-ui-test-marquee-content',
  imports: [MarqueeContent, TestMarqueeContentNodes],
  host: { style: 'display: contents' },
  template: `<ng-template hamurMarqueeContent let-props="props"
    ><ng-container [testMarqueeContentNodes]="props"
  /></ng-template>`,
})
class MarqueeContentBridge {
  env: Env | undefined
  readonly node = signal<PartNode | undefined>(undefined)
}

class MarqueeContentInst extends PartInst {
  private bridge: ComponentRef<MarqueeContentBridge> | undefined

  constructor(node: PartNode, env: Env) {
    super({ ...node, tag: 'base-ui-test-marquee-content' }, env)
    this.node = node
  }

  override init() {
    this.bridge = createComponent(MarqueeContentBridge, {
      environmentInjector: this.env.injector,
      elementInjector: this.env.parentInjector,
      hostElement: this.element,
    })
    this.bridge.instance.env = this.env
    this.bridge.instance.node.set(this.node as PartNode)
    this.env.app.attachView(this.bridge.hostView)
    this.bridge.changeDetectorRef.detectChanges()
  }

  override patch(next: ANode) {
    this.node = next as PartNode
    this.bridge?.instance.node.set(next as PartNode)
  }

  override destroy() {
    this.bridge?.destroy()
    this.element.remove()
  }
}

export const Marquee = {
  Root: {
    kind: 'part',
    directive: MarqueeRoot,
    tag: 'div',
    outputs: {
      onPlayingChange: ['playingChange', (event) => [event.playing, event.details]],
      onLoopComplete: ['loopComplete', (count) => [count]],
      onComplete: ['complete', () => []],
    },
  } satisfies PartDef,
  PlayControl: {
    kind: 'part',
    directive: MarqueePlayControl,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: MarqueeViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Content: {
    kind: 'part',
    directive: MarqueeContent,
    tag: 'div',
    outputs: {},
    inst: MarqueeContentInst,
  } satisfies PartDef,
}
