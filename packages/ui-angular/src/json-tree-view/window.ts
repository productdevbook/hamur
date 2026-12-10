import {
  Component,
  Directive,
  EmbeddedViewRef,
  Injector,
  ViewContainerRef,
  effect,
  inject,
  input,
  untracked,
  DestroyRef,
} from '@angular/core'
import { VirtualizerItem } from '../virtualizer'
import { VIRTUALIZER_ITEM } from '../internals/virtualizerHost'
import { injectJsonTreeViewRootContext } from './jsonTreeViewParts'
import type { JsonTreeViewTemplateContext } from './views'

@Directive({ selector: '[hamurJsonTreeViewWindowRow]' })
export class JsonTreeViewWindowRow {
  readonly row = input.required<{ value: unknown }>({ alias: 'hamurJsonTreeViewWindowRow' })

  constructor() {
    const root = injectJsonTreeViewRootContext()
    const container = inject(ViewContainerRef)
    const channel = inject(VIRTUALIZER_ITEM)
    const injector = Injector.create({
      providers: [{ provide: VIRTUALIZER_ITEM, useValue: channel }],
    })
    let view: EmbeddedViewRef<JsonTreeViewTemplateContext> | null = null

    effect(() => {
      root.revision()
      const template = root.template()
      const node = root.nodeOf(this.row())
      untracked(() => {
        if (!template || !node) {
          view?.destroy()
          view = null
          return
        }
        if (view && view.context.$implicit === node) {
          return
        }
        if (view) {
          view.context.$implicit = node
          view.context.node = node
          view.detectChanges()
          return
        }
        view = container.createEmbeddedView(template, { $implicit: node, node }, { injector })
      })
    })
    inject(DestroyRef).onDestroy(() => view?.destroy())
  }
}

/**
 * The windowed rows of a `virtualized` Root: a Virtualizer over the Root's visible rows, rendering
 * the row template for each. The Root creates it; it scrolls the Root's nearest scrollable
 * ancestor.
 */
@Component({
  selector: 'base-ui-json-tree-view-window',
  imports: [VirtualizerItem, JsonTreeViewWindowRow],
  template: `<ng-template hamurVirtualizerItem let-row
    ><ng-container [hamurJsonTreeViewWindowRow]="row"
  /></ng-template>`,
})
export class JsonTreeViewWindow {}
