import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  afterRenderEffect,
  computed,
  effect,
  inject,
  input,
  numberAttribute,
  untracked,
} from '@angular/core'
import type { EmbeddedViewRef, Signal } from '@angular/core'
import type { BreadcrumbEntry } from '@hamur/ui-core'
import {
  breadcrumbPrimitive,
  getBreadcrumbCollectionEntries,
  warnBreadcrumbCollapse,
} from '@hamur/ui-dom/breadcrumb'
import { derived, injectRoot } from '../internals/primitive'

export interface BreadcrumbCollectionOptions<Item> {
  items: () => readonly Item[]
  maxItems: () => number | undefined
  itemsBeforeCollapse: () => number
  itemsAfterCollapse: () => number
}

/**
 * The entries of `hamurBreadcrumbCollection`, with the Root's labels, and its development warning,
 * logged after a render so the server never logs it. Call from an injection context.
 */
export function injectBreadcrumbEntries<Item>(
  options: BreadcrumbCollectionOptions<Item>,
): Signal<BreadcrumbEntry<Item>[]> {
  const root = derived(
    injectRoot(breadcrumbPrimitive),
    (instance, tracker) => instance.view(tracker).options,
  )
  const collapse = () => ({
    maxItems: options.maxItems(),
    itemsBeforeCollapse: options.itemsBeforeCollapse(),
    itemsAfterCollapse: options.itemsAfterCollapse(),
  })
  afterRenderEffect(() => {
    const next = collapse()
    untracked(() => warnBreadcrumbCollapse(next))
  })
  return computed(() =>
    getBreadcrumbCollectionEntries(root().value as never, options.items(), collapse()),
  )
}

/** The context of `<ng-template hamurBreadcrumbCollection let-entry let-index="index">`. */
export interface BreadcrumbCollectionContext<Item = unknown> {
  $implicit: BreadcrumbEntry<Item>
  index: number
}

const optionalNumber = (value: unknown) =>
  value == null || value === '' ? undefined : numberAttribute(value)
const numberOr = (fallback: number) => (value: unknown) => optionalNumber(value) ?? fallback

/**
 * Renders its template once per entry of the trail: each visible level
 * (`{ type: 'item', item, index, key, first, last }`) and one ellipsis entry for the levels a
 * collapsed trail hides (`{ type: 'ellipsis', items, start, end, key, label }`). Entries are keyed.
 * Apply it to an `ng-template` inside the List.
 */
@Directive({
  selector: 'ng-template[hamurBreadcrumbCollection]',
  exportAs: 'hamurBreadcrumbCollection',
})
export class BreadcrumbCollection<Item = unknown> {
  /** The levels of the trail, root first. */
  readonly items = input.required<readonly Item[]>()
  /**
   * Collapses the trail when it has more levels than this. Not a total: the kept levels and the
   * ellipsis show. No collapse when not given.
   */
  readonly maxItems = input<number | undefined, unknown>(undefined, { transform: optionalNumber })
  /** The levels kept before the ellipsis. */
  readonly itemsBeforeCollapse = input<number, unknown>(1, { transform: numberOr(1) })
  /** The levels kept after the ellipsis, at least 1, so the last level always shows. */
  readonly itemsAfterCollapse = input<number, unknown>(1, { transform: numberOr(1) })

  /** The entries the template renders, in order. */
  readonly entries = injectBreadcrumbEntries<Item>({
    items: this.items,
    maxItems: this.maxItems,
    itemsBeforeCollapse: this.itemsBeforeCollapse,
    itemsAfterCollapse: this.itemsAfterCollapse,
  })

  static ngTemplateContextGuard<Item>(
    _directive: BreadcrumbCollection<Item>,
    _context: unknown,
  ): _context is BreadcrumbCollectionContext<Item> {
    return true
  }

  constructor() {
    const template = inject<TemplateRef<BreadcrumbCollectionContext<Item>>>(TemplateRef)
    const container = inject(ViewContainerRef)
    let views = new Map<string, EmbeddedViewRef<BreadcrumbCollectionContext<Item>>>()
    effect(() => {
      const entries = this.entries()
      untracked(() => {
        const previous = views
        views = new Map()
        entries.forEach((entry, index) => {
          let view = previous.get(entry.key)
          previous.delete(entry.key)
          if (view) {
            view.context.$implicit = entry
            view.context.index = index
          } else {
            view = container.createEmbeddedView(template, { $implicit: entry, index })
          }
          views.set(entry.key, view)
        })
        for (const unused of previous.values()) {
          unused.destroy()
        }
        let position = 0
        for (const view of views.values()) {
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
