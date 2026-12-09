import { Directive, TemplateRef, ViewContainerRef, effect, inject, untracked } from '@angular/core'
import type { EmbeddedViewRef } from '@angular/core'
import { fieldPrimitive } from '@hamur/ui-dom/field'
import type { FieldApi, FieldValidityValue } from '@hamur/ui-dom/field'
import { derived, injectRoot } from '../internals/primitive'

export type FieldValidityState = FieldValidityValue

export interface FieldValidityContext {
  $implicit: FieldValidityState
}

/**
 * Renders its template with the validity of the Field: `<ng-template hamurFieldValidity let-state>`.
 * Upstream's `children` function of state is the template with `state` as its context.
 */
@Directive({
  selector: 'ng-template[hamurFieldValidity]',
  exportAs: 'hamurFieldValidity',
})
export class FieldValidity {
  static ngTemplateContextGuard(
    _directive: FieldValidity,
    _context: unknown,
  ): _context is FieldValidityContext {
    return true
  }

  private readonly template = inject<TemplateRef<FieldValidityContext>>(TemplateRef)
  private readonly container = inject(ViewContainerRef)

  constructor() {
    const root = injectRoot(fieldPrimitive)
    const validity = derived(root, (instance, tracker) => {
      root.options?.()
      const { state, options } = instance.view(tracker)
      return (instance.api as FieldApi).validity(state, options)
    })
    let view: EmbeddedViewRef<FieldValidityContext> | undefined
    effect(() => {
      const state = validity().value
      untracked(() => {
        if (!view) {
          view = this.container.createEmbeddedView(this.template, { $implicit: state })
        } else {
          view.context.$implicit = state
        }
        view.detectChanges()
      })
    })
  }
}
