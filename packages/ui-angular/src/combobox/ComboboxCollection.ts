import {
  Directive,
  TemplateRef,
  ViewContainerRef,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core'
import type { EmbeddedViewRef, OnInit } from '@angular/core'
import { COMBOBOX_GROUP_COLLECTION, injectComboboxRootContext } from './context'

export interface ComboboxCollectionContext {
  $implicit: any
  index: number
}

/**
 * Renders the template for each filtered item (or each item of the enclosing `Combobox.Group`):
 * `<ng-template hamurComboboxCollection let-item let-index="index">`. The views are kept per item.
 */
@Directive({
  selector:
    'ng-template[hamurComboboxCollection], ng-template[hamurAutocompleteCollection], ng-template[hamurMentionInputCollection], ng-template[hamurTokenFieldCollection], ng-template[hamurPhoneInputCollection]',
  exportAs:
    'hamurComboboxCollection, hamurAutocompleteCollection, hamurMentionInputCollection, hamurTokenFieldCollection, hamurPhoneInputCollection',
})
export class ComboboxCollection implements OnInit {
  private readonly template = inject<TemplateRef<ComboboxCollectionContext>>(TemplateRef)
  private readonly viewContainer = inject(ViewContainerRef)
  private readonly bound = signal(false)

  ngOnInit() {
    this.bound.set(true)
  }

  constructor() {
    const { filteredItems } = injectComboboxRootContext()
    const group = inject(COMBOBOX_GROUP_COLLECTION, { optional: true })
    const itemsToRender = computed(() => {
      if (!this.bound()) return [] as readonly any[]
      const own = group?.()
      if (group && own === undefined) return [] as readonly any[]
      return (own ?? filteredItems()) as readonly any[]
    })
    const views = new Map<any, EmbeddedViewRef<ComboboxCollectionContext>[]>()
    effect(() => {
      const items = itemsToRender()
      untracked(() => {
        const previous = new Map(views)
        views.clear()
        const ordered: EmbeddedViewRef<ComboboxCollectionContext>[] = []
        items.forEach((item, index) => {
          const reusable = previous.get(item)?.shift()
          const view =
            reusable ??
            this.viewContainer.createEmbeddedView(this.template, { $implicit: item, index })
          view.context.$implicit = item
          view.context.index = index
          const list = views.get(item) ?? []
          list.push(view)
          views.set(item, list)
          ordered.push(view)
        })
        for (const unused of previous.values()) {
          for (const view of unused) {
            view.destroy()
          }
        }
        ordered.forEach((view, position) => {
          if (this.viewContainer.indexOf(view) !== position) {
            this.viewContainer.move(view, position)
          }
          view.detectChanges()
        })
      })
    })
  }

  static ngTemplateContextGuard(
    _directive: ComboboxCollection,
    _context: unknown,
  ): _context is ComboboxCollectionContext {
    return true
  }
}
