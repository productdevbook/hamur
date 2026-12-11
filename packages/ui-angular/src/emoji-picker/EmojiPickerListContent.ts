import { Directive, TemplateRef, ViewContainerRef, effect, inject, untracked } from '@angular/core'
import type { EmbeddedViewRef } from '@angular/core'
import { emojiPickerPrimitive, getEmojiPickerView } from '@hamur/ui-dom/emoji-picker'
import { injectModel } from '../internals/instanceModel'
import { tokenOf } from '../internals/primitive'
import type { EmojiPickerListContentContext } from './types'

/**
 * The content of the grid as a template: `<ng-template hamurEmojiPickerListContent let-list>`,
 * with `list.groups` (also `let-groups="groups"`, `let-count="count"`) following the window of
 * rows the viewport shows. Rendered once the data is ready.
 */
@Directive({
  selector: 'ng-template[hamurEmojiPickerListContent]',
  exportAs: 'hamurEmojiPickerListContent',
})
export class EmojiPickerListContent {
  static ngTemplateContextGuard(
    _directive: EmojiPickerListContent,
    _context: unknown,
  ): _context is EmojiPickerListContentContext {
    return true
  }

  constructor() {
    const root = inject(tokenOf(emojiPickerPrimitive), { optional: true })
    if (!root) {
      throw new Error(
        'Base UI: EmojiPickerRootContext is missing. hamurEmojiPickerListContent must be placed within hamurEmojiPickerRoot.',
      )
    }
    const template = inject<TemplateRef<EmojiPickerListContentContext>>(TemplateRef)
    const container = inject(ViewContainerRef)
    const view = injectModel(root, (state, options) => getEmojiPickerView(state, options))
    let embedded: EmbeddedViewRef<EmojiPickerListContentContext> | undefined
    effect(() => {
      const current = view().value
      untracked(() => {
        if (current.status !== 'ready') {
          embedded?.destroy()
          embedded = undefined
          return
        }
        const groups = current.window.groups
        const context = { $implicit: { groups, count: current.count }, groups, count: current.count }
        if (!embedded) {
          embedded = container.createEmbeddedView(template, context)
        } else {
          Object.assign(embedded.context, context)
        }
        embedded.detectChanges()
      })
    })
  }
}
