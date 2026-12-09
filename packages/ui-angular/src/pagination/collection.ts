import {
  Directive,
  Injector,
  TemplateRef,
  ViewContainerRef,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { EmbeddedViewRef, WritableSignal } from '@angular/core'
import type { PaginationEntry } from '@hamur/ui-core'
import { PAGINATION_ENTRY, injectPaginationModel } from './paginationParts'

/** The context of `<ng-template hamurPaginationCollection let-entry let-index="index">`. */
export interface PaginationCollectionContext {
  $implicit: PaginationEntry
  index: number
}

/**
 * Renders its template once per entry of the page range: a page (`{ type: 'page', value, key }`)
 * or an ellipsis (`{ type: 'ellipsis', position, key }`). Entries are keyed, so a pressed item
 * keeps its element and focus when the range moves. Apply it to an `ng-template`.
 */
@Directive({
  selector: 'ng-template[hamurPaginationCollection]',
  exportAs: 'hamurPaginationCollection',
})
export class PaginationCollection {
  static ngTemplateContextGuard(
    _directive: PaginationCollection,
    _context: unknown,
  ): _context is PaginationCollectionContext {
    return true
  }

  constructor() {
    const template = inject<TemplateRef<PaginationCollectionContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    const injector = inject(Injector)
    const model = injectPaginationModel()
    let views = new Map<
      string,
      { view: EmbeddedViewRef<PaginationCollectionContext>; entry: WritableSignal<PaginationEntry> }
    >()
    effect(() => {
      const entries = model().entries
      untracked(() => {
        const previous = views
        views = new Map()
        entries.forEach((entry, index) => {
          let rendered = previous.get(entry.key)
          previous.delete(entry.key)
          if (rendered) {
            rendered.entry.set(entry)
            rendered.view.context.$implicit = entry
            rendered.view.context.index = index
          } else {
            const current = signal(entry)
            rendered = {
              entry: current,
              view: container.createEmbeddedView(
                template,
                { $implicit: entry, index },
                {
                  injector: Injector.create({
                    providers: [{ provide: PAGINATION_ENTRY, useValue: current.asReadonly() }],
                    parent: injector,
                  }),
                },
              ),
            }
          }
          views.set(entry.key, rendered)
        })
        for (const unused of previous.values()) {
          unused.view.destroy()
        }
        let position = 0
        for (const { view } of views.values()) {
          if (container.indexOf(view) !== position) {
            container.move(view, position)
          }
          view.detectChanges()
          position += 1
        }
      })
    })
  }
}
