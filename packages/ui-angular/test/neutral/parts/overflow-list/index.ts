import { Directive, effect, inject, untracked } from '@angular/core'
import {
  OverflowListIndicator,
  OverflowListItem,
  OverflowListRoot,
} from '../../../../src/overflow-list'
import { toNodes } from '../../adapter'
import { PartInst } from '../../renderer'
import type { ANode, Env, PartDef } from '../../renderer'

type PartNode = ANode & { t: 'part' }
type StateTemplate = (state: unknown) => unknown

/** `OverflowList.Indicator` with a function child: the child renders from the Indicator's `state()`. */
class OverflowListIndicatorInst extends PartInst {
  private template: StateTemplate | undefined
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

  private renderState(state: unknown) {
    this.fromTemplate = true
    try {
      super.renderChildren(toNodes([this.template!(state)]), this.componentRef!.injector)
    } finally {
      this.fromTemplate = false
    }
  }

  private indicator() {
    return this.componentRef!.injector.get(OverflowListIndicator)
  }

  override init() {
    super.init()
    if (this.template) {
      effect(
        () => {
          const state = this.indicator().state()
          untracked(() => this.renderState(state))
        },
        { injector: this.componentRef!.injector },
      )
    }
  }

  override patch(next: ANode) {
    this.template = templateOf(next as PartNode)
    super.patch(next)
    if (this.template) {
      this.renderState(untracked(this.indicator().state))
    }
  }
}

function templateOf(node: PartNode): StateTemplate | undefined {
  const children = node.props.children
  return typeof children === 'function' ? children : undefined
}

/** Stands for the app's `@for (entry of root.hiddenItems(); ...)`: the entries a function child renders. */
@Directive({ selector: '[hamurUiTestOverflowListHiddenItems]' })
class HiddenItemsEntries {
  readonly entries = inject(OverflowListRoot).hiddenItems
}

export const OverflowList = {
  Root: {
    kind: 'part',
    directive: OverflowListRoot,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Item: { kind: 'part', directive: OverflowListItem, tag: 'div', outputs: {} } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: OverflowListIndicator,
    tag: 'div',
    outputs: {},
    inst: OverflowListIndicatorInst,
  } satisfies PartDef,
  HiddenItems: {
    kind: 'part',
    directive: HiddenItemsEntries,
    tag: 'div',
    outputs: {},
    noElement: true,
    childArgs: (instance: HiddenItemsEntries) => instance.entries(),
    renderChild: (fn, entries) => toNodes([(entries as unknown[]).map((entry) => fn(entry))]),
  } satisfies PartDef,
}
